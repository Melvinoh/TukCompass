import { User } from "../../modules/Users.js";
import { sequelize } from "../../config/sequelizeDB.js";
import { Student } from "../../modules/Acdemics/students.js";
import { Course } from "../../modules/Acdemics/course.js";
import { Class } from "../../modules/Acdemics/class.js";
import { Department } from "../../modules/Acdemics/department.js";
import { Lecturer } from "../../modules/Acdemics/lecturers.js";
import { School } from "../../modules/Acdemics/schools.js";
import { Faculty } from "../../modules/Acdemics/Faculty.js";

import bcrypt from "bcryptjs";
import fs from "fs/promises";
import { timingSafeEqual } from "node:crypto";
import { cloudinary } from "../../config/cloudinary.js";


const validateEnrolmentYear = (enrolmentYear) => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    const latestAllowedYear =
        currentMonth >= 9 ? currentYear : currentYear - 1;

    const year = Number(enrolmentYear);

    if (
        !Number.isInteger(year) ||
        year < 1900 ||
        year > latestAllowedYear
    ) {
        return {
            valid: false,
            message: "Invalid enrolment year"
        };
    }

    return {
        valid: true,
        message: "Valid enrolment year"
    };
};


const validateManualUserID = (userID, role) => {
    const normalizedID = String(userID || "").trim().toUpperCase();

    const patterns = {
        admin: /^A[A-Z]{3}\/\d{5}$/,
        lecturer: /^L[A-Z]{3}\/\d{5}$/
    };

    const pattern = patterns[role];

    if (!pattern || !pattern.test(normalizedID)) {
        return {
            valid: false,
            message: role === "admin"
                ? "Invalid admin ID. Expected format: ACCI/00045"
                : "Invalid lecturer ID. Expected format: LCCI/00086"
        };
    }

    return {
        valid: true,
        userID: normalizedID
    };
};


/**
 * Builds a registration prefix using:
 * Faculty prefix + School prefix + Course code.
 *
 * Example:
 * S + C + CT = SCCT
 */
const getCourseRegistrationPrefix = async (course, transaction) => {
    const department = await Department.findByPk(course.departmentID, {
        transaction
    });

    if (!department) {
        throw new Error("The selected course has no valid department.");
    }

    const school = await School.findByPk(department.schoolID, {
        transaction
    });

    if (!school) {
        throw new Error("The selected department has no valid school.");
    }

    const faculty = await Faculty.findByPk(school.facultyID, {
        transaction
    });

    if (!faculty) {
        throw new Error("The selected school has no valid faculty.");
    }

    const facultyPrefix = String(faculty.registrationPrefix || "")
        .trim()
        .toUpperCase();

    const schoolPrefix = String(school.registrationPrefix || "")
        .trim()
        .toUpperCase();

    const courseCode = String(course.registrationCode || "")
        .trim()
        .toUpperCase();

    if (!/^[A-Z]{1,3}$/.test(facultyPrefix)) {
        throw new Error(
            `Invalid registration prefix configured for faculty: ${faculty.facultyName}`
        );
    }

    if (!/^[A-Z]{1,3}$/.test(schoolPrefix)) {
        throw new Error(
            `Invalid registration prefix configured for school: ${school.schoolName}`
        );
    }

    if (!/^[A-Z]{1,3}$/.test(courseCode)) {
        throw new Error(
            `Invalid registration code configured for course: ${course.courseName}`
        );
    }

    const prefix = `${facultyPrefix}${schoolPrefix}${courseCode}`;

    if (prefix.length > 9) {
        throw new Error("The generated registration prefix is too long.");
    }

    return prefix;
};


/**
 * Allocates the next number for a course.
 *
 * The sequence is locked inside the registration transaction.
 * This prevents two simultaneous registrations from receiving
 * the same number.
 *
 * The counter belongs to courseID, not the academic year.
 */
const generateStudentRegistrationNumber = async (
    course,
    enrolmentYear,
    transaction
) => {
    const registrationPrefix = await getCourseRegistrationPrefix(
        course,
        transaction
    );

    // Create the sequence row only if this course has never
    // received a registration number before.
    await sequelize.query(
        `
        INSERT IGNORE INTO course_registration_sequences
            (courseID, registrationPrefix, lastNumber, createdAt, updatedAt)
        VALUES
            (:courseID, :registrationPrefix, 0, NOW(), NOW())
        `,
        {
            replacements: {
                courseID: course.courseID,
                registrationPrefix
            },
            transaction
        }
    );

    // Lock this course's sequence row until the transaction commits.
    const [sequenceRows] = await sequelize.query(
        `
        SELECT lastNumber
        FROM course_registration_sequences
        WHERE courseID = :courseID
        FOR UPDATE
        `,
        {
            replacements: {
                courseID: course.courseID
            },
            transaction
        }
    );

    if (!sequenceRows || sequenceRows.length === 0) {
        throw new Error("Unable to allocate a student registration number.");
    }

    const nextNumber = Number(sequenceRows[0].lastNumber) + 1;

    if (!Number.isSafeInteger(nextNumber)) {
        throw new Error("The course registration sequence has reached its limit.");
    }

    await sequelize.query(
        `
        UPDATE course_registration_sequences
        SET
            registrationPrefix = :registrationPrefix,
            lastNumber = :nextNumber,
            updatedAt = NOW()
        WHERE courseID = :courseID
        `,
        {
            replacements: {
                courseID: course.courseID,
                registrationPrefix,
                nextNumber
            },
            transaction
        }
    );

    const paddedNumber = String(nextNumber).padStart(5, "0");

    return `${registrationPrefix}/${paddedNumber}/${enrolmentYear}`;
};


/**
 * Register students, lecturers and admins.
 *
 * Students receive automatically generated registration numbers.
 * Admin and lecturer IDs retain their existing manual format.
 */
export const userRegistration = async (req, res) => {
    let transaction;

    try {
        const {
            fname,
            sname,
            email,
            userID,
            role,
            courseName,
            enrolmentYear,
            password,
            departmentName,
            adminInviteCode
        } = req.body;

        const normalizedRole = String(role || "")
            .trim()
            .toLowerCase();

        if (!fname || !sname || !email || !password) {
            return res.status(400).json({
                message: "Please provide all required registration details."
            });
        }

        if (!["admin", "student", "lecturer"].includes(normalizedRole)) {
            return res.status(400).json({
                message: "Invalid user role."
            });
        }

        let normalizedUserID = null;

        // Admin and lecturer IDs continue using the existing format.
        // Student IDs are generated automatically below.
        if (normalizedRole !== "student") {
            const idValidation = validateManualUserID(
                userID,
                normalizedRole
            );

            if (!idValidation.valid) {
                return res.status(400).json({
                    message: idValidation.message
                });
            }

            normalizedUserID = idValidation.userID;
        }

        if (normalizedRole === "admin") {
            const configuredCode = process.env.ADMIN_INVITE_CODE;

            if (!configuredCode) {
                return res.status(503).json({
                    message: "Admin registration is not configured."
                });
            }

            const expected = Buffer.from(configuredCode);
            const supplied = Buffer.from(String(adminInviteCode || ""));

            const validCode =
                expected.length === supplied.length &&
                timingSafeEqual(expected, supplied);

            if (!validCode) {
                return res.status(403).json({
                    message: "Invalid admin invitation code."
                });
            }
        }

        if (normalizedRole === "student") {
            if (!courseName || !enrolmentYear) {
                return res.status(400).json({
                    message: "Course and enrolment year are required."
                });
            }

            const yearValidation = validateEnrolmentYear(enrolmentYear);

            if (!yearValidation.valid) {
                return res.status(400).json({
                    message: yearValidation.message
                });
            }
        }

        if (normalizedRole === "lecturer" && !departmentName) {
            return res.status(400).json({
                message: "Department is required for lecturer registration."
            });
        }

        const hashPassword = await bcrypt.hash(password, 12);

        transaction = await sequelize.transaction();

        let course = null;
        let classRec = null;
        let department = null;

        // Find the student's course and class.
        if (normalizedRole === "student") {
            course = await Course.findOne({
                where: { courseName },
                transaction
            });

            if (!course) {
                const error = new Error("Course not found.");
                error.statusCode = 404;
                throw error;
            }

            classRec = await Class.findOne({
                where: {
                    courseID: course.courseID,
                    enrolmentYear
                },
                transaction
            });

            if (!classRec) {
                const error = new Error(
                    "Could not find the student's class for the selected course and enrolment year."
                );
                error.statusCode = 404;
                throw error;
            }

            // Generate the registration number inside this transaction.
            normalizedUserID = await generateStudentRegistrationNumber(
                course,
                enrolmentYear,
                transaction
            );
        }

        // Find lecturer's department.
        if (normalizedRole === "lecturer") {
            department = await Department.findOne({
                where: { departmentName },
                transaction
            });

            if (!department) {
                const error = new Error("Department not found.");
                error.statusCode = 404;
                throw error;
            }
        }

        const newUser = await User.create(
            {
                userID: normalizedUserID,
                fname: String(fname).trim(),
                sname: String(sname).trim(),
                email: String(email).trim().toLowerCase(),
                password: hashPassword,
                role: normalizedRole,
                status: "active"
            },
            {
                transaction
            }
        );

        if (normalizedRole === "student") {
            await Student.create(
                {
                    studentID: normalizedUserID,
                    courseID: course.courseID,
                    classID: classRec.classID
                },
                {
                    transaction
                }
            );
        }

        if (normalizedRole === "lecturer") {
            await Lecturer.create(
                {
                    lecturerID: normalizedUserID,
                    departmentID: department.departmentID
                },
                {
                    transaction
                }
            );
        }

        await transaction.commit();
        transaction = null;

        const safeUser = newUser.toJSON();
        delete safeUser.password;

        return res.status(201).json({
            message: "User registered successfully.",
            user: safeUser,
            ...(normalizedRole === "student"
                ? { registrationNumber: normalizedUserID }
                : {})
        });

    } catch (err) {
        if (transaction) {
            await transaction.rollback();
        }

        console.error("Registration error:", err);

        if (err.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({
                message: "An account with these details already exists."
            });
        }

        return res.status(err.statusCode || 500).json({
            error: "Registration failed",
            message: err.message
        });
    }
};


export const updateUser = async (req, res) => {
    const { fname, lname, email, mobile } = req.body;
    const { userID } = req.user;
    const file = req.file;

    if (!file) {
        return res.status(400).json({
            message: "No file uploaded"
        });
    }

    try {
        const profileUrl = await cloudinary.uploader.upload(file.path, {
            resource_type: "image",
            folder: "profile",
            public_id: file.originalname
                .split(".")[0]
                .replace(/\s+/g, "_")
                .replace(/[^a-zA-Z0-9_-]/g, "")
        });

        await fs.unlink(file.path);

        const user = await User.findOne({
            where: { userID }
        });

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        user.fname = fname || user.fname;
        user.sname = lname || user.sname;
        user.email = email || user.email;
        user.mobile = mobile || user.mobile;
        user.profileUrl = profileUrl.secure_url || user.profileUrl;

        await user.save();

        return res.status(200).json({
            message: "User updated successfully",
            user
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "An error occurred while updating the user",
            error: error.message
        });
    }
};


export const getContacts = async (req, res) => {
    try {
        const userID = req.user.userID;

        console.log("Fetching contacts for userID:", userID);

        const student = await Student.findOne({
            where: { studentID: userID },
            include: {
                model: Course,
                attributes: ["courseID", "courseName", "departmentID"]
            }
        });

        if (!student) {
            return res.status(404).json({
                message: "Student not found"
            });
        }

        const { courseID, departmentID } = student.course_tb;

        const classmates = await Student.findAll({
            where: { courseID },
            include: {
                model: User,
                attributes: [
                    "userID",
                    "fname",
                    "sname",
                    "email",
                    "mobile",
                    "profileUrl"
                ]
            }
        });

        const lecturers = await Lecturer.findAll({
            where: { departmentID },
            include: {
                model: User,
                attributes: [
                    "userID",
                    "fname",
                    "sname",
                    "email",
                    "mobile",
                    "profileUrl"
                ]
            }
        });

        return res.json({
            course: student.course_tb.courseName,
            classmates: classmates.map(c => c.user_tb),
            lecturers: lecturers.map(l => l.user_tb)
        });

    } catch (err) {
        console.error(err);

        return res.status(500).json({
            error: "Server error"
        });
    }
};
