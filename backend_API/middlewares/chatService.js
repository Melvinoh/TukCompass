import { Op } from "sequelize";

import { User } from "../modules/Users.js";
import { Student } from "../modules/Acdemics/students.js";
import { Lecturer } from "../modules/Acdemics/lecturers.js";
import { Class } from "../modules/Acdemics/class.js";
import { Course } from "../modules/Acdemics/course.js";
import { UnitOffering } from "../modules/Acdemics/unitOffering.js";
import { Schedule } from "../modules/Acdemics/schedule.js";
import { ScheduleCourse } from "../modules/Acdemics/scheduleCourse.js";

import { Chats } from "../modules/chats/chats.js";
import { ChatMember } from "../modules/chats/chatMembers.js";
import { ClassChatGroup } from "../modules/chats/classChatGroups.js";

const getStudentSchoolID = async (studentID) => {
    const student = await Student.findByPk(studentID);

    if (!student?.courseID) return null;

    const course = await Course.findByPk(student.courseID);

    return course?.schoolID || null;
};

const getUserSchoolID = async (user) => {
    if (user.role === "lecturer") {
        const lecturer = await Lecturer.findByPk(user.userID);
        return lecturer?.schoolID || null;
    }

    if (user.role === "student") {
        return getStudentSchoolID(user.userID);
    }

    return null;
};

/**
 * Checks whether two users are allowed to communicate.
 *
 * Rules:
 * - Admins can communicate with users.
 * - Students can communicate with admins.
 * - Students and lecturers must belong to the same school.
 * - Students can communicate with other students taking the same course.
 */
export const assertCanMessage = async (senderID, receiverID) => {
    if (!senderID || !receiverID || senderID === receiverID) {
        throw new Error("Invalid conversation participants.");
    }

    const [sender, receiver] = await Promise.all([
        User.findByPk(senderID),
        User.findByPk(receiverID)
    ]);

    if (!sender || !receiver) {
        throw new Error("One or both users could not be found.");
    }

    if (sender.status !== "active" || receiver.status !== "active") {
        throw new Error("Inactive users cannot participate in conversations.");
    }

    if (sender.role === "admin") {
        return { sender, receiver };
    }

    if (receiver.role === "admin") {
        if (["student", "lecturer"].includes(sender.role)) {
            return { sender, receiver };
        }
    }

    if (
        sender.role === "student" &&
        receiver.role === "student"
    ) {
        const [firstStudent, secondStudent] = await Promise.all([
            Student.findByPk(senderID),
            Student.findByPk(receiverID)
        ]);

        if (
            firstStudent?.courseID &&
            firstStudent.courseID === secondStudent?.courseID
        ) {
            return { sender, receiver };
        }

        throw new Error(
            "Students can only message other students taking the same course."
        );
    }

    const allowedPair =
        (sender.role === "student" && receiver.role === "lecturer") ||
        (sender.role === "lecturer" && receiver.role === "student");

    if (allowedPair) {
        const [senderSchool, receiverSchool] = await Promise.all([
            getUserSchoolID(sender),
            getUserSchoolID(receiver)
        ]);

        if (
            senderSchool &&
            receiverSchool &&
            senderSchool === receiverSchool
        ) {
            return { sender, receiver };
        }

        throw new Error(
            "Students and lecturers can only communicate within the same school."
        );
    }

    throw new Error("You are not allowed to start this conversation.");
};


/**
 * Creates or retrieves an existing private conversation.
 */

export const getOrCreatePrivateChat = async (senderID, receiverID) => {
    await assertCanMessage(senderID, receiverID);

    const memberships = await ChatMember.findAll({
        where: { userID: senderID },
        attributes: ["chatID"]
    });

    const chatIDs = memberships.map((item) => item.chatID);

    if (chatIDs.length) {
        const existing = await ChatMember.findOne({
            where: {
                chatID: { [Op.in]: chatIDs },
                userID: receiverID
            },
            include: [{
                model: Chats,
                required: true,
                where: { type: "private" }
            }]
        });

        if (existing) {
            return existing.chats_tb || existing.chat_tb ||
                await Chats.findByPk(existing.chatID);
        }
    }

    const transaction = await Chats.sequelize.transaction();

    try {
        const chat = await Chats.create({
            type: "private"
        }, { transaction });

        await ChatMember.bulkCreate([
            { chatID: chat.chatID, userID: senderID },
            { chatID: chat.chatID, userID: receiverID }
        ], { transaction });

        await transaction.commit();

        return chat;
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
};

/**
 * Creates the one permanent group belonging to a class.
 * The unique classID constraint prevents duplicate groups.
 */
export const ensureClassChatGroup = async (classID) => {
    const existing = await ClassChatGroup.findOne({
        where: { classID },
        include: [{ model: Chats }]
    });

    if (existing) {
        return existing;
    }

    const classRecord = await Class.findByPk(classID);

    if (!classRecord) {
        throw new Error("Class not found.");
    }

    const course = await Course.findByPk(classRecord.courseID);

    const transaction = await Chats.sequelize.transaction();

    try {
        const chat = await Chats.create({
            type: "group",
            chatName: course
                ? `${course.courseName} - ${classRecord.classID}`
                : `Class ${classRecord.classID}`
        }, { transaction });

        const group = await ClassChatGroup.create({
            classID,
            chatID: chat.chatID
        }, { transaction });

        await transaction.commit();

        return {
            ...group.toJSON(),
            chats_tb: chat
        };
    } catch (error) {
        if (!transaction.finished) {
            await transaction.rollback();
        }

        // Another request may have created the group simultaneously.
        const created = await ClassChatGroup.findOne({
            where: { classID },
            include: [{ model: Chats }]
        });

        if (created) return created;

        throw error;
    }
};

/**
 * Adds a user to a group only if they are not already a member.
 */
export const addChatMember = async (chatID, userID) => {
    const [membership, created] = await ChatMember.findOrCreate({
        where: { chatID, userID },
        defaults: { chatID, userID }
    });

    return { membership, created };
};

/**
 * Confirms that a lecturer currently teaches a unit scheduled
 * for the requested class and academic period.
 */
export const lecturerTeachesClass = async (lecturerID, classRecord) => {
    if (
        !classRecord?.courseID ||
        !classRecord?.academicYear ||
        !classRecord?.currentYear ||
        !classRecord?.currentSem
    ) {
        return false;
    }

    const offering = await UnitOffering.findOne({
        where: {
            lecturerID,
            academicYear: classRecord.academicYear,
            year: classRecord.currentYear,
            sem: classRecord.currentSem
        },
        include: [{
            model: Schedule,
            required: true,
            include: [{
                model: ScheduleCourse,
                required: true,
                where: {
                    courseID: classRecord.courseID
                }
            }]
        }]
    });

    return Boolean(offering);
};

/**
 * Checks access to a particular class group.
 */
export const assertCanAccessClassGroup = async (user, classID) => {
    const classRecord = await Class.findByPk(classID);

    if (!classRecord) {
        throw new Error("Class not found.");
    }

    if (user.role === "admin") {
        return classRecord;
    }

    if (user.role === "student") {
        const student = await Student.findByPk(user.userID);

        if (!student || student.classID !== classID) {
            throw new Error(
                "Students can only access their own class group."
            );
        }

        return classRecord;
    }

    if (user.role === "lecturer") {
        const [lecturer, course] = await Promise.all([
            Lecturer.findByPk(user.userID),
            Course.findByPk(classRecord.courseID)
        ]);

        if (
            !lecturer ||
            !course ||
            lecturer.schoolID !== course.schoolID
        ) {
            throw new Error(
                "You can only access class groups in your school."
            );
        }

        const teaches = await lecturerTeachesClass(
            user.userID,
            classRecord
        );

        if (!teaches) {
            throw new Error(
                "You do not teach this class in its current academic period."
            );
        }

        return classRecord;
    }

    throw new Error("You are not allowed to access this class group.");
};

/**
 * Resolves an existing group/private chat for sending a message.
 * A user must already be a member when sending to a chatID.
 */
export const resolveChatForMessage = async ({
    userID,
    chatID,
    receiverID
}) => {
    if (chatID) {
        const membership = await ChatMember.findOne({
            where: { chatID, userID }
        });

        if (!membership) {
            throw new Error("You are not a member of this chat.");
        }

        const chat = await Chats.findByPk(chatID);

        if (!chat) {
            throw new Error("Chat not found.");
        }

        return chat;
    }

    if (receiverID) {
        return getOrCreatePrivateChat(userID, receiverID);
    }

    throw new Error("A chatID or receiverID is required.");
};

/**
 * Creates permanent group records for all existing classes.
 * Call this once after database synchronization during startup.
 */
export const provisionAllClassGroups = async () => {
    const classes = await Class.findAll({
        attributes: ["classID"]
    });

    for (const item of classes) {
        await ensureClassChatGroup(item.classID);
    }

    console.log(
        `Class chat groups checked: ${classes.length} classes.`
    );

    return classes.length;
};