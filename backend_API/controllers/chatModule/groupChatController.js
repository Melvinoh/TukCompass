import { Op } from "sequelize";

import { Class } from "../../modules/Acdemics/class.js";
import { Student } from "../../modules/Acdemics/students.js";
import { Course } from "../../modules/Acdemics/course.js";
import { Lecturer } from "../../modules/Acdemics/lecturers.js";

import { ClassChatGroup } from "../../modules/chats/classChatGroups.js";
import { Chats } from "../../modules/chats/chats.js";
import { ChatMember } from "../../modules/chats/chatMembers.js";

import {
    ensureClassChatGroup,
    addChatMember,
    assertCanAccessClassGroup
} from "../../middlewares/chatService.js";

const getGroupDetails = async (classRecord, userID) => {
    const group = await ensureClassChatGroup(classRecord.classID);

    const chat = await Chats.findByPk(group.chatID);

    const course = await Course.findByPk(classRecord.courseID);

    const members = await ChatMember.count({
        where: { chatID: group.chatID }
    });

    const membership = await ChatMember.findOne({
        where: {
            chatID: group.chatID,
            userID
        }
    });

    return {
        classID: classRecord.classID,
        courseID: classRecord.courseID,
        courseName: course?.courseName || "Unknown course",
        academicYear: classRecord.academicYear,
        year: classRecord.currentYear,
        semester: classRecord.currentSem,
        groupID: group.groupID,
        chatID: group.chatID,
        chatName: chat?.chatName || `Class ${classRecord.classID}`,
        memberCount: members,
        joined: Boolean(membership)
    };
};

/**
 * Student: retrieve their permanent class group.
 * Membership is created automatically.
 */
export const getMyClassGroup = async (req, res) => {
    try {
        if (req.user.role !== "student") {
            return res.status(403).json({
                message: "This endpoint is for students."
            });
        }

        const student = await Student.findByPk(req.user.userID);

        if (!student?.classID) {
            return res.status(404).json({
                message: "Your class has not been assigned."
            });
        }

        const classRecord = await Class.findByPk(student.classID);

        if (!classRecord) {
            return res.status(404).json({
                message: "Your class could not be found."
            });
        }

        const group = await ensureClassChatGroup(classRecord.classID);

        await addChatMember(group.chatID, req.user.userID);

        const details = await getGroupDetails(
            classRecord,
            req.user.userID
        );

        return res.status(200).json({
            message: "Your class group was retrieved successfully.",
            group: details
        });
    } catch (error) {
        console.error("Get student class group:", error);

        return res.status(500).json({
            message: error.message || "Failed to retrieve class group."
        });
    }
};

/**
 * Lecturer: search/list class groups they are currently eligible to join.
 */
export const getAvailableClassGroups = async (req, res) => {
    try {
        if (req.user.role !== "lecturer") {
            return res.status(403).json({
                message: "Only lecturers can use this endpoint."
            });
        }

        const lecturer = await Lecturer.findByPk(req.user.userID);

        if (!lecturer) {
            return res.status(404).json({
                message: "Lecturer record not found."
            });
        }

        const search = String(req.query.search || "").trim();

        const classes = await Class.findAll({
            where: {
                currentYear: { [Op.ne]: null },
                currentSem: { [Op.ne]: null },
                academicYear: { [Op.ne]: null }
            },
            order: [["classID", "ASC"]]
        });

        const groups = [];

        for (const classRecord of classes) {
            try {
                await assertCanAccessClassGroup(
                    req.user,
                    classRecord.classID
                );

                const details = await getGroupDetails(
                    classRecord,
                    req.user.userID
                );

                if (
                    search &&
                    ![
                        details.classID,
                        details.courseName,
                        details.academicYear
                    ].some((value) =>
                        String(value || "")
                            .toLowerCase()
                            .includes(search.toLowerCase())
                    )
                ) {
                    continue;
                }

                groups.push(details);
            } catch {
                // The lecturer is not eligible for this class.
            }
        }

        return res.status(200).json({
            count: groups.length,
            groups
        });
    } catch (error) {
        console.error("Get available class groups:", error);

        return res.status(500).json({
            message: "Failed to retrieve available groups."
        });
    }
};

/**
 * Lecturer/admin: join an eligible class group.
 */
export const joinClassGroup = async (req, res) => {
    try {
        const { classID } = req.params;

        const classRecord = await assertCanAccessClassGroup(
            req.user,
            classID
        );

        const group = await ensureClassChatGroup(classID);

        const result = await addChatMember(
            group.chatID,
            req.user.userID
        );

        return res.status(200).json({
            message: result.created
                ? "You joined the class group successfully."
                : "You are already a member of this group.",
            chatID: group.chatID,
            joined: true
        });
    } catch (error) {
        console.error("Join class group:", error);

        return res.status(403).json({
            message: error.message || "Unable to join this group."
        });
    }
};

/**
 * Lecturer: leave a class group.
 * Students cannot leave their own permanent class group.
 */
export const leaveClassGroup = async (req, res) => {
    try {
        if (req.user.role === "student") {
            return res.status(403).json({
                message:
                    "Students cannot leave their permanent class group."
            });
        }

        const { classID } = req.params;

        await assertCanAccessClassGroup(req.user, classID);

        const group = await ClassChatGroup.findOne({
            where: { classID }
        });

        if (!group) {
            return res.status(404).json({
                message: "Class group not found."
            });
        }

        const [removed] = await ChatMember.destroy({
            where: {
                chatID: group.chatID,
                userID: req.user.userID
            }
        });

        return res.status(200).json({
            message: removed
                ? "You left the class group."
                : "You were not a member of this group.",
            joined: false
        });
    } catch (error) {
        console.error("Leave class group:", error);

        return res.status(403).json({
            message: error.message || "Unable to leave this group."
        });
    }
};