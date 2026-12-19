import { Announcments } from "../../modules/e&a/announcment.js";
import moment from "moment/moment.js";
import { cloudinary } from "../../config/cloudinary.js";
import fs from "fs/promises";

const uploadAnnouncementFile = async (file) => {
    if (!file?.path) return null;

    try {
        const result = await cloudinary.uploader.upload(file.path, {
            folder: "annoncments",
            resource_type: "auto",
            public_id: file.originalname
                .split(".")[0]
                .replace(/\s+/g, "_")
                .replace(/[^a-zA-Z0-9_-]/g, "")
        });

        return result.secure_url;
    } finally {
        await fs.unlink(file.path).catch(() => {});
    }
};

export const createAnnouncment = async (req, res) => {
    try {
        const {
            title,
            message,
            targetGroup,
            schoolID
        } = req.body;

        if (!title || !message || !targetGroup) {
            return res.status(400).json({
                message: "Title, message and target audience are required."
            });
        }

        const fileUrl = await uploadAnnouncementFile(req.file);

        const announcement = await Announcments.create({
            title,
            message,
            fileUrl,
            targetGroup,
            schoolID: schoolID || null,
            createdBy: req.user.userID,
            createdAt: moment().format("YYYY-MM-DD HH:mm:ss")
        });

        return res.status(201).json({
            message: "Announcement created successfully",
            announcement
        });
    } catch (error) {
        console.error("Error creating announcement:", error);

        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
};

export const getAnnouncments = async (req, res) => {
    try {
        const announcements = await Announcments.findAll({
            order: [["createdAt", "DESC"]]
        });

        return res.status(200).json({
            message: "Announcements retrieved successfully",
            announcements
        });
    } catch (error) {
        console.error("Error retrieving announcements:", error);

        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
};

export const getAnnoncmentById = async (req, res) => {
    try {
        const announcement = await Announcments.findOne({
            where: { announcmentID: req.params.id }
        });

        if (!announcement) {
            return res.status(404).json({
                message: "Announcement not found"
            });
        }

        return res.status(200).json({
            message: "Announcement retrieved successfully",
            announcement
        });
    } catch (error) {
        console.error("Error retrieving announcement:", error);

        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
};

export const updateAnnouncment = async (req, res) => {
    try {
        const announcement = await Announcments.findOne({
            where: { announcmentID: req.params.id }
        });

        if (!announcement) {
            return res.status(404).json({
                message: "Announcement not found"
            });
        }

        const {
            title,
            message,
            targetGroup,
            schoolID
        } = req.body;

        if (title !== undefined) announcement.title = title;
        if (message !== undefined) announcement.message = message;
        if (targetGroup !== undefined) announcement.targetGroup = targetGroup;
        if (schoolID !== undefined) announcement.schoolID = schoolID || null;

        if (req.file) {
            announcement.fileUrl = await uploadAnnouncementFile(req.file);
        }

        await announcement.save();

        return res.status(200).json({
            message: "Announcement updated successfully",
            announcement
        });
    } catch (error) {
        console.error("Error updating announcement:", error);

        if (req.file?.path) {
            await fs.unlink(req.file.path).catch(() => {});
        }

        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
};

export const deleteAnnouncment = async (req, res) => {
    try {
        const announcement = await Announcments.findOne({
            where: { announcmentID: req.params.id }
        });

        if (!announcement) {
            return res.status(404).json({
                message: "Announcement not found"
            });
        }

        await announcement.destroy();

        return res.status(200).json({
            message: "Announcement deleted successfully"
        });
    } catch (error) {
        console.error("Error deleting announcement:", error);

        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
};
