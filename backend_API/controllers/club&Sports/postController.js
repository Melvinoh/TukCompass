import fs from "fs";
import { fn, col } from "sequelize";
import moment from "moment/moment.js";
import { sequelize } from "../../config/sequelizeDB.js";
import { cloudinary } from "../../config/cloudinary.js";
import { User } from "../../modules/Users.js";
import { Posts } from "../../modules/club&sport/post.js";
import { CS_Posts } from "../../modules/club&sport/c&sPosts.js";
import { CS_Members } from "../../modules/club&sport/c&sMembers.js";
import { Likes } from "../../modules/club&sport/likes.js";
import { Comments } from "../../modules/club&sport/comments.js";
import { canAccessPost } from "./postAccess.js";

// ---------- Create ----------

export const addpost = async (req, res) => {
  const { clubID } = req.body;
  const description = (req.body.description || "").trim();
  const userID = req.user.userID;

  if (!clubID) {
    return res.status(400).json({ message: "clubID is required" });
  }
  if (!description && !req.file) {
    return res.status(400).json({ message: "Write something or add an image" });
  }

  let t;
  try {
    const member = await CS_Members.findOne({ where: { userID, clubSportID: clubID } });
    if (!member) {
      return res
        .status(403)
        .json({ message: "You are not a member of this club. Kindly enroll." });
    }

    let imageURL = null;
    if (req.file) {
      try {
        const result = await cloudinary.uploader.upload(req.file.path, {
          resource_type: "image",
          folder: "posts",
          public_id: req.file.originalname
            .split(".")[0]
            .replace(/\s+/g, "_")
            .replace(/[^a-zA-Z0-9_-]/g, ""),
        });
        imageURL = result.secure_url;
      } catch (err) {
        return res.status(500).json({ message: "Image upload failed", error: err.message });
      }
    }

    const date = moment.utc().format("YYYY-MM-DD HH:mm:ss");

    t = await sequelize.transaction();
    const newPost = await Posts.create(
      { description, imageURL, date, userID },
      { transaction: t }
    );
    await CS_Posts.create(
      { clubSportID: clubID, postID: newPost.postID },
      { transaction: t }
    );
    await t.commit();

    return res.status(201).json({
      message: "Post created successfully",
      post: newPost,
    });
  } catch (error) {
    if (t && !t.finished) await t.rollback();
    console.error("Error creating post:", error);
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  } finally {
    
    if (req.file?.path) fs.unlink(req.file.path, () => {});
  }
};

// ---------- Read ----------

export const getPosts = async (req, res) => {
  const { id } = req.params;
  const userID = req.user.userID;

  try {
    const rows = await CS_Posts.findAll({
      where: { clubSportID: id },
      attributes: ["postID", "clubSportID", "sharedBy"],
      include: [
        {
          model: Posts,
          attributes: ["description", "imageURL", "date", "userID"],
          include: [
            {
              model: User,
              attributes: ["fname", "sname", "profileUrl", "userID"],
            },
          ],
        },
      ],
      order: [[Posts, "date", "DESC"]],
    });

    const postIDs = rows.map((r) => r.postID);
    const likeCounts = {};
    const commentCounts = {};
    const likedByMe = new Set();
    const sharerNames = {};

    if (postIDs.length > 0) {
      const [likeRows, commentRows, myLikes] = await Promise.all([
        Likes.findAll({
          attributes: ["postID", [fn("COUNT", col("likeID")), "count"]],
          where: { postID: postIDs },
          group: ["postID"],
          raw: true,
        }),
        Comments.findAll({
          attributes: ["postID", [fn("COUNT", col("commentID")), "count"]],
          where: { postID: postIDs },
          group: ["postID"],
          raw: true,
        }),
        Likes.findAll({
          attributes: ["postID"],
          where: { postID: postIDs, userID },
          raw: true,
        }),
      ]);

      likeRows.forEach((r) => (likeCounts[r.postID] = Number(r.count)));
      commentRows.forEach((r) => (commentCounts[r.postID] = Number(r.count)));
      myLikes.forEach((r) => likedByMe.add(r.postID));
    }

    const sharerIDs = [...new Set(rows.map((r) => r.sharedBy).filter(Boolean))];
    if (sharerIDs.length > 0) {
      const sharers = await User.findAll({
        where: { userID: sharerIDs },
        attributes: ["userID", "fname", "sname"],
        raw: true,
      });
      sharers.forEach((u) => (sharerNames[u.userID] = `${u.fname} ${u.sname}`));
    }

    const posts = rows.map((r) => ({
      ...r.toJSON(),
      likesCount: likeCounts[r.postID] || 0,
      commentsCount: commentCounts[r.postID] || 0,
      likedByMe: likedByMe.has(r.postID),
      sharedByName: r.sharedBy ? sharerNames[r.sharedBy] || null : null,
    }));

    return res.status(200).json({ posts });
  } catch (error) {
    console.error("Error fetching posts:", error);
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};

// ---------- Delete ----------

export const deletePost = async (req, res) => {
  const { id } = req.params;
  const userID = req.user.userID;
  let t;

  try {
    const post = await Posts.findByPk(id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }
    if (post.userID !== userID) {
      return res.status(403).json({ message: "You can only delete your own posts" });
    }

    t = await sequelize.transaction();
    await Likes.destroy({ where: { postID: id }, transaction: t });
    await Comments.destroy({ where: { postID: id }, transaction: t });
    await CS_Posts.destroy({ where: { postID: id }, transaction: t });
    await post.destroy({ transaction: t });
    await t.commit();

    return res.status(200).json({ message: "Post deleted successfully" });
  } catch (error) {
    if (t && !t.finished) await t.rollback();
    console.error("Error deleting post:", error);
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};

// ---------- Share ----------


// Body: { postID: "...", clubIDs: ["...", "..."] }
export const sharePost = async (req, res) => {
  const userID = req.user.userID;
  const { postID, clubIDs } = req.body;

  if (!postID || !Array.isArray(clubIDs) || clubIDs.length === 0) {
    return res.status(400).json({ message: "postID and at least one club are required" });
  }

  try {
    const access = await canAccessPost(userID, postID);
    if (!access.ok) {
      return res.status(access.status).json({ message: access.message });
    }

    const targets = [...new Set(clubIDs)];

    // user membership
    const memberships = await CS_Members.findAll({
      where: { userID, clubSportID: targets },
      attributes: ["clubSportID"],
    });
    const memberOf = new Set(memberships.map((m) => m.clubSportID));
    const notMember = targets.filter((cid) => !memberOf.has(cid));

    if (notMember.length > 0) {
      return res.status(403).json({
        message: "You can only share to clubs and sports you are a member of",
        notMember,
      });
    }

    // Skip clubs that already have this post
    const existing = await CS_Posts.findAll({
      where: { postID, clubSportID: targets },
      attributes: ["clubSportID"],
    });
    const already = existing.map((e) => e.clubSportID);
    const toShare = targets.filter((cid) => !already.includes(cid));

    if (toShare.length > 0) {
      await CS_Posts.bulkCreate(
        toShare.map((cid) => ({ clubSportID: cid, postID, sharedBy: userID }))
      );
    }

    return res.status(201).json({
      message:
        toShare.length > 0
          ? "Post shared successfully"
          : "Post is already in the selected clubs",
      shared: toShare,
      skipped: already,
    });
  } catch (error) {
    console.error("Error sharing post:", error);
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};