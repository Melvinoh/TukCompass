import express from "express";
import { Server } from "socket.io";
import http from "http";
import { attachSocketIO } from "./middlewares/socket.js"
import jwt from 'jsonwebtoken';

import "./modules/Acdemics/Relationship.js";
import "./modules/club&sport/relationships.js"
import "./modules/chats/chatRelationships.js";
import "./modules/e&a/indexR.js"

import { ChatMember } from "./modules/chats/chatMembers.js";

import registrationRoutes from "./Routers/academics/registrationRoutes.js";
import classRoutes from "./Routers/academics/classRoutes.js";
import courseRoutes from "./Routers/academics/courseRoutes.js";
import schoolRoutes from "./Routers/academics/schoolRoutes.js";
import facultyRoutes from "./Routers/academics/facultyRoutes.js";
import departmentRoutes from "./Routers/academics/departmentRoutes.js";
import adminRoutes from "./Routers/academics/adminRoutes.js";
import unitEnrollmentRoutes from "./Routers/academics/unitEnrollmentRoutes.js";
import unitOfferingRoutes from "./Routers/academics/unitOfferingRoutes.js";
import curriculumRoutes from "./Routers/academics/curriculumRoutes.js";
import unitContentRoutes from "./Routers/academics/unitContentRoutes.js";

import csRoutes from "./Routers/c&s/c&sRoutes.js";
import commentRoutes from "./Routers/c&s/commentRoutes.js";
import connectRoutes from "./Routers/c&s/connectRoutes.js";
import likeRoutes from "./Routers/c&s/likeRoutes.js";
import postRoutes from "./Routers/c&s/postRoutes.js";
import authRoutes from "./Routers/authenticationRouter.js";

import eventRoutes from "./Routers/e&a/eventRoutes.js"
import annoncmentRoutes from "./Routers/e&a/annoncmentRoutes.js"
import timetableRoutes from "./Routers/academics/timetableRoutes.js";

import chatRoutes from "./Routers/chatRoutes/chatRoutes.js"

const app = express();
const server = http.createServer(app);
const io = new Server(server)

export const onlineUsers = new Map()

export const broadcastOnline = (io) => {
  const online = Array.from(onlineUsers.keys())
  io.emit('online_Users', { online })
}

app.use(express.json());

const welcome = (req, res) => {
  res.send("Welcome to TukCompass API");
};

app.use(attachSocketIO(io));

io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token;
  if (!token) return next(new Error('Authentication error'));
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret');
    socket.user = payload;
    next();
  } catch (e) {
    next(new Error(e.message));
  }
});

io.on("connection", async (socket) => {
  const userID = socket.user.userID

  if (!onlineUsers.has(userID)) onlineUsers.set(userID, new Set())
  onlineUsers.get(userID).add(socket.id)

  // personal room (removed the stray space after "user:")
  socket.join(`user:${userID}`)

  broadcastOnline(io)

  // Only let users join chat rooms they are actually members of
  socket.on("join_chat", async (chatID) => {
    try {
      const membership = await ChatMember.findOne({ where: { chatID, userID } });

      if (!membership) {
        return socket.emit("join_error", { chatID, message: "Access denied" });
      }

      socket.join(chatID);
      console.log(`✅ User ${userID} joined room: ${chatID}`);
    } catch (err) {
      console.error("join_chat error:", err);
    }
  });

  socket.on("leave_chat", (chatID) => {
    socket.leave(chatID);
  });
 
  socket.on("disconnect", () => {
    // Remove this socket, and the user entirely once they have no sockets left
    const sockets = onlineUsers.get(userID);
    if (sockets) {
      sockets.delete(socket.id);
      if (sockets.size === 0) onlineUsers.delete(userID);
    }

    broadcastOnline(io)
    console.log("❌ User disconnected: " + socket.id);
  });
});

app.get("/", welcome);
app.use("/api/chat", chatRoutes);
app.use("/api/registration", registrationRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/class", classRoutes);
app.use("/api/course", courseRoutes);
app.use("/api/school", schoolRoutes);
app.use("/api/faculty", facultyRoutes);
app.use("/api/department", departmentRoutes);
app.use("/api/admin", curriculumRoutes)
app.use("/api/admin", adminRoutes)
app.use("/api/student", unitEnrollmentRoutes);
app.use("/api/lecturer", unitOfferingRoutes);
app.use("/api/unitContent", unitContentRoutes);
app.use("/api/timetable", timetableRoutes);

app.use("/api/clubSports", csRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/connects", connectRoutes);
app.use("/api/likes", likeRoutes);
app.use("/api/posts", postRoutes);

app.use("/api/events", eventRoutes);
app.use("/api/announcment", annoncmentRoutes);
app.use("/api/chats", chatRoutes);

server.listen(3000, "0.0.0.0", () => {
  console.log('Server running on port 3000');
});