import { Op } from "sequelize";
import { Department } from "../../modules/Acdemics/department.js";
import { Course } from "../../modules/Acdemics/course.js";
import { Lecturer } from "../../modules/Acdemics/lecturers.js";

export const addDepartment = async (req, res) => {
    const {
        departmentID,
        departmentName,
        schoolID,
        departmentHeadID
    } = req.body;

    if (
        typeof departmentID !== "string" || !departmentID.trim() ||
        typeof departmentName !== "string" || !departmentName.trim() ||
        typeof schoolID !== "string" || !schoolID.trim()
    ) {
        return res.status(400).json({
            success: false,
            message: "Department ID, department name and school ID are required."
        });
    }

    try {
        const department = await Department.create({
            departmentID: departmentID.trim(),
            departmentName: departmentName.trim(),
            schoolID: schoolID.trim(),
            departmentHeadID: departmentHeadID?.trim() || null
        });

        return res.status(201).json({
            success: true,
            message: "Department created successfully.",
            data: department
        });
    } catch (error) {
        console.error("Add department error:", error);

        return res.status(
            error.name === "SequelizeUniqueConstraintError" ? 409 :
            error.name === "SequelizeForeignKeyConstraintError" ? 400 : 500
        ).json({
            success: false,
            message: "Failed to create department.",
            error: error.message
        });
    }
};

export const getDepartments = async (req, res) => {
    try {
        const limit = Math.min(
            Math.max(parseInt(req.query.limit, 10) || 100, 1),
            200
        );
        const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);

        const where = {};

        if (req.query.schoolID) {
            where.schoolID = req.query.schoolID;
        }

        if (req.query.search?.trim()) {
            where[Op.or] = [
                {
                    departmentID: {
                        [Op.like]: `%${req.query.search.trim()}%`
                    }
                },
                {
                    departmentName: {
                        [Op.like]: `%${req.query.search.trim()}%`
                    }
                }
            ];
        }

        const result = await Department.findAndCountAll({
            where,
            limit,
            offset,
            order: [["departmentName", "ASC"]]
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
        console.error("Get departments error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve departments."
        });
    }
};

export const getDepartment = async (req, res) => {
    try {
        const department = await Department.findByPk(
            req.params.departmentID
        );

        if (!department) {
            return res.status(404).json({
                success: false,
                message: "Department not found."
            });
        }

        return res.json({ success: true, data: department });
    } catch (error) {
        console.error("Get department error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve department."
        });
    }
};

export const updateDepartment = async (req, res) => {
    const {
        departmentName,
        schoolID,
        departmentHeadID
    } = req.body;

    if (
        departmentName === undefined &&
        schoolID === undefined &&
        departmentHeadID === undefined
    ) {
        return res.status(400).json({
            success: false,
            message: "Provide departmentName, schoolID or departmentHeadID to update."
        });
    }

    if (
        departmentName !== undefined &&
        (typeof departmentName !== "string" || !departmentName.trim())
    ) {
        return res.status(400).json({
            success: false,
            message: "Department name must be a non-empty string."
        });
    }

    try {
        const department = await Department.findByPk(
            req.params.departmentID
        );

        if (!department) {
            return res.status(404).json({
                success: false,
                message: "Department not found."
            });
        }

        const changes = {};

        if (departmentName !== undefined) {
            changes.departmentName = departmentName.trim();
        }

        if (schoolID !== undefined) {
            changes.schoolID = schoolID.trim();
        }

        if (departmentHeadID !== undefined) {
            changes.departmentHeadID = departmentHeadID?.trim() || null;
        }

        await department.update(changes);

        return res.json({
            success: true,
            message: "Department updated successfully.",
            data: department
        });
    } catch (error) {
        console.error("Update department error:", error);
        return res.status(
            error.name === "SequelizeForeignKeyConstraintError" ? 400 : 500
        ).json({
            success: false,
            message: "Failed to update department.",
            error: error.message
        });
    }
};

export const deleteDepartment = async (req, res) => {
    try {
        const department = await Department.findByPk(
            req.params.departmentID
        );

        if (!department) {
            return res.status(404).json({
                success: false,
                message: "Department not found."
            });
        }

        const courseCount = await Course.count({
            where: { departmentID: department.departmentID }
        });

        const lecturerCount = await Lecturer.count({
            where: { departmentID: department.departmentID }
        });

        if (courseCount > 0 || lecturerCount > 0) {
            return res.status(409).json({
                success: false,
                message: "This department still has courses or lecturers. Reassign them before deleting it.",
                linkedCourses: courseCount,
                linkedLecturers: lecturerCount
            });
        }

        await department.destroy();

        return res.json({
            success: true,
            message: "Department deleted successfully."
        });
    } catch (error) {
        console.error("Delete department error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete department.",
            error: error.message
        });
    }
};
