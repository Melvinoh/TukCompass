
import { sequelize } from "../../config/sequelizeDB.js";
import { Faculty } from "../../modules/Acdemics/Faculty.js";
import { School } from "../../modules/Acdemics/schools.js";
import { Department } from "../../modules/Acdemics/department.js";

const clean = (value) => String(value ?? "").trim();

const validateRows = (items, requiredFields) => {
  if (!Array.isArray(items) || items.length === 0) {
    return "Provide at least one record.";
  }

  if (items.length > 100) {
    return "A bulk request cannot contain more than 100 records.";
  }

  for (let index = 0; index < items.length; index++) {
    const item = items[index];

    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return `Record ${index + 1} is invalid.`;
    }

    for (const field of requiredFields) {
      if (!clean(item[field])) {
        return `Record ${index + 1}: ${field} is required.`;
      }
    }
  }

  return null;
};

const sendBulkError = (res, error, entity) => {
  console.error(`Bulk ${entity} creation error:`, error);

  const conflict =
    error.name === "SequelizeUniqueConstraintError" ||
    error.name === "SequelizeForeignKeyConstraintError";

  return res.status(conflict ? 409 : 500).json({
    success: false,
    message: conflict
      ? `Bulk ${entity} creation failed because an ID already exists or a related record is invalid. No records were saved.`
      : `Failed to create ${entity}. No records were saved.`,
    error: error.message,
  });
};

export const bulkCreateFaculties = async (req, res) => {
  const { items } = req.body;

  const validationError = validateRows(items, [
    "facultyID",
    "facultyName",
  ]);

  if (validationError) {
    return res.status(400).json({
      success: false,
      message: validationError,
    });
  }

  try {
    const created = await sequelize.transaction(async (transaction) => {
      const rows = items.map((item) => ({
        facultyID: clean(item.facultyID).toUpperCase(),
        facultyName: clean(item.facultyName),
        deanID: clean(item.deanID).toUpperCase() || null,
      }));

      return Faculty.bulkCreate(rows, {
        transaction,
        validate: true,
      });
    });

    return res.status(201).json({
      success: true,
      message: `${created.length} faculties created successfully.`,
      data: created,
    });
  } catch (error) {
    return sendBulkError(res, error, "faculties");
  }
};

export const bulkCreateSchools = async (req, res) => {
  const { items } = req.body;

  const validationError = validateRows(items, [
    "schoolID",
    "schoolName",
    "facultyID",
  ]);

  if (validationError) {
    return res.status(400).json({
      success: false,
      message: validationError,
    });
  }

  try {
    const created = await sequelize.transaction(async (transaction) => {
      const rows = items.map((item) => ({
        schoolID: clean(item.schoolID).toUpperCase(),
        schoolName: clean(item.schoolName),
        facultyID: clean(item.facultyID).toUpperCase(),
        schoolHeadID: clean(item.schoolHeadID).toUpperCase() || null,
      }));

      return School.bulkCreate(rows, {
        transaction,
        validate: true,
      });
    });

    return res.status(201).json({
      success: true,
      message: `${created.length} schools created successfully.`,
      data: created,
    });
  } catch (error) {
    return sendBulkError(res, error, "schools");
  }
};

export const bulkCreateDepartments = async (req, res) => {
  const { items } = req.body;

  const validationError = validateRows(items, [
    "departmentID",
    "departmentName",
    "schoolID",
  ]);

  if (validationError) {
    return res.status(400).json({
      success: false,
      message: validationError,
    });
  }

  try {
    const created = await sequelize.transaction(async (transaction) => {
      const rows = items.map((item) => ({
        departmentID: clean(item.departmentID).toUpperCase(),
        departmentName: clean(item.departmentName),
        schoolID: clean(item.schoolID).toUpperCase(),
        departmentHeadID: clean(item.departmentHeadID).toUpperCase() || null,
      }));

      return Department.bulkCreate(rows, {
        transaction,
        validate: true,
      });
    });

    return res.status(201).json({
      success: true,
      message: `${created.length} departments created successfully.`,
      data: created,
    });
  } catch (error) {
    return sendBulkError(res, error, "departments");
  }
};
