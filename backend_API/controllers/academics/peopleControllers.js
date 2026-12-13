import { Op, QueryTypes } from "sequelize";
import bcrypt from "bcryptjs";

import { sequelize } from "../../config/sequelizeDB.js";
import { User } from "../../modules/Users.js";
import { Student } from "../../modules/Acdemics/students.js";
import { Lecturer } from "../../modules/Acdemics/lecturers.js";
import { Course } from "../../modules/Acdemics/course.js";
import { Class } from "../../modules/Acdemics/class.js";
import { Department } from "../../modules/Acdemics/department.js";
import { School } from "../../modules/Acdemics/schools.js";
import { Faculty } from "../../modules/Acdemics/Faculty.js";

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

const clean = (value) => String(value ?? "").trim();

const safeUser = (user) => {
  const data = user.toJSON();
  delete data.password;
  return data;
};

const validateManualID = (value, role) => {
  const id = clean(value).toUpperCase();
  const pattern =
    role === "admin"
      ? /^A[A-Z]{3}\/\d{5}$/
      : /^L[A-Z]{3}\/\d{5}$/;

  if (!pattern.test(id)) {
    fail(
      role === "admin"
        ? "Administrator ID must use the format AXXX/00001."
        : "Lecturer ID must use the format LXXX/00001."
    );
  }

  return id;
};

const getCoursePrefix = async (course, transaction) => {
  const department = await Department.findByPk(course.departmentID, {
    transaction,
  });

  if (!department) fail("The course's department was not found.");

  const school = await School.findByPk(department.schoolID, {
    transaction,
  });

  if (!school) fail("The department's school was not found.");

  const faculty = await Faculty.findByPk(school.facultyID, {
    transaction,
  });

  if (!faculty) fail("The school's faculty was not found.");

  const facultyPrefix = clean(faculty.registrationPrefix).toUpperCase();
  const schoolPrefix = clean(school.registrationPrefix).toUpperCase();
  const courseCode = clean(course.registrationCode).toUpperCase();

  if (!/^[A-Z]{1,3}$/.test(facultyPrefix)) {
    fail(`Set a valid registration prefix for ${faculty.facultyName}.`);
  }

  if (!/^[A-Z]{1,3}$/.test(schoolPrefix)) {
    fail(`Set a valid registration prefix for ${school.schoolName}.`);
  }

  if (!/^[A-Z]{1,3}$/.test(courseCode)) {
    fail(`Set a valid registration code for ${course.courseName}.`);
  }

  return `${facultyPrefix}${schoolPrefix}${courseCode}`;
};

const nextStudentID = async (course, enrolmentYear, transaction) => {
  const registrationPrefix = await getCoursePrefix(course, transaction);

  await sequelize.query(
    `INSERT IGNORE INTO course_registration_sequences
      (courseID, registrationPrefix, lastNumber, createdAt, updatedAt)
     VALUES (:courseID, :registrationPrefix, 0, NOW(), NOW())`,
    {
      replacements: {
        courseID: course.courseID,
        registrationPrefix,
      },
      transaction,
    }
  );

  const rows = await sequelize.query(
    `SELECT lastNumber
     FROM course_registration_sequences
     WHERE courseID = :courseID
     FOR UPDATE`,
    {
      replacements: { courseID: course.courseID },
      type: QueryTypes.SELECT,
      transaction,
    }
  );

  if (!rows.length) {
    fail("Could not allocate a student registration number.", 500);
  }

  const nextNumber = Number(rows[0].lastNumber) + 1;

  if (!Number.isSafeInteger(nextNumber)) {
    fail("The course registration counter has reached its limit.", 500);
  }

  await sequelize.query(
    `UPDATE course_registration_sequences
     SET registrationPrefix = :registrationPrefix,
         lastNumber = :nextNumber,
         updatedAt = NOW()
     WHERE courseID = :courseID`,
    {
      replacements: {
        courseID: course.courseID,
        registrationPrefix,
        nextNumber,
      },
      transaction,
    }
  );

  return `${registrationPrefix}/${String(nextNumber).padStart(5, "0")}/${enrolmentYear}`;
};

/**
 * POST /api/registration/admin-create
 * Only authenticated administrators may create accounts.
 */
export const createPerson = async (req, res) => {
  let transaction;

  try {
    const {
      fname,
      sname,
      email,
      password,
      role,
      userID,
      departmentID,
      courseID,
      classID,
    } = req.body;

    const firstName = clean(fname);
    const surname = clean(sname);
    const normalizedEmail = clean(email).toLowerCase();
    const normalizedRole = clean(role).toLowerCase();

    if (!["student", "lecturer", "admin"].includes(normalizedRole)) {
      fail("Select a valid account type.");
    }

    if (!firstName || !surname || !normalizedEmail || !password) {
      fail("First name, surname, email and password are required.");
    }

    if (firstName.length > 15 || surname.length > 15) {
      fail("First name and surname must not exceed 15 characters.");
    }

    if (normalizedEmail.length > 30 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      fail("Enter a valid email address of at most 30 characters.");
    }

    if (String(password).length < 8) {
      fail("Password must contain at least 8 characters.");
    }

    let normalizedUserID = null;

    if (normalizedRole === "lecturer" || normalizedRole === "admin") {
      normalizedUserID = validateManualID(userID, normalizedRole);
    }

    if (normalizedRole === "student" && (!courseID || !classID)) {
      fail("Select both a course and an existing class.");
    }

    if (normalizedRole === "lecturer" && !departmentID) {
      fail("Select a department for this lecturer.");
    }

    transaction = await sequelize.transaction();

    let selectedCourse = null;
    let selectedClass = null;
    let selectedDepartment = null;

    if (normalizedRole === "student") {
      selectedCourse = await Course.findByPk(clean(courseID), {
        transaction,
      });

      if (!selectedCourse) fail("The selected course does not exist.", 404);

      selectedClass = await Class.findByPk(clean(classID), {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!selectedClass) {
        fail(
          "The selected class does not exist. Create a class in Academic Management first.",
          404
        );
      }

      if (String(selectedClass.courseID) !== String(selectedCourse.courseID)) {
        fail("The selected class does not belong to the selected course.");
      }

      if (!selectedClass.enrolmentYear) {
        fail("The selected class has no valid enrolment year.");
      }

      // The class record, not the browser, determines the enrolment year.
      normalizedUserID = await nextStudentID(
        selectedCourse,
        Number(selectedClass.enrolmentYear),
        transaction
      );
    }

    if (normalizedRole === "lecturer") {
      selectedDepartment = await Department.findByPk(clean(departmentID), {
        transaction,
      });

      if (!selectedDepartment) {
        fail("The selected department does not exist.", 404);
      }
    }

    const hashedPassword = await bcrypt.hash(String(password), 12);

    const user = await User.create(
      {
        userID: normalizedUserID,
        fname: firstName,
        sname: surname,
        email: normalizedEmail,
        password: hashedPassword,
        role: normalizedRole,
        status: "active",
      },
      { transaction }
    );

    if (normalizedRole === "student") {
      await Student.create(
        {
          studentID: normalizedUserID,
          courseID: selectedCourse.courseID,
          classID: selectedClass.classID,
        },
        { transaction }
      );
    }

    if (normalizedRole === "lecturer") {
      await Lecturer.create(
        {
          lecturerID: normalizedUserID,
          departmentID: selectedDepartment.departmentID,
        },
        { transaction }
      );
    }

    await transaction.commit();
    transaction = null;

    return res.status(201).json({
      success: true,
      message: `${normalizedRole} account created successfully.`,
      user: safeUser(user),
      ...(normalizedRole === "student"
        ? { registrationNumber: normalizedUserID }
        : {}),
    });
  } catch (error) {
    if (transaction) await transaction.rollback();

    console.error("Create person error:", error);

    const status =
      error.status ||
      (error.name === "SequelizeUniqueConstraintError" ? 409 : 500);

    return res.status(status).json({
      success: false,
      message:
        error.name === "SequelizeUniqueConstraintError"
          ? "That user ID or email address is already registered."
          : error.message || "Unable to create this account.",
    });
  }
};

/**
 * GET /api/registration/people?role=student&search=...
 */
export const getPeople = async (req, res) => {
  try {
    const where = {};

    if (req.query.role) {
      const role = clean(req.query.role).toLowerCase();

      if (!["student", "lecturer", "admin"].includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Invalid account type.",
        });
      }

      where.role = role;
    }

    if (req.query.status) {
      where.status = clean(req.query.status).toLowerCase();
    }

    if (req.query.search?.trim()) {
      const search = `%${req.query.search.trim()}%`;

      where[Op.or] = [
        { userID: { [Op.like]: search } },
        { fname: { [Op.like]: search } },
        { sname: { [Op.like]: search } },
        { email: { [Op.like]: search } },
      ];
    }

    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 200);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const result = await User.findAndCountAll({
      where,
      attributes: [
        "userID",
        "fname",
        "sname",
        "email",
        "role",
        "status",
        "mobile",
        "profileUrl",
      ],
      limit,
      offset,
      order: [["fname", "ASC"], ["sname", "ASC"]],
    });

    return res.status(200).json({
      success: true,
      data: result.rows,
      pagination: {
        total: result.count,
        limit,
        offset,
      },
    });
  } catch (error) {
    console.error("Get people error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load people.",
    });
  }
};

/**
 * GET /api/registration/people/:userID
 */
export const getPerson = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.userID, {
      attributes: [
        "userID",
        "fname",
        "sname",
        "email",
        "role",
        "status",
        "mobile",
        "profileUrl",
      ],
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    return res.json({ success: true, data: user });
  } catch (error) {
    console.error("Get person error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load this account.",
    });
  }
};

/**
 * PUT /api/registration/people/:userID
 * Account role and generated student ID cannot be changed here.
 */
export const updatePerson = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.userID);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    const { fname, sname, email, mobile, password } = req.body;

    if (fname !== undefined) {
      if (!clean(fname) || clean(fname).length > 15) {
        fail("First name is required and must not exceed 15 characters.");
      }
      user.fname = clean(fname);
    }

    if (sname !== undefined) {
      if (!clean(sname) || clean(sname).length > 15) {
        fail("Surname is required and must not exceed 15 characters.");
      }
      user.sname = clean(sname);
    }

    if (email !== undefined) {
      const normalizedEmail = clean(email).toLowerCase();

      if (
        normalizedEmail.length > 30 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
      ) {
        fail("Enter a valid email address.");
      }

      user.email = normalizedEmail;
    }

    if (mobile !== undefined) user.mobile = clean(mobile) || null;

    if (password !== undefined && password !== "") {
      if (String(password).length < 8) {
        fail("Password must contain at least 8 characters.");
      }

      user.password = await bcrypt.hash(String(password), 12);
    }

    await user.save();

    return res.json({
      success: true,
      message: "Account updated successfully.",
      data: safeUser(user),
    });
  } catch (error) {
    console.error("Update person error:", error);

    return res.status(
      error.status ||
      (error.name === "SequelizeUniqueConstraintError" ? 409 : 500)
    ).json({
      success: false,
      message:
        error.name === "SequelizeUniqueConstraintError"
          ? "That email address is already in use."
          : error.message || "Unable to update this account.",
    });
  }
};

/**
 * PATCH /api/registration/people/:userID/status
 */
export const updatePersonStatus = async (req, res) => {
  try {
    const status = clean(req.body.status).toLowerCase();

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be active or inactive.",
      });
    }

    const user = await User.findByPk(req.params.userID);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    if (user.userID === req.user.userID && status === "inactive") {
      return res.status(400).json({
        success: false,
        message: "You cannot deactivate your own administrator account.",
      });
    }

    user.status = status;
    await user.save();

    return res.json({
      success: true,
      message: `Account ${status === "active" ? "activated" : "deactivated"} successfully.`,
      data: safeUser(user),
    });
  } catch (error) {
    console.error("Update account status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update account status.",
    });
  }
};

/**
 * DELETE /api/registration/people/:userID
 * Soft-delete: preserve the user and all academic records.
 */
export const deactivatePerson = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.userID);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    if (user.userID === req.user.userID) {
      return res.status(400).json({
        success: false,
        message: "You cannot deactivate your own account.",
      });
    }

    user.status = "inactive";
    await user.save();

    return res.json({
      success: true,
      message: "Account deactivated. Its records have been preserved.",
    });
  } catch (error) {
    console.error("Deactivate person error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to deactivate this account.",
    });
  }
};

/**
 * GET /api/registration/options/departments
 */
export const getDepartmentOptions = async (req, res) => {
  try {
    const rows = await Department.findAll({
      attributes: ["departmentID", "departmentName", "schoolID"],
      order: [["departmentName", "ASC"]],
    });

    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error("Department options error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load departments.",
    });
  }
};

/**
 * GET /api/registration/options/courses?departmentID=...
 */
export const getCourseOptions = async (req, res) => {
  try {
    const where = {};

    if (req.query.departmentID) {
      where.departmentID = clean(req.query.departmentID);
    }

    const rows = await Course.findAll({
      where,
      attributes: ["courseID", "courseName", "departmentID"],
      order: [["courseName", "ASC"]],
    });

    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error("Course options error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load courses.",
    });
  }
};

/**
 * GET /api/registration/options/classes?courseID=...
 * Classes are never created by this endpoint.
 */
export const getClassOptions = async (req, res) => {
  try {
    const courseID = clean(req.query.courseID);

    if (!courseID) {
      return res.status(400).json({
        success: false,
        message: "Select a course to load its classes.",
      });
    }

    const rows = await Class.findAll({
      where: { courseID },
      attributes: [
        "classID",
        "courseID",
        "enrolmentYear",
        "completionYear",
        "currentYear",
        "currentSem",
        "academicYear",
      ],
      order: [["enrolmentYear", "DESC"], ["classID", "ASC"]],
    });

    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error("Class options error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load classes for this course.",
    });
  }
};
