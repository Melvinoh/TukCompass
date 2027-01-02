import express from "express";

import {
    getUserChats,
    sendMessage,
    getChatMessages,
    markChatRead,
    deleteChat,
    deleteMessage
} from "../../controllers/chatModule/chatController.js";

import {
    getMyClassGroup,
    getAvailableClassGroups,
    joinClassGroup,
    leaveClassGroup
} from "../../controllers/chatModule/groupChatController.js";

import {
    searchChatDirectory
} from "../../controllers/chatModule/chatDirectoryController.js";

import { authenticate } from "../../middlewares/Authenticate.js";
import { upload } from "../../middlewares/upload.js";

const router = express.Router();

// Existing chat functionality
router.post(
    "/sendMessage",
    authenticate,
    upload.single("file"),
    sendMessage
);

router.get("/getUserChats", authenticate, getUserChats);
router.get("/getChatMessages/:chatID", authenticate, getChatMessages);
router.patch("/markChatRead/:chatID", authenticate, markChatRead);
router.delete("/deleteChat/:chatID", authenticate, deleteChat);
router.delete("/deleteMessage/:messageID", authenticate, deleteMessage);

// Communication directory
router.get(
    "/directory/search",
    authenticate,
    searchChatDirectory
);

// Permanent class groups
router.get(
    "/class-groups/my",
    authenticate,
    getMyClassGroup
);

router.get(
    "/class-groups/available",
    authenticate,
    getAvailableClassGroups
);

router.post(
    "/class-groups/:classID/join",
    authenticate,
    joinClassGroup
);

router.delete(
    "/class-groups/:classID/leave",
    authenticate,
    leaveClassGroup
);

export default router;