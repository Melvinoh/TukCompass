import { Op } from "sequelize";
import { Course } from "../../modules/Acdemics/course.js";
import { Class } from "../../modules/Acdemics/class.js";
import { CourseUnit } from "../../modules/Acdemics/courseUnit.js";

export const addCourse = async (req, res) => {
    const { courseID, courseName, departmentID } = req.body;

    if (
        typeof courseID !== "string" || !courseID.trim() ||
        typeof courseName !== "string" || !courseName.trim() ||
        typeof departmentID !== "string" || !departmentID.trim()
    ) {
        return res.status(400).json({
            success: false,
            message: "Course ID, course name and department ID are required."
        });
    }

    try {
        const course = await Course.create({
            courseID: courseID.trim(),
            courseName: courseName.trim(),
            departmentID: departmentID.trim()
        });

        return res.status(201).json({
            success: true,
            message: "Course created successfully.",
            data: course
        });
    } catch (error) {
        console.error("Add course error:", error);

        return res.status(
            error.name === "SequelizeUniqueConstraintError" ? 409 :
            error.name === "SequelizeForeignKeyConstraintError" ? 400 : 500
        ).json({
            success: false,
            message: "Failed to create course.",
            error: error.message
        });
    }
};

export const getCourses = async (req, res) => {
    try {
        const limit = Math.min(
            Math.max(parseInt(req.query.limit, 10) || 100, 1),
            200
        );
        const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);

        const where = {};

        if (req.query.departmentID) {
            where.departmentID = req.query.departmentID;
        }

        if (req.query.search?.trim()) {
            where[Op.or] = [
                { courseID: { [Op.like]: `%${req.query.search.trim()}%` } },
                { courseName: { [Op.like]: `%${req.query.search.trim()}%` } }
            ];
        }

        const result = await Course.findAndCountAll({
            where,
            limit,
            offset,
            order: [["courseName", "ASC"]]
        });

        return res.json({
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
        console.error("Get courses error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve courses."
        });
    }
};

export const getCourse = async (req, res) => {
    try {
        const course = await Course.findByPk(req.params.courseID);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found."
            });
        }

        return res.json({ success: true, data: course });
    } catch (error) {
        console.error("Get course error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve course."
        });
    }
};

export const updateCourse = async (req, res) => {
    const { courseName, departmentID } = req.body;

    if (
        courseName === undefined &&
        departmentID === undefined
    ) {
        return res.status(400).json({
            success: false,
            message: "Provide courseName or departmentID to update."
        });
    }

    if (
        courseName !== undefined &&
        (typeof courseName !== "string" || !courseName.trim())
    ) {
        return res.status(400).json({
            success: false,
            message: "Course name must be a non-empty string."
        });
    }

    try {
        const course = await Course.findByPk(req.params.courseID);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found."
            });
        }

        const changes = {};

        if (courseName !== undefined) {
            changes.courseName = courseName.trim();
        }

        if (departmentID !== undefined) {
            changes.departmentID = departmentID.trim();
        }

        await course.update(changes);

        return res.json({
            success: true,
            message: "Course updated successfully.",
            data: course
        });
    } catch (error) {
        console.error("Update course error:", error);
        return res.status(
            error.name === "SequelizeForeignKeyConstraintError" ? 400 : 500
        ).json({
            success: false,
            message: "Failed to update course.",
            error: error.message
        });
    }
};

export const deleteCourse = async (req, res) => {
    try {
        const course = await Course.findByPk(req.params.courseID);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found."
            });
        }

        const classCount = await Class.count({
            where: { courseID: course.courseID }
        });

        const courseUnitCount = await CourseUnit.count({
            where: { courseID: course.courseID }
        });

        if (classCount > 0 || courseUnitCount > 0) {
            return res.status(409).json({
                success: false,
                message: "This course has classes or assigned units. Reassign or remove those records before deleting it.",
                linkedClasses: classCount,
                linkedCourseUnits: courseUnitCount
            });
        }

        await course.destroy();

        return res.json({
            success: true,
            message: "Course deleted successfully."
        });
    } catch (error) {
        console.error("Delete course error:", error);
        return res.status(
            error.name === "SequelizeForeignKeyConstraintError" ? 409 : 500
        ).json({
            success: false,
            message: "Failed to delete course. It may still be referenced by other records.",
            error: error.message
        });
    }
};
