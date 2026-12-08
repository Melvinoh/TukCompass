import { Op } from "sequelize";
import { Faculty } from "../../modules/Acdemics/Faculty.js";
import { School } from "../../modules/Acdemics/schools.js";

export const addFaculty = async (req, res) => {
    const { facultyID, facultyName, deanID } = req.body;

    if (
        typeof facultyID !== "string" ||
        !facultyID.trim() ||
        typeof facultyName !== "string" ||
        !facultyName.trim()
    ) {
        return res.status(400).json({
            success: false,
            message: "Faculty ID and faculty name are required."
        });
    }

    try {
        const faculty = await Faculty.create({
            facultyID: facultyID.trim(),
            facultyName: facultyName.trim(),
            deanID: deanID?.trim() || null
        });

        return res.status(201).json({
            success: true,
            message: "Faculty created successfully.",
            data: faculty
        });
    } catch (error) {
        console.error("Add faculty error:", error);

        return res.status(
            error.name === "SequelizeUniqueConstraintError" ? 409 : 500
        ).json({
            success: false,
            message: error.name === "SequelizeUniqueConstraintError"
                ? "A faculty with this ID already exists."
                : "Failed to create faculty.",
            error: error.message
        });
    }
};

export const getFaculties = async (req, res) => {
    try {
        const limit = Math.min(
            Math.max(parseInt(req.query.limit, 10) || 100, 1),
            200
        );
        const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);

        const where = {};

        if (req.query.search?.trim()) {
            where[Op.or] = [
                { facultyID: { [Op.like]: `%${req.query.search.trim()}%` } },
                { facultyName: { [Op.like]: `%${req.query.search.trim()}%` } }
            ];
        }

        const result = await Faculty.findAndCountAll({
            where,
            limit,
            offset,
            order: [["facultyName", "ASC"]]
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
        console.error("Get faculties error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve faculties."
        });
    }
};

export const getFaculty = async (req, res) => {
    try {
        const faculty = await Faculty.findByPk(req.params.facultyID);

        if (!faculty) {
            return res.status(404).json({
                success: false,
                message: "Faculty not found."
            });
        }

        return res.json({ success: true, data: faculty });
    } catch (error) {
        console.error("Get faculty error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve faculty."
        });
    }
};

export const updateFaculty = async (req, res) => {
    const { facultyName, deanID } = req.body;

    if (
        facultyName === undefined &&
        deanID === undefined
    ) {
        return res.status(400).json({
            success: false,
            message: "Provide facultyName or deanID to update."
        });
    }

    if (
        facultyName !== undefined &&
        (typeof facultyName !== "string" || !facultyName.trim())
    ) {
        return res.status(400).json({
            success: false,
            message: "Faculty name must be a non-empty string."
        });
    }

    if (
        deanID !== undefined &&
        deanID !== null &&
        typeof deanID !== "string"
    ) {
        return res.status(400).json({
            success: false,
            message: "deanID must be a string or null."
        });
    }

    try {
        const faculty = await Faculty.findByPk(req.params.facultyID);

        if (!faculty) {
            return res.status(404).json({
                success: false,
                message: "Faculty not found."
            });
        }

        const changes = {};

        if (facultyName !== undefined) {
            changes.facultyName = facultyName.trim();
        }

        if (deanID !== undefined) {
            changes.deanID = deanID?.trim() || null;
        }

        await faculty.update(changes);

        return res.json({
            success: true,
            message: "Faculty updated successfully.",
            data: faculty
        });
    } catch (error) {
        console.error("Update faculty error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update faculty.",
            error: error.message
        });
    }
};

export const deleteFaculty = async (req, res) => {
    try {
        const faculty = await Faculty.findByPk(req.params.facultyID);

        if (!faculty) {
            return res.status(404).json({
                success: false,
                message: "Faculty not found."
            });
        }

        const schoolCount = await School.count({
            where: { facultyID: faculty.facultyID }
        });

        if (schoolCount > 0) {
            return res.status(409).json({
                success: false,
                message: "This faculty has schools. Remove or reassign its schools before deleting it.",
                linkedSchools: schoolCount
            });
        }

        await faculty.destroy();

        return res.json({
            success: true,
            message: "Faculty deleted successfully."
        });
    } catch (error) {
        console.error("Delete faculty error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete faculty.",
            error: error.message
        });
    }
};
