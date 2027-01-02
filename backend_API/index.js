import express from "express";
import { Server } from "socket.io";
import http from "http";
import { Op } from "sequelize";
import { sequelize } from "./config/sequelizeDB.js";
import jwt from "jsonwebtoken";

import { attachSocketIO } from "./middlewares/socket.js";
import { startClassAcademicProgressScheduler } from "./middlewares/academicProgression.js";

import "./modules/Acdemics/Relationship.js";
import "./modules/Acdemics/timetableConfig.js";
import "./modules/club&sport/relationships.js";
import "./modules/chats/chatRelationships.js";
import "./modules/e&a/indexR.js";

import { ChatMember } from "./modules/chats/chatMembers.js";
import { User } from "./modules/Users.js";
import { markDeliveredForUser } from "./controllers/chatModule/chatController.js";
import { provisionAllClassGroup } from "./middlewares/chatService.js";
import userRoutes from "./Routers/academics/userRoutes.js";
import classRoutes from "./Routers/academics/classRoutes.js";
import courseRoutes from "./Routers/academics/courseRoutes.js";
import schoolRoutes from "./Routers/academics/schoolRoutes.js";
import facultyRoutes from "./Routers/academics/facultyRoutes.js";
import departmentRoutes from "./Routers/academics/departmentRoutes.js";
import unitRoutes from "./Routers/academics/unitRoutes.js";
import timetableConfigRoutes from "./Routers/academics/timetableConfigRoutes.js";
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

import eventRoutes from "./Routers/e&a/eventRoutes.js";
import annoncmentRoutes from "./Routers/e&a/annoncmentRoutes.js";
import timetableRoutes from "./Routers/academics/timetableRoutes.js";

import chatRoutes from "./Routers/chatRoutes/chatRoutes.js";

const app = express();
const server = http.createServer(app);

// Allow the local TukCompass Admin frontend to communicate with the API.
const allowedOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173"
];

app.use((req, res, next) => {
    const origin = req.headers.origin;

    if (origin && allowedOrigins.includes(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
    }

    res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    );

    res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization"
    );

    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }

    next();
});

const io = new Server(server);

export const onlineUsers = new Map();

// Kept so nothing that imports it breaks.
// Presence uses the targeted user_status event.
export const broadcastOnline = (io) => {
    const online = Array.from(onlineUsers.keys());
    io.emit("online_Users", { online });
};

app.use(express.json());

const welcome = (req, res) => {
    res.send("Welcome to TukCompass API");
};

app.use(attachSocketIO(io));

io.use((socket, next) => {
    const token =
        socket.handshake.auth?.token ||
        socket.handshake.query?.token;

    if (!token) {
        return next(new Error("Authentication error"));
    }

    try {
        const payload = jwt.verify(
            token,
            process.env.JWT_SECRET || "dev_secret"
        );

        socket.user = payload;
        next();
    } catch (error) {
        next(new Error(error.message));
    }
});

// Everyone who shares at least one chat with this user.
async function getChatPartners(userID) {
    const mine = await ChatMember.findAll({
        where: { userID },
        attributes: ["chatID"]
    });

    if (mine.length === 0) {
        return [];
    }

    const others = await ChatMember.findAll({
        where: {
            chatID: {
                [Op.in]: mine.map((member) => member.chatID)
            },
            userID: {
                [Op.ne]: userID
            }
        },
        attributes: ["userID"]
    });

    return [
        ...new Set(others.map((member) => member.userID))
    ];
}

// Tell only the people who chat with this user.
async function emitStatus(io, userID, payload) {
    try {
        const partners = await getChatPartners(userID);

        partners.forEach((partnerID) => {
            io.to(`user:${partnerID}`).emit(
                "user_status",
                payload
            );
        });
    } catch (error) {
        console.error("emitStatus error:", error);
    }
}

io.on("connection", async (socket) => {
    const userID = socket.user.userID;

    const isFirstSocket = !onlineUsers.has(userID);

    if (isFirstSocket) {
        onlineUsers.set(userID, new Set());
    }

    onlineUsers.get(userID).add(socket.id);

    socket.join(`user:${userID}`);

    // This device is connected, so waiting messages count as delivered.
    markDeliveredForUser(io, userID);

    if (isFirstSocket) {
        emitStatus(io, userID, {
            userID,
            online: true,
            lastSeen: null
        });
    }

    // Only allow users to join chat rooms they belong to.
    socket.on("join_chat", async (chatID) => {
        try {
            const membership = await ChatMember.findOne({
                where: { chatID, userID }
            });

            if (!membership) {
                return socket.emit("join_error", {
                    chatID,
                    message: "Access denied"
                });
            }

            socket.join(chatID);

            console.log(
                `User ${userID} joined room: ${chatID}`
            );
        } catch (error) {
            console.error("join_chat error:", error);
        }
    });

    socket.on("leave_chat", (chatID) => {
        socket.leave(chatID);
    });

    // Answer status requests only for users who share a chat.
    socket.on("get_status", async (targetID, ack) => {
        if (
            typeof ack !== "function" ||
            typeof targetID !== "string"
        ) {
            return;
        }

        try {
            const partners = await getChatPartners(userID);

            if (!partners.includes(targetID)) {
                return ack({
                    userID: targetID,
                    online: false,
                    lastSeen: null
                });
            }

            const online = onlineUsers.has(targetID);
            let lastSeen = null;

            if (!online) {
                const user = await User.findOne({
                    where: { userID: targetID },
                    attributes: ["lastSeen"]
                });

                lastSeen = user?.lastSeen
                    ? new Date(user.lastSeen).toISOString()
                    : null;
            }

            ack({
                userID: targetID,
                online,
                lastSeen
            });
        } catch (error) {
            console.error("get_status error:", error);
        }
    });

    socket.on("disconnect", async () => {
        const sockets = onlineUsers.get(userID);

        if (sockets) {
            sockets.delete(socket.id);

            // Only mark offline when the user's last socket closes.
            if (sockets.size === 0) {
                onlineUsers.delete(userID);

                const lastSeen = new Date();

                try {
                    await User.update(
                        { lastSeen },
                        { where: { userID } }
                    );
                } catch (error) {
                    console.error(
                        "Failed to save lastSeen:",
                        error
                    );
                }

                emitStatus(io, userID, {
                    userID,
                    online: false,
                    lastSeen: lastSeen.toISOString()
                });
            }
        }

        console.log("User disconnected:", socket.id);
    });
});

app.get("/", welcome);

app.use("/api/chat", chatRoutes);

app.use("/api/registration", userRoutes);
app.use("/api/auth", authRoutes);

app.use("/api/class", classRoutes);
app.use("/api/course", courseRoutes);
app.use("/api/school", schoolRoutes);
app.use("/api/faculty", facultyRoutes);
app.use("/api/department", departmentRoutes);

// NEW: Unit management.
app.use("/api/unit", unitRoutes);

app.use("/api/admin", curriculumRoutes);
app.use("/api/admin", adminRoutes);

app.use("/api/student", unitEnrollmentRoutes);
app.use("/api/lecturer", unitOfferingRoutes);

app.use("/api/unitContent", unitContentRoutes);
app.use("/api/timetable", timetableRoutes);
app.use("/api/timetable/config", timetableConfigRoutes);

app.use("/api/clubSports", csRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/connects", connectRoutes);
app.use("/api/likes", likeRoutes);
app.use("/api/posts", postRoutes);

app.use("/api/events", eventRoutes);
app.use("/api/announcment", annoncmentRoutes);
app.use("/api/chats", chatRoutes);

async function startServer() {
    try {
        console.log("Connecting to TukCompass database...");

        await sequelize.authenticate();

        console.log("Database connection established.");

        // Creates missing tables without altering existing columns.
      
        await sequelize.sync();
        console.log("Database models synchronized.");
        
        // Ensure every existing class has its permanent chat group.
        await provisionAllClassGroups();
      
        server.listen(3000, "0.0.0.0", () => {
            console.log("Server running on port 3000");

            startClassAcademicProgressScheduler();
        });
    } catch (error) {
        console.error("Server startup failed:", error);
        process.exit(1);
    }
}

startServer();