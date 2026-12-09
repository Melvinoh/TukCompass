import { Class } from "../../modules/Acdemics/class.js";
import { Course } from "../../modules/Acdemics/course.js";
import { sequelize } from "../../config/sequelizeDB.js";
import { QueryTypes, Op } from "sequelize";

import {
    getYearSemister
} from "../../middlewares/academicProgression.js";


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
        // Calculate the current academic progression.
        const calendar = getYearSemister(
            Number(enrolmentYear),
            completionYear ? Number(completionYear) : null
        );

        const newClass = await Class.create({
            classID: classID.trim().toUpperCase(),
            courseID: courseID.trim().toUpperCase(),

            classRep: classRep?.trim() || null,

            enrolmentYear: Number(enrolmentYear),

            completionYear: completionYear
                ? Number(completionYear)
                : null,

            currentYear: calendar.Year,
            currentSem: calendar.semister,
            academicYear: calendar.academicYear
        });

        return res.status(201).json({
            success: true,
            message: "Class created successfully.",
            data: newClass
        });

    } catch (error) {
        console.error("Add class error:", error);

        return res.status(
            error.name === "SequelizeUniqueConstraintError" ? 409 :
            error.name === "SequelizeForeignKeyConstraintError" ? 400 : 500
        ).json({
            success: false,
            message: "Failed to create class.",
            error: error.message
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

        // Update course.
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

            changes.courseID = courseID.trim().toUpperCase();
        }

        // Update class representative.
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

        // Determine the enrolment year to use.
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

        // Determine the completion year to use.
        const newCompletionYear = completionYear !== undefined
            ? completionYear === null
                ? null
                : Number(completionYear)
            : classData.completionYear;

        if (
            completionYear !== undefined &&
            completionYear !== null &&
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

        // Recalculate academic progression whenever
        // enrolmentYear or completionYear changes.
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

        // Check whether students are still assigned
        // to this class before allowing deletion.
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
