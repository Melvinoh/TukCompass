import { Op } from "sequelize";
import { sequelize } from "../../config/sequelizeDB.js";

import { Unit } from "../../modules/Acdemics/units.js";
import { CourseUnit } from "../../modules/Acdemics/courseUnit.js";
import { UnitOffering } from "../../modules/Acdemics/unitOffering.js";
import { UnitContent } from "../../modules/Acdemics/unitContent.js";

const clean = (value) => String(value ?? "").trim();

const normalizeID = (value) => clean(value).toUpperCase();

const validateUnit = (unit, index = null) => {
    const prefix = index === null ? "" : `Record ${index + 1}: `;

    const unitID = normalizeID(unit?.unitID);
    const unitName = clean(unit?.unitName);
    const unitDescription = clean(unit?.unitDescription);

    if (!unitID || !unitName) {
        return {
            error: `${prefix}Unit ID and unit name are required.`
        };
    }

    if (unitID.length > 30) {
        return {
            error: `${prefix}Unit ID cannot exceed 30 characters.`
        };
    }

    if (unitName.length > 50) {
        return {
            error: `${prefix}Unit name cannot exceed 50 characters.`
        };
    }

    if (unitDescription.length > 255) {
        return {
            error: `${prefix}Unit description cannot exceed 255 characters.`
        };
    }

    return {
        data: {
            unitID,
            unitName,
            unitDescription: unitDescription || null
        }
    };
};

const sendError = (res, error, action) => {
    console.error(`${action} error:`, error);

    if (error.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({
            success: false,
            message: "A unit with this ID already exists."
        });
    }

    if (error.name === "SequelizeForeignKeyConstraintError") {
        return res.status(409).json({
            success: false,
            message: "This unit is linked to other academic records."
        });
    }

    return res.status(error.statusCode || 500).json({
        success: false,
        message: error.statusCode
            ? error.message
            : `${action} failed.`,
        error: error.statusCode ? undefined : error.message
    });
};

// CREATE ONE UNIT
export const addUnit = async (req, res) => {
    const validation = validateUnit(req.body);

    if (validation.error) {
        return res.status(400).json({
            success: false,
            message: validation.error
        });
    }

    try {
        const unit = await Unit.create(validation.data);

        return res.status(201).json({
            success: true,
            message: "Unit created successfully.",
            data: unit
        });
    } catch (error) {
        return sendError(res, error, "Create unit");
    }
};

// BULK CREATE UNITS
export const bulkCreateUnits = async (req, res) => {
    const { items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
            success: false,
            message: "Provide at least one unit."
        });
    }

    if (items.length > 100) {
        return res.status(400).json({
            success: false,
            message: "A bulk request cannot contain more than 100 units."
        });
    }

    const rows = [];
    const submittedIDs = new Set();

    for (let index = 0; index < items.length; index++) {
        const validation = validateUnit(items[index], index);

        if (validation.error) {
            return res.status(400).json({
                success: false,
                message: validation.error
            });
        }

        const row = validation.data;

        if (submittedIDs.has(row.unitID)) {
            return res.status(400).json({
                success: false,
                message: `Record ${index + 1}: duplicate unit ID ${row.unitID} in this request.`
            });
        }

        submittedIDs.add(row.unitID);
        rows.push(row);
    }

    try {
        const created = await sequelize.transaction(async (transaction) => {
            return Unit.bulkCreate(rows, {
                transaction,
                validate: true
            });
        });

        return res.status(201).json({
            success: true,
            message: `${created.length} units created successfully.`,
            data: created
        });
    } catch (error) {
        return sendError(res, error, "Bulk unit creation");
    }
};

// GET UNITS WITH SEARCH AND PAGINATION
export const getUnits = async (req, res) => {
    try {
        const requestedLimit = Number.parseInt(req.query.limit, 10);
        const requestedOffset = Number.parseInt(req.query.offset, 10);

        const limit = Math.min(
            Math.max(Number.isNaN(requestedLimit) ? 10 : requestedLimit, 1),
            200
        );

        const offset = Math.max(
            Number.isNaN(requestedOffset) ? 0 : requestedOffset,
            0
        );

        const where = {};
        const search = clean(req.query.search);

        if (search) {
            where[Op.or] = [
                { unitID: { [Op.like]: `%${search}%` } },
                { unitName: { [Op.like]: `%${search}%` } },
                { unitDescription: { [Op.like]: `%${search}%` } }
            ];
        }

        const result = await Unit.findAndCountAll({
            where,
            limit,
            offset,
            order: [["unitName", "ASC"]]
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
        console.error("Get units error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve units."
        });
    }
};

// GET ONE UNIT
export const getUnit = async (req, res) => {
    try {
        const unit = await Unit.findByPk(
            normalizeID(req.params.unitID)
        );

        if (!unit) {
            return res.status(404).json({
                success: false,
                message: "Unit not found."
            });
        }

        return res.status(200).json({
            success: true,
            data: unit
        });
    } catch (error) {
        console.error("Get unit error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve unit."
        });
    }
};

// UPDATE UNIT
export const updateUnit = async (req, res) => {
    const { unitName, unitDescription } = req.body;

    if (
        unitName === undefined &&
        unitDescription === undefined
    ) {
        return res.status(400).json({
            success: false,
            message: "Provide at least one unit field to update."
        });
    }

    if (
        unitName !== undefined &&
        (
            typeof unitName !== "string" ||
            !clean(unitName)
        )
    ) {
        return res.status(400).json({
            success: false,
            message: "Unit name must be a non-empty string."
        });
    }

    if (
        unitDescription !== undefined &&
        unitDescription !== null &&
        typeof unitDescription !== "string"
    ) {
        return res.status(400).json({
            success: false,
            message: "Unit description must be text."
        });
    }

    const changes = {};

    if (unitName !== undefined) {
        changes.unitName = clean(unitName);

        if (changes.unitName.length > 50) {
            return res.status(400).json({
                success: false,
                message: "Unit name cannot exceed 50 characters."
            });
        }
    }

    if (unitDescription !== undefined) {
        changes.unitDescription = clean(unitDescription) || null;

        if (
            changes.unitDescription &&
            changes.unitDescription.length > 255
        ) {
            return res.status(400).json({
                success: false,
                message: "Unit description cannot exceed 255 characters."
            });
        }
    }

    try {
        const unit = await Unit.findByPk(
            normalizeID(req.params.unitID)
        );

        if (!unit) {
            return res.status(404).json({
                success: false,
                message: "Unit not found."
            });
        }

        await unit.update(changes);

        return res.status(200).json({
            success: true,
            message: "Unit updated successfully.",
            data: unit
        });
    } catch (error) {
        return sendError(res, error, "Update unit");
    }
};

// DELETE UNIT
export const deleteUnit = async (req, res) => {
    try {
        const unitID = normalizeID(req.params.unitID);

        const unit = await Unit.findByPk(unitID);

        if (!unit) {
            return res.status(404).json({
                success: false,
                message: "Unit not found."
            });
        }

        const [
            courseLinks,
            offerings,
            contentRecords
        ] = await Promise.all([
            CourseUnit.count({ where: { unitID } }),
            UnitOffering.count({ where: { unitID } }),
            UnitContent.count({ where: { unitID } })
        ]);

        if (courseLinks > 0 || offerings > 0 || contentRecords > 0) {
            return res.status(409).json({
                success: false,
                message: "This unit cannot be deleted because it is already linked to a course curriculum, unit offering or learning content.",
                linkedRecords: {
                    courseCurriculums: courseLinks,
                    unitOfferings: offerings,
                    learningContent: contentRecords
                }
            });
        }

        await unit.destroy();

        return res.status(200).json({
            success: true,
            message: "Unit deleted successfully."
        });
    } catch (error) {
        return sendError(res, error, "Delete unit");
    }
};