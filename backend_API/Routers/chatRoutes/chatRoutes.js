import express from "express"
import { getUserChats, sendMessage, getChatMessages, markChatRead } from "../../controllers/chatModule/chatController.js"
import { authenticate } from "../../middlewares/Authenticate.js";
import { upload } from "../../middlewares/upload.js";

const router = express.Router();

router.post("/sendMessage", authenticate, upload.single("file"), sendMessage);
router.get("/getUserChats", authenticate, getUserChats);
router.get("/getChatMessages/:chatID", authenticate, getChatMessages);
router.patch("/markChatRead/:chatID", authenticate, markChatRead);

export default router;