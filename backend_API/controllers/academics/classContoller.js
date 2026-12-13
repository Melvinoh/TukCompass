import { Class } from "../../modules/Acdemics/class.js";
import { Course } from "../../modules/Acdemics/course.js";
import { sequelize } from "../../config/sequelizeDB.js";
import { QueryTypes, Op } from "sequelize";

import {
    getYearSemister
} from "../../middlewares/academicProgression.js";


const normalizeClassRecord = (item, index) => {
    const classID =
        typeof item.classID === "string"
            ? item.classID.trim().toUpperCase()
            : "";

    const courseID =
        typeof item.courseID === "string"
            ? item.courseID.trim().toUpperCase()
            : "";

    const enrolmentYear = Number(item.enrolmentYear);

    const completionYear =
        item.completionYear === undefined ||
        item.completionYear === null ||
        item.completionYear === ""
            ? null
            : Number(item.completionYear);

    if (!classID) {
        throw new Error(`Record ${index + 1}: Class ID is required.`);
    }

    if (!courseID) {
        throw new Error(`Record ${index + 1}: Course is required.`);
    }

    if (
        !Number.isInteger(enrolmentYear) ||
        enrolmentYear < 1900
    ) {
        throw new Error(
            `Record ${index + 1}: Enter a valid enrolment year.`
        );
    }

    if (
        completionYear !== null &&
        (
            !Number.isInteger(completionYear) ||
            completionYear < enrolmentYear
        )
    ) {
        throw new Error(
            `Record ${index + 1}: Completion year must be valid and cannot be earlier than enrolment year.`
        );
    }

    if (
        item.classRep !== undefined &&
        item.classRep !== null &&
        typeof item.classRep !== "string"
    ) {
        throw new Error(
            `Record ${index + 1}: Invalid class representative user ID.`
        );
    }

    const calendar = getYearSemister(
        enrolmentYear,
        completionYear
    );

    return {
        classID,
        courseID,
        classRep: item.classRep?.trim() || null,
        enrolmentYear,
        completionYear,
        currentYear: calendar.Year,
        currentSem: calendar.semister,
        academicYear: calendar.academicYear
    };
};


export const addClass = async (req, res) => {
    const {
        classID,
        courseID,
        classRep,
        enrolmentYear,
        completionYear
    } = req.body;

    if (
        typeof classID !== "string" || !classID.trim() ||
        typeof courseID !== "string" || !courseID.trim() ||
        !Number.isInteger(Number(enrolmentYear)) ||
        Number(enrolmentYear) < 1900
    ) {
        return res.status(400).json({
            success: false,
            message: "Class ID, course ID and a valid enrolment year are required."
        });
    }

    if (
        completionYear !== undefined &&
        completionYear !== null &&
        completionYear !== "" &&
        (
            !Number.isInteger(Number(completionYear)) ||
            Number(completionYear) < Number(enrolmentYear)
        )
    ) {
        return res.status(400).json({
            success: false,
            message: "Completion year must be a valid year not earlier than enrolment year."
        });
    }

    try {
        const normalized = normalizeClassRecord(req.body, 0);

        const course = await Course.findByPk(normalized.courseID);

        if (!course) {
            return res.status(400).json({
                success: false,
                message: `Course ${normalized.courseID} does not exist.`
            });
        }

        const newClass = await Class.create(normalized);

        return res.status(201).json({
            success: true,
            message: "Class created successfully.",
            data: newClass
        });

    } catch (error) {
        console.error("Add class error:", error);

        return res.status(
            error.name === "SequelizeUniqueConstraintError" ? 409 :
            error.name === "SequelizeForeignKeyConstraintError" ? 400 :
            error.message?.startsWith("Record") ? 400 : 500
        ).json({
            success: false,
            message: error.message || "Failed to create class."
        });
    }
};


export const addClassesBulk = async (req, res) => {
    const { items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
            success: false,
            message: "Submit at least one class in the items array."
        });
    }

    if (items.length > 100) {
        return res.status(400).json({
            success: false,
            message: "You can create a maximum of 100 classes per batch."
        });
    }

    let transaction;

    try {
        const normalizedRows = items.map((item, index) => {
            if (!item || typeof item !== "object" || Array.isArray(item)) {
                throw new Error(`Record ${index + 1}: Invalid class record.`);
            }

            return normalizeClassRecord(item, index);
        });

        // Prevent duplicates inside the submitted batch.
        const submittedIDs = normalizedRows.map(row => row.classID);
        const uniqueIDs = new Set(submittedIDs);

        if (uniqueIDs.size !== submittedIDs.length) {
            return res.status(409).json({
                success: false,
                message: "The batch contains duplicate class IDs. Each class ID must be unique."
            });
        }

        transaction = await sequelize.transaction();

        // Validate all courses before creating any classes.
        const courseIDs = [
            ...new Set(normalizedRows.map(row => row.courseID))
        ];

        const existingCourses = await Course.findAll({
            where: {
                courseID: {
                    [Op.in]: courseIDs
                }
            },
            attributes: ["courseID"],
            transaction
        });

        const existingCourseIDs = new Set(
            existingCourses.map(course => course.courseID)
        );

        const missingCourses = courseIDs.filter(
            courseID => !existingCourseIDs.has(courseID)
        );

        if (missingCourses.length > 0) {
            await transaction.rollback();
            transaction = null;

            return res.status(400).json({
                success: false,
                message: "Some selected courses do not exist.",
                missingCourses
            });
        }

        // One transaction ensures the batch is all-or-nothing.
        const createdClasses = await Class.bulkCreate(
            normalizedRows,
            {
                transaction,
                validate: true,
                returning: true
            }
        );

        await transaction.commit();
        transaction = null;

        return res.status(201).json({
            success: true,
            message: `${createdClasses.length} classes created successfully.`,
            createdCount: createdClasses.length,
            data: createdClasses
        });

    } catch (error) {
        if (transaction) {
            await transaction.rollback();
        }

        console.error("Bulk class creation error:", error);

        const isConflict =
            error.name === "SequelizeUniqueConstraintError" ||
            error.name === "SequelizeBulkRecordError";

        const isValidationError =
            error.message?.startsWith("Record") ||
            error.name === "SequelizeValidationError";

        return res.status(
            isConflict ? 409 :
            isValidationError ||
            error.name === "SequelizeForeignKeyConstraintError" ? 400 : 500
        ).json({
            success: false,
            message: error.message || "Bulk class creation failed. No classes were created."
        });
    }
};


export const getClasses = async (req, res) => {
    try {
        const limit = Math.min(
            Math.max(parseInt(req.query.limit, 10) || 100, 1),
            200
        );

        const offset = Math.max(
            parseInt(req.query.offset, 10) || 0,
            0
        );

        const where = {};

        if (req.query.courseID) {
            where.courseID = req.query.courseID;
        }

        if (req.query.academicYear) {
            where.academicYear = req.query.academicYear;
        }

        if (req.query.search?.trim()) {
            const search = req.query.search.trim();

            where[Op.or] = [
                {
                    classID: {
                        [Op.like]: `%${search}%`
                    }
                },
                {
                    courseID: {
                        [Op.like]: `%${search}%`
                    }
                }
            ];
        }

        const result = await Class.findAndCountAll({
            where,

            include: [{
                model: Course,
                required: false
            }],

            limit,
            offset,

            order: [["classID", "ASC"]]
        });

        return res.status(200).json({
            success: true,
            data: result.rows,

            pagination: {
                total: result.count,
                limit,
                offset,
                returned: result.rows.length
            }
        });

    } catch (error) {
        console.error("Get classes error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve classes.",
            error: error.message
        });
    }
};


export const getClass = async (req, res) => {
    try {
        const classData = await Class.findByPk(
            req.params.classID,
            {
                include: [{
                    model: Course,
                    required: false
                }]
            }
        );

        if (!classData) {
            return res.status(404).json({
                success: false,
                message: "Class not found."
            });
        }

        return res.status(200).json({
            success: true,
            data: classData
        });

    } catch (error) {
        console.error("Get class error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve class.",
            error: error.message
        });
    }
};


export const updateClass = async (req, res) => {
    const {
        courseID,
        classRep,
        enrolmentYear,
        completionYear
    } = req.body;

    if (
        courseID === undefined &&
        classRep === undefined &&
        enrolmentYear === undefined &&
        completionYear === undefined
    ) {
        return res.status(400).json({
            success: false,
            message: "Provide at least one field to update."
        });
    }

    try {
        const classData = await Class.findByPk(
            req.params.classID
        );

        if (!classData) {
            return res.status(404).json({
                success: false,
                message: "Class not found."
            });
        }

        const changes = {};

        if (courseID !== undefined) {
            if (
                typeof courseID !== "string" ||
                !courseID.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "A valid course ID is required."
                });
            }

            const normalizedCourseID = courseID.trim().toUpperCase();
            const course = await Course.findByPk(normalizedCourseID);

            if (!course) {
                return res.status(400).json({
                    success: false,
                    message: `Course ${normalizedCourseID} does not exist.`
                });
            }

            changes.courseID = normalizedCourseID;
        }

        if (classRep !== undefined) {
            if (
                classRep !== null &&
                typeof classRep !== "string"
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid class representative."
                });
            }

            changes.classRep = classRep?.trim() || null;
        }

        const newEnrolmentYear = enrolmentYear !== undefined
            ? Number(enrolmentYear)
            : Number(classData.enrolmentYear);

        if (
            enrolmentYear !== undefined &&
            (
                !Number.isInteger(newEnrolmentYear) ||
                newEnrolmentYear < 1900
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid enrolment year."
            });
        }

        if (enrolmentYear !== undefined) {
            changes.enrolmentYear = newEnrolmentYear;
        }

        const newCompletionYear = completionYear !== undefined
            ? completionYear === null || completionYear === ""
                ? null
                : Number(completionYear)
            : classData.completionYear;

        if (
            completionYear !== undefined &&
            newCompletionYear !== null &&
            (
                !Number.isInteger(newCompletionYear) ||
                newCompletionYear < newEnrolmentYear
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid completion year. It cannot be earlier than the enrolment year."
            });
        }

        if (completionYear !== undefined) {
            changes.completionYear = newCompletionYear;
        }

        if (
            enrolmentYear !== undefined ||
            completionYear !== undefined
        ) {
            const calendar = getYearSemister(
                newEnrolmentYear,
                newCompletionYear
            );

            changes.currentYear = calendar.Year;
            changes.currentSem = calendar.semister;
            changes.academicYear = calendar.academicYear;
        }

        await classData.update(changes);

        return res.status(200).json({
            success: true,
            message: "Class updated successfully.",
            data: classData
        });

    } catch (error) {
        console.error("Update class error:", error);

        return res.status(
            error.name === "SequelizeForeignKeyConstraintError" ? 400 : 500
        ).json({
            success: false,
            message: "Failed to update class.",
            error: error.message
        });
    }
};


export const deleteClass = async (req, res) => {
    try {
        const classData = await Class.findByPk(
            req.params.classID
        );

        if (!classData) {
            return res.status(404).json({
                success: false,
                message: "Class not found."
            });
        }

        const studentRecords = await sequelize.query(
            `SELECT COUNT(*) AS total
             FROM students_tb
             WHERE classID = :classID`,
            {
                replacements: {
                    classID: classData.classID
                },

                type: QueryTypes.SELECT
            }
        );

        const studentCount = Number(
            studentRecords[0].total
        );

        if (studentCount > 0) {
            return res.status(409).json({
                success: false,
                message: "This class has registered students. Reassign them before deleting the class.",
                linkedStudents: studentCount
            });
        }

        await classData.destroy();

        return res.status(200).json({
            success: true,
            message: "Class deleted successfully."
        });

    } catch (error) {
        console.error("Delete class error:", error);

        return res.status(409).json({
            success: false,
            message: "Could not delete class. It may still be referenced by other records.",
            error: error.message
        });
    }
};
