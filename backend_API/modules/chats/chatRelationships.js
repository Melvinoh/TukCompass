import { Chats } from "./chats.js";
import { ChatMember } from "./chatMembers.js";
import { ChatMessage } from "./messages.js";
import { ClassChatGroup } from "./classChatGroups.js";

import { User } from "../Users.js";
import { Class } from "../Acdemics/class.js";

// ========================================
// CHAT MEMBERS
// ========================================

Chats.hasMany(ChatMember, {
    foreignKey: "chatID",
    sourceKey: "chatID",
    as: "ChatMembers"
});

Chats.hasMany(ChatMember, {
    as: "UserMembership",
    foreignKey: "chatID"
});

ChatMember.belongsTo(Chats, {
    foreignKey: "chatID",
    targetKey: "chatID",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});

// ========================================
// USER MEMBERSHIPS
// ========================================

User.hasMany(ChatMember, {
    foreignKey: "userID",
    sourceKey: "userID"
});

ChatMember.belongsTo(User, {
    foreignKey: "userID",
    targetKey: "userID",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});

// ========================================
// CHAT MESSAGES
// ========================================

Chats.hasMany(ChatMessage, {
    foreignKey: "chatID",
    sourceKey: "chatID"
});

ChatMessage.belongsTo(Chats, {
    foreignKey: "chatID",
    targetKey: "chatID",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});

ChatMessage.belongsTo(User, {
    foreignKey: "senderID",
    targetKey: "userID",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});

User.hasMany(ChatMessage, {
    foreignKey: "senderID",
    targetKey: "userID"
});

// ========================================
// PERMANENT CLASS GROUPS
// ========================================

// A class has one permanent group mapping.
Class.hasOne(ClassChatGroup, {
    foreignKey: "classID",
    sourceKey: "classID",
    as: "ClassChatGroup",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});

ClassChatGroup.belongsTo(Class, {
    foreignKey: "classID",
    targetKey: "classID",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});

// A group mapping belongs to one existing chat.
Chats.hasOne(ClassChatGroup, {
    foreignKey: "chatID",
    sourceKey: "chatID",
    as: "ClassGroup",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});

ClassChatGroup.belongsTo(Chats, {
    foreignKey: "chatID",
    targetKey: "chatID",
    onDelete: "CASCADE",
    onUpdate: "CASCADE"
});