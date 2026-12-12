import { Op } from "sequelize";
import { School } from "../../modules/Acdemics/schools.js";
import { Department } from "../../modules/Acdemics/department.js";

const clean = (value) => String(value ?? "").trim();

const normalizeID = (value) => clean(value).toUpperCase();

const normalizePrefix = (value) => clean(value).toUpperCase();

const validPrefix = (value) => /^[A-Z]{1,3}$/.test(value);

// CREATE SCHOOL
export const addSchool = async (req, res) => {
    const schoolID = normalizeID(req.body.schoolID);
    const schoolName = clean(req.body.schoolName);
    const facultyID = normalizeID(req.body.facultyID);
    const registrationPrefix = normalizePrefix(
        req.body.registrationPrefix
    );
    const schoolHeadID = normalizeID(req.body.schoolHeadID) || null;

    if (
        !schoolID ||
        !schoolName ||
        !facultyID ||
        !registrationPrefix
    ) {
        return res.status(400).json({
            success: false,
            message: "School ID, school name, faculty ID and registration prefix are required."
        });
    }

    if (!validPrefix(registrationPrefix)) {
        return res.status(400).json({
            success: false,
            message: "Registration prefix must contain 1 to 3 letters only."
        });
    }

    try {
        const school = await School.create({
            schoolID,
            schoolName,
            facultyID,
            registrationPrefix,
            schoolHeadID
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

// GET ALL SCHOOLS
export const getSchools = async (req, res) => {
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

        if (req.query.facultyID) {
            where.facultyID = normalizeID(req.query.facultyID);
        }

        if (req.query.search?.trim()) {
            const search = req.query.search.trim();

            where[Op.or] = [
                { schoolID: { [Op.like]: `%${search}%` } },
                { schoolName: { [Op.like]: `%${search}%` } },
                { registrationPrefix: { [Op.like]: `%${search}%` } }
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

// GET ONE SCHOOL
export const getSchool = async (req, res) => {
    try {
        const school = await School.findByPk(req.params.schoolID);

        if (!school) {
            return res.status(404).json({
                success: false,
                message: "School not found."
            });
        }

        return res.json({
            success: true,
            data: school
        });
    } catch (error) {
        console.error("Get school error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve school."
        });
    }
};

// UPDATE SCHOOL
export const updateSchool = async (req, res) => {
    const {
        schoolName,
        facultyID,
        schoolHeadID,
        registrationPrefix
    } = req.body;

    if (
        schoolName === undefined &&
        facultyID === undefined &&
        schoolHeadID === undefined &&
        registrationPrefix === undefined
    ) {
        return res.status(400).json({
            success: false,
            message: "Provide at least one school field to update."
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

    if (
        facultyID !== undefined &&
        (typeof facultyID !== "string" || !facultyID.trim())
    ) {
        return res.status(400).json({
            success: false,
            message: "A valid faculty ID is required."
        });
    }

    if (
        schoolHeadID !== undefined &&
        schoolHeadID !== null &&
        typeof schoolHeadID !== "string"
    ) {
        return res.status(400).json({
            success: false,
            message: "School head ID must be a string or null."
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
        const school = await School.findByPk(req.params.schoolID);

        if (!school) {
            return res.status(404).json({
                success: false,
                message: "School not found."
            });
        }

        const changes = {};

        if (schoolName !== undefined) {
            changes.schoolName = schoolName.trim();
        }

        if (facultyID !== undefined) {
            changes.facultyID = normalizeID(facultyID);
        }

        if (schoolHeadID !== undefined) {
            changes.schoolHeadID = normalizeID(schoolHeadID) || null;
        }

        if (normalizedPrefix !== undefined) {
            changes.registrationPrefix = normalizedPrefix;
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

// DELETE SCHOOL SAFELY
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