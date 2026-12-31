import { Op } from "sequelize";

import { sequelize } from "../../config/sequelizeDB.js";
import { Course } from "../../modules/Acdemics/course.js";
import { School } from "../../modules/Acdemics/schools.js";
import { Faculty } from "../../modules/Acdemics/Faculty.js";
import { Department } from "../../modules/Acdemics/department.js";
import { Class } from "../../modules/Acdemics/class.js";
import { CourseUnit } from "../../modules/Acdemics/courseUnit.js";
import { Student } from "../../modules/Acdemics/students.js";

const clean = (value) => String(value ?? "").trim();

const normalizeID = (value) => clean(value).toUpperCase();

const normalizeCode = (value) => clean(value).toUpperCase();

const validCode = (value) => /^[A-Z]{1,3}$/.test(value);

const sendError = (res, error, action) => {
    console.error(`${action} error:`, error);

    if (error.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({
            success: false,
            message: "A course with this ID already exists."
        });
    }

    if (error.name === "SequelizeForeignKeyConstraintError") {
        return res.status(409).json({
            success: false,
            message: "The selected school or department is invalid, or the course is still linked to other records."
        });
    }

    return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || `${action} failed.`
    });
};

// Validate that the selected department belongs to the selected school.
const validateCourseHierarchy = async (
    schoolID,
    departmentID,
    transaction
) => {
    const [school, department] = await Promise.all([
        School.findByPk(schoolID, { transaction }),
        Department.findByPk(departmentID, { transaction })
    ]);

    if (!school) {
        const error = new Error("The selected school does not exist.");
        error.statusCode = 400;
        throw error;
    }

    if (!department) {
        const error = new Error("The selected department does not exist.");
        error.statusCode = 400;
        throw error;
    }

    if (String(department.schoolID) !== String(school.schoolID)) {
        const error = new Error(
            "The selected department does not belong to the selected school."
        );
        error.statusCode = 400;
        throw error;
    }

    return { school, department };
};

// CREATE ONE COURSE
export const addCourse = async (req, res) => {
    const courseID = normalizeID(req.body.courseID);
    const courseName = clean(req.body.courseName);
    const schoolID = normalizeID(req.body.schoolID);
    const departmentID = normalizeID(req.body.departmentID);
    const registrationCode = normalizeCode(req.body.registrationCode);

    if (
        !courseID ||
        !courseName ||
        !schoolID ||
        !departmentID ||
        !registrationCode
    ) {
        return res.status(400).json({
            success: false,
            message: "Course ID, course name, school, department and registration code are required."
        });
    }

    if (!validCode(registrationCode)) {
        return res.status(400).json({
            success: false,
            message: "Course registration code must contain 1 to 3 letters only."
        });
    }

    try {
        const course = await sequelize.transaction(async (transaction) => {
            await validateCourseHierarchy(
                schoolID,
                departmentID,
                transaction
            );

            return Course.create({
                courseID,
                courseName,
                schoolID,
                departmentID,
                registrationCode
            }, { transaction });
        });

        return res.status(201).json({
            success: true,
            message: "Course created successfully.",
            data: course
        });
    } catch (error) {
        return sendError(res, error, "Create course");
    }
};

// CREATE MULTIPLE COURSES
export const bulkCreateCourses = async (req, res) => {
    const { items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
            success: false,
            message: "Provide at least one course."
        });
    }

    if (items.length > 100) {
        return res.status(400).json({
            success: false,
            message: "A bulk request cannot contain more than 100 courses."
        });
    }

    const rows = [];

    for (let index = 0; index < items.length; index++) {
        const item = items[index];

        if (!item || typeof item !== "object" || Array.isArray(item)) {
            return res.status(400).json({
                success: false,
                message: `Record ${index + 1} is invalid.`
            });
        }

        const courseID = normalizeID(item.courseID);
        const courseName = clean(item.courseName);
        const schoolID = normalizeID(item.schoolID);
        const departmentID = normalizeID(item.departmentID);
        const registrationCode = normalizeCode(item.registrationCode);

        if (
            !courseID ||
            !courseName ||
            !schoolID ||
            !departmentID ||
            !registrationCode
        ) {
            return res.status(400).json({
                success: false,
                message: `Record ${index + 1}: course ID, name, school, department and registration code are required.`
            });
        }

        if (!validCode(registrationCode)) {
            return res.status(400).json({
                success: false,
                message: `Record ${index + 1}: registration code must contain 1 to 3 letters only.`
            });
        }

        rows.push({
            courseID,
            courseName,
            schoolID,
            departmentID,
            registrationCode
        });
    }

    try {
        const created = await sequelize.transaction(async (transaction) => {
            const pairs = [
                ...new Map(
                    rows.map((row) => [
                        `${row.schoolID}::${row.departmentID}`,
                        {
                            schoolID: row.schoolID,
                            departmentID: row.departmentID
                        }
                    ])
                ).values()
            ];

            for (const pair of pairs) {
                await validateCourseHierarchy(
                    pair.schoolID,
                    pair.departmentID,
                    transaction
                );
            }

            return Course.bulkCreate(rows, {
                transaction,
                validate: true
            });
        });

        return res.status(201).json({
            success: true,
            message: `${created.length} courses created successfully.`,
            data: created
        });
    } catch (error) {
        return sendError(res, error, "Bulk course creation");
    }
};

// GET COURSES WITH SEARCH, FILTERING AND PAGINATION
export const getCourses = async (req, res) => {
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

        const schoolID = normalizeID(req.query.schoolID);
        const departmentID = normalizeID(req.query.departmentID);
        const facultyID = normalizeID(req.query.facultyID);

        if (schoolID) {
            where.schoolID = schoolID;
        }

        if (departmentID) {
            where.departmentID = departmentID;
        }

        if (facultyID) {
            const schools = await School.findAll({
                where: { facultyID },
                attributes: ["schoolID"]
            });

            const schoolIDs = schools.map((school) => school.schoolID);

            where.schoolID = {
                [Op.in]: schoolIDs
            };
        }

        const search = clean(req.query.search);

        if (search) {
            where[Op.or] = [
                { courseID: { [Op.like]: `%${search}%` } },
                { courseName: { [Op.like]: `%${search}%` } },
                { registrationCode: { [Op.like]: `%${search}%` } }
            ];
        }

        const result = await Course.findAndCountAll({
            where,
            limit,
            offset,
            order: [["courseName", "ASC"]]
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
        console.error("Get courses error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve courses."
        });
    }
};

// GET ONE COURSE
export const getCourse = async (req, res) => {
    try {
        const course = await Course.findByPk(req.params.courseID);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found."
            });
        }

        return res.status(200).json({
            success: true,
            data: course
        });
    } catch (error) {
        console.error("Get course error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve course."
        });
    }
};

// UPDATE COURSE
export const updateCourse = async (req, res) => {
    const { courseName, registrationCode } = req.body;

    const hasSchool = req.body.schoolID !== undefined;
    const hasDepartment = req.body.departmentID !== undefined;

    if (
        courseName === undefined &&
        registrationCode === undefined &&
        !hasSchool &&
        !hasDepartment
    ) {
        return res.status(400).json({
            success: false,
            message: "Provide at least one course field to update."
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

    const normalizedCode = registrationCode !== undefined
        ? normalizeCode(registrationCode)
        : undefined;

    if (
        normalizedCode !== undefined &&
        !validCode(normalizedCode)
    ) {
        return res.status(400).json({
            success: false,
            message: "Course registration code must contain 1 to 3 letters only."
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

        if (normalizedCode !== undefined) {
            changes.registrationCode = normalizedCode;
        }

        const nextSchoolID = hasSchool
            ? normalizeID(req.body.schoolID)
            : course.schoolID;

        const nextDepartmentID = hasDepartment
            ? normalizeID(req.body.departmentID)
            : course.departmentID;

        if (
            (hasSchool && !nextSchoolID) ||
            (hasDepartment && !nextDepartmentID)
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid school and department must be selected."
            });
        }

        if (hasSchool || hasDepartment) {
            await validateCourseHierarchy(
                nextSchoolID,
                nextDepartmentID
            );

            changes.schoolID = nextSchoolID;
            changes.departmentID = nextDepartmentID;
        }

        await course.update(changes);

        return res.status(200).json({
            success: true,
            message: "Course updated successfully.",
            data: course
        });
    } catch (error) {
        return sendError(res, error, "Update course");
    }
};

// DELETE COURSE SAFELY
export const deleteCourse = async (req, res) => {
    try {
        const course = await Course.findByPk(req.params.courseID);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found."
            });
        }

        const [classCount, courseUnitCount, studentCount] =
            await Promise.all([
                Class.count({
                    where: { courseID: course.courseID }
                }),
                CourseUnit.count({
                    where: { courseID: course.courseID }
                }),
                Student.count({
                    where: { courseID: course.courseID }
                })
            ]);

        if (
            classCount > 0 ||
            courseUnitCount > 0 ||
            studentCount > 0
        ) {
            return res.status(409).json({
                success: false,
                message: "This course has linked classes, students or assigned units. Reassign or remove those records before deleting it.",
                linkedClasses: classCount,
                linkedStudents: studentCount,
                linkedCourseUnits: courseUnitCount
            });
        }

        await course.destroy();

        return res.status(200).json({
            success: true,
            message: "Course deleted successfully."
        });
    } catch (error) {
        return sendError(res, error, "Delete course");
    }
};
