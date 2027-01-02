import { Op } from "sequelize";
import { ChatMember } from "../../modules/chats/chatMembers.js";
import { Chats } from "../../modules/chats/chats.js";
import { ChatMessage } from "../../modules/chats/messages.js";
import { cloudinary } from "../../config/cloudinary.js";
import { User } from "../../modules/Users.js";

import {resolveChatForMessage} from "../../middlewares/chatService.js";

// ---------- Status helpers ----------

const toMs = (d) => (d ? new Date(d).getTime() : 0);

// Status of a message as seen by `viewerID`: "sent" | "delivered" | "read".
// `others` are the OTHER members' ChatMember rows (lastReadAt, lastDeliveredAt).
function messageStatus(message, viewerID, others) {
  if (message.senderID !== viewerID || others.length === 0) return "sent";

  const sentAt = toMs(message.createdAt);

  if (others.every((m) => toMs(m.lastReadAt) >= sentAt)) return "read";

  const allDelivered = others.every(
    (m) => Math.max(toMs(m.lastDeliveredAt), toMs(m.lastReadAt)) >= sentAt
  );
  return allDelivered ? "delivered" : "sent";
}

// The user opened the chat (or replied in it): everything before now counts as
// read AND delivered. Tell the other members so their ticks turn blue live.
async function markRead(io, chatID, userID) {
  const now = new Date();

  await ChatMember.update(
    { lastReadAt: now, lastDeliveredAt: now },
    { where: { chatID, userID } }
  );

  const others = await ChatMember.findAll({
    where: { chatID, userID: { [Op.ne]: userID } },
    attributes: ["userID"],
  });

  others.forEach((o) => {
    io.to(`user:${o.userID}`).emit("messages_read", {
      chatID,
      userID,
      at: now.toISOString(),
    });
  });
}

// Called by the socket server when a user connects: every chat they belong to
// now counts as delivered, and the other members get the grey double ticks.
export const markDeliveredForUser = async (io, userID) => {
  try {
    const memberships = await ChatMember.findAll({
      where: { userID },
      attributes: ["chatID"],
    });
    if (memberships.length === 0) return;

    const chatIDs = memberships.map((m) => m.chatID);
    const now = new Date();

    await ChatMember.update(
      { lastDeliveredAt: now },
      { where: { userID, chatID: { [Op.in]: chatIDs } } }
    );

    const others = await ChatMember.findAll({
      where: { chatID: { [Op.in]: chatIDs }, userID: { [Op.ne]: userID } },
      attributes: ["chatID", "userID"],
    });

    others.forEach((o) => {
      io.to(`user:${o.userID}`).emit("messages_delivered", {
        chatID: o.chatID,
        userID,
        at: now.toISOString(),
      });
    });
  } catch (err) {
    console.error("markDeliveredForUser error:", err);
  }
};

// ---------- Send ----------

export const sendMessage = async (req, res) => {
    try {
        const {
            receiverID,
            chatID,
            message
        } = req.body;

        const senderID = req.user.userID;
        const file = req.file;

        if (!String(message || "").trim() && !file) {
            return res.status(400).json({
                message: "Enter a message or attach a file."
            });
        }

        // A receiverID starts/retrieves a permitted private chat.
        // A chatID sends to a chat where the sender is already a member.
        const chat = await resolveChatForMessage({
            userID: senderID,
            chatID,
            receiverID
        });

        let mediaUrl = null;
        let mediaType = "none";

        if (file) {
            mediaType = getMediaType(file.originalname);

            const uploaded = await cloudinary.uploader.upload(
                file.path,
                {
                    resource_type:
                        mediaType === "video" ? "video" : "auto",
                    folder: "chat_media",
                    public_id: file.originalname
                        .split(".")[0]
                        .replace(/\s+/g, "_")
                        .replace(/[^a-zA-Z0-9_-]/g, "")
                }
            );

            mediaUrl = uploaded.secure_url;
        }

        const newMessage = await ChatMessage.create({
            chatID: chat.chatID,
            messageContent:
                String(message || "").trim() ||
                (file ? file.originalname : ""),
            mediaUrl,
            mediaType,
            senderID
        });

        await Chats.update(
            { updatedAt: new Date() },
            { where: { chatID: chat.chatID } }
        );

        const userDet = await User.findByPk(senderID, {
            attributes: [
                "userID",
                "fname",
                "sname",
                "profileUrl"
            ]
        });

        newMessage.dataValues.senderName =
            `${userDet.fname} ${userDet.sname}`;

        newMessage.dataValues.profileUrl =
            userDet.profileUrl;

        newMessage.dataValues.status = "sent";

        // Sending a message also marks earlier messages as read.
        await markRead(req.io, chat.chatID, senderID);

        // Update devices currently viewing this chat.
        req.io.to(chat.chatID).emit("new_message", {
            newMessage
        });

        // Update the chat list for every member.
        const members = await ChatMember.findAll({
            where: { chatID: chat.chatID },
            attributes: ["userID"]
        });

        const chatUpdate = {
            chatID: chat.chatID,
            message: newMessage.messageContent || "",
            lastMessageTime: new Date(
                newMessage.createdAt
            ).toISOString(),
            senderID,
            senderName: newMessage.dataValues.senderName
        };

        members.forEach((member) => {
            req.io.to(`user:${member.userID}`).emit(
                "chat_updated",
                chatUpdate
            );
        });

        // Update delivery status for connected recipients.
        const onlineRecipients = members
            .map((member) => member.userID)
            .filter((id) => id !== senderID)
            .filter((id) =>
                req.io.sockets.adapter.rooms.has(`user:${id}`)
            );

        if (onlineRecipients.length) {
            const deliveredAt = new Date();

            await ChatMember.update(
                { lastDeliveredAt: deliveredAt },
                {
                    where: {
                        chatID: chat.chatID,
                        userID: {
                            [Op.in]: onlineRecipients
                        }
                    }
                }
            );

            req.io.to(`user:${senderID}`).emit(
                "messages_delivered",
                {
                    chatID: chat.chatID,
                    userID: onlineRecipients[0],
                    at: deliveredAt.toISOString()
                }
            );
        }

        return res.status(201).json({
            message: "Message sent successfully.",
            data: newMessage
        });

    } catch (error) {
        console.error("Send message error:", error);

        const denied = [
            "not allowed",
            "only message",
            "same school",
            "same course",
            "not a member",
            "inactive users",
            "invalid conversation"
        ].some((text) =>
            String(error.message).toLowerCase().includes(text)
        );

        return res.status(denied ? 403 : 500).json({
            message: error.message || "Error sending message."
        });
    }
};

// ---------- Chat list ----------

export const getUserChats = async (req, res) => {
  const userID = req.user.userID;

  try {
    const chats = await Chats.findAll({
      include: [
        {
          model: ChatMember,
          as: "ChatMembers",
          attributes: ["memberID", "userID", "lastReadAt", "lastDeliveredAt", "clearedAt"],
          include: [
            {
              model: User,
              attributes: ["userID", "fname", "sname", "profileUrl", "lastSeen"]
            }
          ]
        },
        {
          model: ChatMember,
          as: "UserMembership",
          required: true,
          where: { userID },
          attributes: [],
        },
      ],
      order: [["updatedAt", "DESC"]]
    });

    const interim = (await Promise.all(chats.map(async (chat) => {
      const receiver = chat.ChatMembers.find(m => m.userID !== userID);
      const me = chat.ChatMembers.find(m => m.userID === userID);
      const others = chat.ChatMembers.filter(m => m.userID !== userID);
      const clearedAt = me?.clearedAt || null;

      // Only messages newer than when I deleted the chat (if I did)
      const lastMessage = await ChatMessage.findOne({
        where: {
          chatID: chat.chatID,
          ...(clearedAt ? { createdAt: { [Op.gt]: clearedAt } } : {}),
        },
        order: [["createdAt", "DESC"]],
      });

      // I deleted this chat and nothing new has arrived: hide it
      if (clearedAt && !lastMessage) return null;

      // Unread = from others, newer than my last read AND my last delete
      const readAfter = [me?.lastReadAt, clearedAt]
        .filter(Boolean)
        .sort((a, b) => new Date(b) - new Date(a))[0];

      const unreadCount = await ChatMessage.count({
        where: {
          chatID: chat.chatID,
          senderID: { [Op.ne]: userID },
          ...(readAfter ? { createdAt: { [Op.gt]: readAfter } } : {}),
        },
      });

      let receiverName = chat.chatName || "";
      let profileUrl = chat.chatAvatar || "";
      let receiverID = "";
      let receiverLastSeen = null;

      if (chat.type !== "group" && receiver) {
        receiverName = `${receiver.user_tb.fname} ${receiver.user_tb.sname}`;
        profileUrl = receiver.user_tb.profileUrl || "";
        receiverID = receiver.user_tb.userID || "";
        receiverLastSeen = receiver.user_tb.lastSeen;
      }

      const lastMessageDate = lastMessage ? lastMessage.createdAt : null;

      return {
        chatID: chat.chatID,
        profileUrl,
        receiverName,
        receiverID,
        lastSeen: receiverLastSeen ? new Date(receiverLastSeen).toISOString() : null,
        message: lastMessage ? lastMessage.messageContent : "",
        lastMessageTime: lastMessageDate ? new Date(lastMessageDate).toISOString() : null,
        // Tick status, only when the last message is MINE (otherwise null = no tick)
        lastMessageStatus:
          lastMessage && lastMessage.senderID === userID
            ? messageStatus(lastMessage, userID, others)
            : null,
        unreadCount,
        __sortTime: lastMessageDate
          ? new Date(lastMessageDate).getTime()
          : (chat.updatedAt ? new Date(chat.updatedAt).getTime() : 0)
      };
    }))).filter(Boolean);

    interim.sort((a, b) => b.__sortTime - a.__sortTime);

    // Strip the helper sort field before sending
    const result = interim.map(({ __sortTime, ...rest }) => rest);

    return res.json({
      message: "Chats retrieved successfully",
      chats: result
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ---------- Messages ----------

export const getChatMessages = async (req, res) => {
  try {
    const { chatID } = req.params;
    const userID = req.user.userID;

    const membership = await ChatMember.findOne({
      where: { chatID, userID }
    });

    if (!membership) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    // Opening the chat marks everything as read (and tells the sender)
    await markRead(req.io, chatID, userID);

    const others = await ChatMember.findAll({
      where: { chatID, userID: { [Op.ne]: userID } },
      attributes: ["userID", "lastReadAt", "lastDeliveredAt"],
    });

    const messages = await ChatMessage.findAll({
      where: {
        chatID,
        // Hide anything from before I deleted the chat
        ...(membership.clearedAt ? { createdAt: { [Op.gt]: membership.clearedAt } } : {}),
      },
      include: [
        {
          model: User,
          attributes: ["userID", "fname", "sname", "profileUrl"]
        }
      ],
      order: [["createdAt", "ASC"]]
    });

    const formattedMessages = messages.map(msg => ({
      chatID: msg.chatID,
      messageID: msg.messageID,
      messageContent: msg.messageContent,
      mediaUrl: msg.mediaUrl,
      senderID: msg.senderID,
      profileUrl: msg.user_tb.profileUrl,
      senderName: `${msg.user_tb.fname} ${msg.user_tb.sname}`,
      createdAt: msg.createdAt,
      status: messageStatus(msg, userID, others)
    }));

    res.json({
      response: "Messages retrieved successfully",
      chatID: chatID,
      messages: formattedMessages
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// Call this when a new message arrives while the user has the chat open
export const markChatRead = async (req, res) => {
  try {
    const { chatID } = req.params;
    const userID = req.user.userID;

    const membership = await ChatMember.findOne({ where: { chatID, userID } });
    if (!membership) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    await markRead(req.io, chatID, userID);

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ---------- Delete ----------

// Delete a chat for ME only. The other person keeps their copy.
export const deleteChat = async (req, res) => {
  try {
    const { chatID } = req.params;
    const userID = req.user.userID;

    const [updated] = await ChatMember.update(
      { clearedAt: new Date() },
      { where: { chatID, userID } }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: "Chat not found" });
    }

    res.json({ success: true, message: "Chat deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// Delete one of MY messages for everyone in the chat.
export const deleteMessage = async (req, res) => {
  try {
    const { messageID } = req.params;
    const userID = req.user.userID;

    const message = await ChatMessage.findOne({ where: { messageID } });
    if (!message) {
      return res.status(404).json({ success: false, message: "Message not found" });
    }

    const membership = await ChatMember.findOne({
      where: { chatID: message.chatID, userID }
    });
    if (!membership) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    if (message.senderID !== userID) {
      return res.status(403).json({
        success: false,
        message: "You can only delete your own messages"
      });
    }

    const chatID = message.chatID;
    await message.destroy();

    // Tell every member's devices, so open screens and chat lists update live
    const members = await ChatMember.findAll({
      where: { chatID },
      attributes: ["userID"],
    });
    members.forEach((m) => {
      req.io.to(`user:${m.userID}`).emit("message_deleted", { chatID, messageID });
    });

    res.json({ success: true, message: "Message deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

function getMediaType(filename) {
  if (!filename) return "file";

  const ext = filename.split(".").pop().toLowerCase();

  const imageExts = ["jpg", "jpeg", "png", "gif", "bmp", "webp"];
  const videoExts = ["mp4", "mov", "avi", "mkv", "webm", "flv"];
  const docExts = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt"];

  if (imageExts.includes(ext)) return "image";
  if (videoExts.includes(ext)) return "video";
  if (docExts.includes(ext)) return "document";

  return "file";
}