import { Op } from "sequelize";
import { Faculty } from "../../modules/Acdemics/Faculty.js";
import { School } from "../../modules/Acdemics/schools.js";

const clean = (value) => String(value ?? "").trim();

const normalizePrefix = (value) => clean(value).toUpperCase();

const validPrefix = (value) => /^[A-Z]{1,3}$/.test(value);

// CREATE FACULTY
export const addFaculty = async (req, res) => {
    const facultyID = clean(req.body.facultyID).toUpperCase();
    const facultyName = clean(req.body.facultyName);
    const registrationPrefix = normalizePrefix(
        req.body.registrationPrefix
    );
    const deanID = clean(req.body.deanID).toUpperCase() || null;

    if (!facultyID || !facultyName || !registrationPrefix) {
        return res.status(400).json({
            success: false,
            message: "Faculty ID, faculty name and registration prefix are required."
        });
    }

    if (!validPrefix(registrationPrefix)) {
        return res.status(400).json({
            success: false,
            message: "Registration prefix must contain 1 to 3 letters only."
        });
    }

    try {
        const faculty = await Faculty.create({
            facultyID,
            facultyName,
            registrationPrefix,
            deanID
        });

        return res.status(201).json({
            success: true,
            message: "Faculty created successfully.",
            data: faculty
        });
    } catch (error) {
        console.error("Add faculty error:", error);

        return res.status(
            error.name === "SequelizeUniqueConstraintError" ? 409 :
            error.name === "SequelizeForeignKeyConstraintError" ? 400 : 500
        ).json({
            success: false,
            message: error.name === "SequelizeUniqueConstraintError"
                ? "A faculty with this ID already exists."
                : "Failed to create faculty.",
            error: error.message
        });
    }
};

// GET ALL FACULTIES
export const getFaculties = async (req, res) => {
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

        if (req.query.search?.trim()) {
            const search = req.query.search.trim();

            where[Op.or] = [
                { facultyID: { [Op.like]: `%${search}%` } },
                { facultyName: { [Op.like]: `%${search}%` } },
                { registrationPrefix: { [Op.like]: `%${search}%` } }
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

// GET ONE FACULTY
export const getFaculty = async (req, res) => {
    try {
        const faculty = await Faculty.findByPk(req.params.facultyID);

        if (!faculty) {
            return res.status(404).json({
                success: false,
                message: "Faculty not found."
            });
        }

        return res.json({
            success: true,
            data: faculty
        });
    } catch (error) {
        console.error("Get faculty error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve faculty."
        });
    }
};

// UPDATE FACULTY
export const updateFaculty = async (req, res) => {
    const { facultyName, deanID, registrationPrefix } = req.body;

    if (
        facultyName === undefined &&
        deanID === undefined &&
        registrationPrefix === undefined
    ) {
        return res.status(400).json({
            success: false,
            message: "Provide at least one faculty field to update."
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
            message: "Dean ID must be a string or null."
        });
    }

    let normalizedPrefix;

    if (registrationPrefix !== undefined) {
        normalizedPrefix = normalizePrefix(registrationPrefix);

        if (!validPrefix(normalizedPrefix)) {
            return res.status(400).json({
                success: false,
                message: "Registration prefix must contain 1 to 3 letters only."
            });
        }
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
            changes.deanID = clean(deanID).toUpperCase() || null;
        }

        if (normalizedPrefix !== undefined) {
            changes.registrationPrefix = normalizedPrefix;
        }

        await faculty.update(changes);

        return res.json({
            success: true,
            message: "Faculty updated successfully.",
            data: faculty
        });
    } catch (error) {
        console.error("Update faculty error:", error);

        return res.status(
            error.name === "SequelizeForeignKeyConstraintError" ? 400 : 500
        ).json({
            success: false,
            message: "Failed to update faculty.",
            error: error.message
        });
    }
};

// DELETE FACULTY SAFELY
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