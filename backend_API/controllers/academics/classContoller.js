import { Class } from "../../modules/Acdemics/class.js";
import { Course } from "../../modules/Acdemics/course.js";
import { sequelize } from "../../config/sequelizeDB.js";
import { QueryTypes, Op } from "sequelize";

const getYearSemister = (enrolmentYear) => {
    const date = new Date();
    const currentYear = date.getFullYear();
    const currentMonth = date.getMonth() + 1;

    const startYear = currentMonth >= 9
        ? currentYear + 1
        : currentYear - 1;

    const endYear = startYear + 1;
    const academicYear = `${startYear}/${endYear}`;

    let semester = null;

    if (currentMonth >= 9 && currentMonth <= 12) {
        semester = 1;
    } else if (currentMonth >= 1 && currentMonth <= 4) {
        semester = 2;
    } else {
        semester = 3;
    }

    const currentStudyYear = semester === 1
        ? currentYear - enrolmentYear + 1
        : currentYear - enrolmentYear;

    return {
        Year: Math.max(currentStudyYear, 1),
        semister: semester,
        academicYear
    };
};

// CREATE CLASS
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
        const calendar = getYearSemister(Number(enrolmentYear));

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

// LIST CLASSES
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
            where[Op.or] = [
                {
                    classID: {
                        [Op.like]: `%${req.query.search.trim()}%`
                    }
                },
                {
                    courseID: {
                        [Op.like]: `%${req.query.search.trim()}%`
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

// GET ONE CLASS
export const getClass = async (req, res) => {
    try {
        const classData = await Class.findByPk(req.params.classID, {
            include: [{
                model: Course,
                required: false
            }]
        });

        if (!classData) {
            return res.status(404).json({
                success: false,
                message: "Class not found."
            });
        }

        return res.json({
            success: true,
            data: classData
        });

    } catch (error) {
        console.error("Get class error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve class."
        });
    }
};

// UPDATE CLASS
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
        const classData = await Class.findByPk(req.params.classID);

        if (!classData) {
            return res.status(404).json({
                success: false,
                message: "Class not found."
            });
        }

        const changes = {};

        if (courseID !== undefined) {
            if (typeof courseID !== "string" || !courseID.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "A valid course ID is required."
                });
            }

            changes.courseID = courseID.trim().toUpperCase();
        }

        if (classRep !== undefined) {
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
            const calendar = getYearSemister(newEnrolmentYear);

            changes.enrolmentYear = newEnrolmentYear;
            changes.currentYear = calendar.Year;
            changes.currentSem = calendar.semister;
            changes.academicYear = calendar.academicYear;
        }

        if (completionYear !== undefined) {
            if (
                completionYear !== null &&
                (
                    !Number.isInteger(Number(completionYear)) ||
                    Number(completionYear) < newEnrolmentYear
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid completion year."
                });
            }

            changes.completionYear = completionYear === null
                ? null
                : Number(completionYear);
        }

        await classData.update(changes);

        return res.json({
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

// DELETE CLASS
export const deleteClass = async (req, res) => {
    try {
        const classData = await Class.findByPk(req.params.classID);

        if (!classData) {
            return res.status(404).json({
                success: false,
                message: "Class not found."
            });
        }

        // Check for students without changing the existing Student model.
        const studentRecords = await sequelize.query(
            "SELECT COUNT(*) AS total FROM students_tb WHERE classID = :classID",
            {
                replacements: {
                    classID: classData.classID
                },
                type: QueryTypes.SELECT
            }
        );

        const studentCount = Number(studentRecords[0].total);

        if (studentCount > 0) {
            return res.status(409).json({
                success: false,
                message: "This class has registered students. Reassign them before deleting the class.",
                linkedStudents: studentCount
            });
        }

        await classData.destroy();

        return res.json({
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
