
import { Op } from "sequelize";
import { School } from "../../modules/Acdemics/schools.js";
import { Department } from "../../modules/Acdemics/department.js";

export const addSchool = async (req, res) => {
    const { schoolID, schoolName, facultyID, schoolHeadID } = req.body;

    if (
        typeof schoolID !== "string" || !schoolID.trim() ||
        typeof schoolName !== "string" || !schoolName.trim() ||
        typeof facultyID !== "string" || !facultyID.trim()
    ) {
        return res.status(400).json({
            success: false,
            message: "School ID, school name and faculty ID are required."
        });
    }

    try {
        const school = await School.create({
            schoolID: schoolID.trim(),
            schoolName: schoolName.trim(),
            facultyID: facultyID.trim(),
            schoolHeadID: schoolHeadID?.trim() || null
        });

        return res.status(201).json({
            success: true,
            message: "School created successfully.",
            data: school
        });
    } catch (error) {
        console.error("Add school error:", error);

        return res.status(
            error.name === "SequelizeUniqueConstraintError" ? 409 :
            error.name === "SequelizeForeignKeyConstraintError" ? 400 : 500
        ).json({
            success: false,
            message: "Failed to create school.",
            error: error.message
        });
    }
};

export const getSchools = async (req, res) => {
    try {
        const limit = Math.min(
            Math.max(parseInt(req.query.limit, 10) || 100, 1),
            200
        );
        const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);

        const where = {};

        if (req.query.facultyID) {
            where.facultyID = req.query.facultyID;
        }

        if (req.query.search?.trim()) {
            where[Op.or] = [
                { schoolID: { [Op.like]: `%${req.query.search.trim()}%` } },
                { schoolName: { [Op.like]: `%${req.query.search.trim()}%` } }
            ];
        }

        const result = await School.findAndCountAll({
            where,
            limit,
            offset,
            order: [["schoolName", "ASC"]]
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
        console.error("Get schools error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve schools."
        });
    }
};

export const getSchool = async (req, res) => {
    try {
        const school = await School.findByPk(req.params.schoolID);

        if (!school) {
            return res.status(404).json({
                success: false,
                message: "School not found."
            });
        }

        return res.json({ success: true, data: school });
    } catch (error) {
        console.error("Get school error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve school."
        });
    }
};

export const updateSchool = async (req, res) => {
    const { schoolName, facultyID, schoolHeadID } = req.body;

    if (
        schoolName === undefined &&
        facultyID === undefined &&
        schoolHeadID === undefined
    ) {
        return res.status(400).json({
            success: false,
            message: "Provide schoolName, facultyID or schoolHeadID to update."
        });
    }

    if (
        schoolName !== undefined &&
        (typeof schoolName !== "string" || !schoolName.trim())
    ) {
        return res.status(400).json({
            success: false,
            message: "School name must be a non-empty string."
        });
    }

    try {
        const school = await School.findByPk(req.params.schoolID);

        if (!school) {
            return res.status(404).json({
                success: false,
                message: "School not found."
            });
        }

        const changes = {};

        if (schoolName !== undefined) changes.schoolName = schoolName.trim();
        if (facultyID !== undefined) changes.facultyID = facultyID.trim();
        if (schoolHeadID !== undefined) {
            changes.schoolHeadID = schoolHeadID?.trim() || null;
        }

        await school.update(changes);

        return res.json({
            success: true,
            message: "School updated successfully.",
            data: school
        });
    } catch (error) {
        console.error("Update school error:", error);
        return res.status(
            error.name === "SequelizeForeignKeyConstraintError" ? 400 : 500
        ).json({
            success: false,
            message: "Failed to update school.",
            error: error.message
        });
    }
};

export const deleteSchool = async (req, res) => {
    try {
        const school = await School.findByPk(req.params.schoolID);

        if (!school) {
            return res.status(404).json({
                success: false,
                message: "School not found."
            });
        }

        const departmentCount = await Department.count({
            where: { schoolID: school.schoolID }
        });

        if (departmentCount > 0) {
            return res.status(409).json({
                success: false,
                message: "This school has departments. Remove or reassign them before deleting the school.",
                linkedDepartments: departmentCount
            });
        }

        await school.destroy();

        return res.json({
            success: true,
            message: "School deleted successfully."
        });
    } catch (error) {
        console.error("Delete school error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete school.",
            error: error.message
        });
    }
};
