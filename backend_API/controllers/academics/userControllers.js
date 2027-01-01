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

// ======================================================
// COMMON HELPERS
// ======================================================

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

// ======================================================
// STUDENT REGISTRATION NUMBER GENERATION
// ======================================================

// Course now has a direct schoolID relationship.
// We no longer need to find the school through Department.

const getCoursePrefix = async (course, transaction) => {
  const school = await School.findByPk(course.schoolID, {
    transaction,
  });

  if (!school) {
    fail("The course's school was not found.");
  }

  const faculty = await Faculty.findByPk(school.facultyID, {
    transaction,
  });

  if (!faculty) {
    fail("The school's faculty was not found.");
  }

  const facultyPrefix = clean(
    faculty.registrationPrefix
  ).toUpperCase();

  const schoolPrefix = clean(
    school.registrationPrefix
  ).toUpperCase();

  const courseCode = clean(
    course.registrationCode
  ).toUpperCase();

  if (!/^[A-Z]{1,3}$/.test(facultyPrefix)) {
    fail(
      `Set a valid registration prefix for ${faculty.facultyName}.`
    );
  }

  if (!/^[A-Z]{1,3}$/.test(schoolPrefix)) {
    fail(
      `Set a valid registration prefix for ${school.schoolName}.`
    );
  }

  if (!/^[A-Z]{1,3}$/.test(courseCode)) {
    fail(
      `Set a valid registration code for ${course.courseName}.`
    );
  }

  return `${facultyPrefix}${schoolPrefix}${courseCode}`;
};

// Generate the next student registration number.

const nextStudentID = async (
  course,
  enrolmentYear,
  transaction
) => {
  const registrationPrefix = await getCoursePrefix(
    course,
    transaction
  );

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
      replacements: {
        courseID: course.courseID,
      },
      type: QueryTypes.SELECT,
      transaction,
    }
  );

  if (!rows.length) {
    fail(
      "Could not allocate a student registration number.",
      500
    );
  }

  const nextNumber = Number(rows[0].lastNumber) + 1;

  if (!Number.isSafeInteger(nextNumber)) {
    fail(
      "The course registration counter has reached its limit.",
      500
    );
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

// ======================================================
// SINGLE USER REGISTRATION
// ======================================================

export const createUser = async (req, res) => {
  let transaction;

  try {
    const {
      fname,
      sname,
      email,
      password,
      role,
      userID,
      schoolID,
      courseID,
      classID,
    } = req.body;

    const firstName = clean(fname);
    const surname = clean(sname);
    const normalizedEmail = clean(email).toLowerCase();
    const normalizedRole = clean(role).toLowerCase();

    // Validate role.

    if (
      !["student", "lecturer", "admin"].includes(
        normalizedRole
      )
    ) {
      fail("Select a valid account type.");
    }

    // Validate personal details.

    if (
      !firstName ||
      !surname ||
      !normalizedEmail ||
      !password
    ) {
      fail(
        "First name, surname, email and password are required."
      );
    }

    if (
      firstName.length > 15 ||
      surname.length > 15
    ) {
      fail(
        "First name and surname must not exceed 15 characters."
      );
    }

    if (
      normalizedEmail.length > 30 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      fail(
        "Enter a valid email address of at most 30 characters."
      );
    }

    if (String(password).length < 8) {
      fail("Password must contain at least 8 characters.");
    }

    // Validate manual IDs for lecturers and administrators.

    let normalizedUserID = null;

    if (
      normalizedRole === "lecturer" ||
      normalizedRole === "admin"
    ) {
      normalizedUserID = validateManualID(
        userID,
        normalizedRole
      );
    }

    // Students must provide school, course and class.

    if (
      normalizedRole === "student" &&
      (!clean(schoolID) ||
        !clean(courseID) ||
        !clean(classID))
    ) {
      fail(
        "Select a school, course and existing class."
      );
    }

    if (
      normalizedRole === "lecturer" &&
      !clean(schoolID)
    ) {
      fail(
        "Select the lecturer's primary school."
      );
    }

    transaction = await sequelize.transaction();

    let selectedCourse = null;
    let selectedClass = null;
    let selectedSchool = null;

    // ------------------------------------------
    // STUDENT VALIDATION
    // ------------------------------------------

    if (normalizedRole === "student") {
      selectedSchool = await School.findByPk(
        clean(schoolID),
        { transaction }
      );

      if (!selectedSchool) {
        fail("The selected school does not exist.", 404);
      }

      selectedCourse = await Course.findByPk(
        clean(courseID),
        { transaction }
      );

      if (!selectedCourse) {
        fail("The selected course does not exist.", 404);
      }

      // Ensure the course belongs to the selected school.

      if (
        String(selectedCourse.schoolID) !==
        String(selectedSchool.schoolID)
      ) {
        fail(
          "The selected course does not belong to the selected school."
        );
      }

      selectedClass = await Class.findByPk(
        clean(classID),
        {
          transaction,
          lock: transaction.LOCK.UPDATE,
        }
      );

      if (!selectedClass) {
        fail(
          "The selected class does not exist. Create a class in Academic Management first.",
          404
        );
      }

      if (
        String(selectedClass.courseID) !==
        String(selectedCourse.courseID)
      ) {
        fail(
          "The selected class does not belong to the selected course."
        );
      }

      if (!selectedClass.enrolmentYear) {
        fail(
          "The selected class has no valid enrolment year."
        );
      }

      // Generate registration number.

      normalizedUserID = await nextStudentID(
        selectedCourse,
        Number(selectedClass.enrolmentYear),
        transaction
      );
    }

    // ------------------------------------------
    // LECTURER VALIDATION
    // ------------------------------------------

    if (normalizedRole === "lecturer") {
      selectedSchool = await School.findByPk(
        clean(schoolID),
        { transaction }
      );

      if (!selectedSchool) {
        fail("The selected school does not exist.", 404);
      }
    }

    // ------------------------------------------
    // CREATE USER
    // ------------------------------------------

    const hashedPassword = await bcrypt.hash(
      String(password),
      12
    );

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

    // Create student profile.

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

    // Create lecturer profile.

    if (normalizedRole === "lecturer") {
      await Lecturer.create(
        {
          lecturerID: normalizedUserID,
          schoolID: selectedSchool.schoolID,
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
        ? {
            registrationNumber: normalizedUserID,
          }
        : {}),
    });
  } catch (error) {
    if (transaction) {
      await transaction.rollback();
    }

    console.error("Create person error:", error);

    const status =
      error.status ||
      (error.name === "SequelizeUniqueConstraintError"
        ? 409
        : 500);

    return res.status(status).json({
      success: false,

      message:
        error.name === "SequelizeUniqueConstraintError"
          ? "That user ID or email address is already registered."
          : error.message ||
            "Unable to create this account.",
    });
  }
};

// ======================================================
// BULK USER REGISTRATION
// ======================================================

export const createBulkUsers = async (req, res) => {
  let transaction;

  try {
    const {
      role,
      password,
      schoolID,
      courseID,
      classID,
      items,
    } = req.body;

    const normalizedRole = clean(role).toLowerCase();
    const initialPassword = String(password ?? "");

    if (
      !["student", "lecturer", "admin"].includes(
        normalizedRole
      )
    ) {
      fail("Select a valid account type.");
    }

    if (initialPassword.length < 8) {
      fail(
        "The shared initial password must contain at least 8 characters."
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      fail("Add at least one person to the batch.");
    }

    if (items.length > 100) {
      fail(
        "A maximum of 100 accounts can be registered in one batch."
      );
    }

    // Validate every person before creating accounts.

    const people = items.map((item, index) => {
      if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item)
      ) {
        fail(`Record ${index + 1}: Invalid account details.`);
      }

      const fname = clean(item.fname);
      const sname = clean(item.sname);
      const email = clean(item.email).toLowerCase();
      const mobile = clean(item.mobile);

      if (!fname || !sname) {
        fail(
          `Record ${index + 1}: First name and surname are required.`
        );
      }

      if (fname.length > 15 || sname.length > 15) {
        fail(
          `Record ${index + 1}: Names must not exceed 15 characters.`
        );
      }

      if (
        !email ||
        email.length > 30 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ) {
        fail(
          `Record ${index + 1}: Enter a valid email address of at most 30 characters.`
        );
      }

      if (mobile.length > 15) {
        fail(
          `Record ${index + 1}: Mobile number must not exceed 15 characters.`
        );
      }

      let userID = null;

      if (
        normalizedRole === "lecturer" ||
        normalizedRole === "admin"
      ) {
        userID = validateManualID(
          item.userID,
          normalizedRole
        );
      }

      return {
        fname,
        sname,
        email,
        mobile: mobile || null,
        userID,
      };
    });

    // Check duplicate emails.

    const emails = people.map(
      (person) => person.email
    );

    if (new Set(emails).size !== emails.length) {
      fail(
        "The batch contains duplicate email addresses."
      );
    }

    // Check duplicate manual IDs.

    const manualIDs = people
      .map((person) => person.userID)
      .filter(Boolean);

    if (
      new Set(manualIDs).size !== manualIDs.length
    ) {
      fail(
        "The batch contains duplicate lecturer or administrator IDs."
      );
    }

    // Validate role-specific information.

    if (
      normalizedRole === "student" &&
      (!clean(schoolID) ||
        !clean(courseID) ||
        !clean(classID))
    ) {
      fail(
        "Select a school, course and existing class before registering students."
      );
    }

    if (
      normalizedRole === "lecturer" &&
      !clean(schoolID)
    ) {
      fail(
        "Select the lecturers' primary school before registering lecturers."
      );
    }

    transaction = await sequelize.transaction();

    let selectedCourse = null;
    let selectedClass = null;
    let selectedSchool = null;

    // ------------------------------------------
    // BULK STUDENT VALIDATION
    // ------------------------------------------

    if (normalizedRole === "student") {
      selectedSchool = await School.findByPk(
        clean(schoolID),
        { transaction }
      );

      if (!selectedSchool) {
        fail("The selected school does not exist.");
      }

      selectedCourse = await Course.findByPk(
        clean(courseID),
        { transaction }
      );

      if (!selectedCourse) {
        fail("The selected course does not exist.");
      }

      if (
        String(selectedCourse.schoolID) !==
        String(selectedSchool.schoolID)
      ) {
        fail(
          "The selected course does not belong to the selected school."
        );
      }

      selectedClass = await Class.findByPk(
        clean(classID),
        {
          transaction,
          lock: transaction.LOCK.UPDATE,
        }
      );

      if (!selectedClass) {
        fail(
          "The selected class does not exist. Create a class in Academic Management first."
        );
      }

      if (
        String(selectedClass.courseID) !==
        String(selectedCourse.courseID)
      ) {
        fail(
          "The selected class does not belong to the selected course."
        );
      }

      if (!selectedClass.enrolmentYear) {
        fail(
          "The selected class has no valid enrolment year."
        );
      }
    }

    // ------------------------------------------
    // BULK LECTURER VALIDATION
    // ------------------------------------------

    if (normalizedRole === "lecturer") {
      selectedSchool = await School.findByPk(
        clean(schoolID),
        { transaction }
      );

      if (!selectedSchool) {
        fail("The selected school does not exist.");
      }
    }

    // ------------------------------------------
    // CREATE ALL ACCOUNTS
    // ------------------------------------------

    const hashedPassword = await bcrypt.hash(
      initialPassword,
      12
    );

    const createdAccounts = [];

    for (const person of people) {
      let userID = person.userID;

      if (normalizedRole === "student") {
        userID = await nextStudentID(
          selectedCourse,
          Number(selectedClass.enrolmentYear),
          transaction
        );
      }

      const user = await User.create(
        {
          userID,
          fname: person.fname,
          sname: person.sname,
          email: person.email,
          password: hashedPassword,
          role: normalizedRole,
          status: "active",
          mobile: person.mobile,
        },
        { transaction }
      );

      if (normalizedRole === "student") {
        await Student.create(
          {
            studentID: userID,
            courseID: selectedCourse.courseID,
            classID: selectedClass.classID,
          },
          { transaction }
        );
      }

      if (normalizedRole === "lecturer") {
        await Lecturer.create(
          {
            lecturerID: userID,
            schoolID: selectedSchool.schoolID,
          },
          { transaction }
        );
      }

      createdAccounts.push({
        ...safeUser(user),

        ...(normalizedRole === "student"
          ? {
              registrationNumber: userID,
            }
          : {}),
      });
    }

    await transaction.commit();
    transaction = null;

    return res.status(201).json({
      success: true,
      message: `${createdAccounts.length} ${normalizedRole} accounts registered successfully.`,
      role: normalizedRole,
      createdCount: createdAccounts.length,
      data: createdAccounts,
    });
  } catch (error) {
    if (transaction) {
      await transaction.rollback();
    }

    console.error(
      "Bulk people registration error:",
      error
    );

    const status =
      error.status ||
      (error.name === "SequelizeUniqueConstraintError"
        ? 409
        : 500);

    return res.status(status).json({
      success: false,

      message:
        error.name === "SequelizeUniqueConstraintError"
          ? "A user ID or email address already exists. The entire batch was cancelled."
          : error.message ||
            "Bulk registration failed. No accounts were saved.",
    });
  }
};

// ======================================================
// GET ALL USERS
// ======================================================

export const getUsers = async (req, res) => {
  try {
    const role = clean(req.query.role).toLowerCase();
    const searchText = clean(req.query.search);
    const status = clean(req.query.status).toLowerCase();
    const schoolID = clean(req.query.schoolID);
    const courseID = clean(req.query.courseID);

    if (
      role &&
      !["student", "lecturer", "admin"].includes(role)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid account type.",
      });
    }

    if (
      status &&
      !["active", "inactive"].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid account status.",
      });
    }

    const limit = Math.min(
      Math.max(Number(req.query.limit) || 20, 1),
      100
    );

    const page = Math.max(
      Number(req.query.page) || 1,
      1
    );

    const offset = (page - 1) * limit;

    const where = {};

    if (role) where.role = role;
    if (status) where.status = status;

    // Search.

    if (searchText) {
      const search = `%${searchText}%`;

      where[Op.or] = [
        { userID: { [Op.like]: search } },
        { fname: { [Op.like]: search } },
        { sname: { [Op.like]: search } },
        { email: { [Op.like]: search } },
      ];
    }

    // ------------------------------------------
    // STUDENT SCHOOL AND COURSE FILTERING
    // ------------------------------------------

    if (
      role === "student" &&
      (schoolID || courseID)
    ) {
      let allowedCourseIDs = null;

      if (schoolID) {
        const school = await School.findByPk(schoolID);

        if (!school) {
          return res.status(404).json({
            success: false,
            message: "The selected school was not found.",
          });
        }

        // Course now has a direct schoolID.

        const schoolCourses = await Course.findAll({
          where: { schoolID },
          attributes: ["courseID"],
        });

        allowedCourseIDs = schoolCourses.map(
          (course) => course.courseID
        );
      }

      if (courseID) {
        if (
          allowedCourseIDs !== null &&
          !allowedCourseIDs.includes(courseID)
        ) {
          return res.json({
            success: true,
            data: [],
            pagination: {
              page,
              limit,
              total: 0,
              totalPages: 0,
            },
          });
        }

        allowedCourseIDs = [courseID];
      }

      if (
        !allowedCourseIDs ||
        allowedCourseIDs.length === 0
      ) {
        where.userID = { [Op.in]: [] };
      } else {
        const studentRows = await Student.findAll({
          where: {
            courseID: {
              [Op.in]: allowedCourseIDs,
            },
          },
          attributes: ["studentID"],
        });

        const studentIDs = studentRows.map(
          (student) => student.studentID
        );

        where.userID = {
          [Op.in]: studentIDs,
        };
      }
    }

    // ------------------------------------------
    // LECTURER PRIMARY SCHOOL FILTERING
    // ------------------------------------------

    if (
      role === "lecturer" &&
      schoolID
    ) {
      const school = await School.findByPk(schoolID);

      if (!school) {
        return res.status(404).json({
          success: false,
          message: "The selected school was not found.",
        });
      }

      const lecturerRows = await Lecturer.findAll({
        where: { schoolID },
        attributes: ["lecturerID"],
      });

      const lecturerIDs = lecturerRows.map(
        (lecturer) => lecturer.lecturerID
      );

      where.userID = {
        [Op.in]: lecturerIDs,
      };
    }

    // Retrieve users.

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

      order: [
        ["fname", "ASC"],
        ["sname", "ASC"],
      ],
    });

    const total = Number(result.count) || 0;

    return res.status(200).json({
      success: true,
      data: result.rows,

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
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

// ======================================================
// GET ONE USER
// ======================================================

export const getUser = async (req, res) => {
  try {
    const user = await User.findByPk(
      req.params.userID,
      {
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
      }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    return res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    console.error("Get person error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load this account.",
    });
  }
};

// ======================================================
// UPDATE USER
// ======================================================

export const updateUser = async (req, res) => {
  try {
    const user = await User.findByPk(
      req.params.userID
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    const {
      fname,
      sname,
      email,
      mobile,
      password,
    } = req.body;

    if (fname !== undefined) {
      if (
        !clean(fname) ||
        clean(fname).length > 15
      ) {
        fail(
          "First name is required and must not exceed 15 characters."
        );
      }

      user.fname = clean(fname);
    }

    if (sname !== undefined) {
      if (
        !clean(sname) ||
        clean(sname).length > 15
      ) {
        fail(
          "Surname is required and must not exceed 15 characters."
        );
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

    if (mobile !== undefined) {
      user.mobile = clean(mobile) || null;
    }

    if (
      password !== undefined &&
      password !== ""
    ) {
      if (String(password).length < 8) {
        fail(
          "Password must contain at least 8 characters."
        );
      }

      user.password = await bcrypt.hash(
        String(password),
        12
      );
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
        (error.name === "SequelizeUniqueConstraintError"
          ? 409
          : 500)
    ).json({
      success: false,

      message:
        error.name === "SequelizeUniqueConstraintError"
          ? "That email address is already in use."
          : error.message ||
            "Unable to update this account.",
    });
  }
};

// ======================================================
// UPDATE USER STATUS
// ======================================================

export const updateUserStatus = async (req, res) => {
  try {
    const status = clean(
      req.body.status
    ).toLowerCase();

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be active or inactive.",
      });
    }

    const user = await User.findByPk(
      req.params.userID
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    if (
      user.userID === req.user.userID &&
      status === "inactive"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "You cannot deactivate your own administrator account.",
      });
    }

    user.status = status;

    await user.save();

    return res.json({
      success: true,
      message: `Account ${
        status === "active"
          ? "activated"
          : "deactivated"
      } successfully.`,
      data: safeUser(user),
    });
  } catch (error) {
    console.error(
      "Update account status error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to update account status.",
    });
  }
};

// ======================================================
// DEACTIVATE USER
// ======================================================

export const deactivateUser = async (req, res) => {
  try {
    const user = await User.findByPk(
      req.params.userID
    );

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
      message:
        "Account deactivated. Its records have been preserved.",
    });
  } catch (error) {
    console.error("Deactivate person error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to deactivate this account.",
    });
  }
};

// ======================================================
// REGISTRATION DROPDOWN OPTIONS
// ======================================================

// GET /api/registration/options/departments

export const getDepartmentOptions = async (req, res) => {
  try {
    const rows = await Department.findAll({
      attributes: [
        "departmentID",
        "departmentName",
        "schoolID",
      ],

      order: [["departmentName", "ASC"]],
    });

    return res.json({
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error(
      "Department options error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to load departments.",
    });
  }
};

// GET /api/registration/options/courses
//
// Supports:
// ?schoolID=SCHOOL001
// ?departmentID=DEPT001
// ?schoolID=SCHOOL001&departmentID=DEPT001

export const getCourseOptions = async (req, res) => {
  try {
    const where = {};

    const schoolID = clean(req.query.schoolID);
    const departmentID = clean(
      req.query.departmentID
    );

    if (schoolID) {
      where.schoolID = schoolID;
    }

    if (departmentID) {
      where.departmentID = departmentID;
    }

    const rows = await Course.findAll({
      where,

      attributes: [
        "courseID",
        "courseName",
        "schoolID",
        "departmentID",
        "registrationCode",
      ],

      order: [["courseName", "ASC"]],
    });

    return res.status(200).json({
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error("Course options error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load courses.",
    });
  }
};

// GET /api/registration/options/classes?courseID=...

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

      order: [
        ["enrolmentYear", "DESC"],
        ["classID", "ASC"],
      ],
    });

    return res.json({
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error("Class options error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load classes for this course.",
    });
  }
};

// GET /api/registration/options/schools

export const getSchoolOptions = async (req, res) => {
  try {
    const schools = await School.findAll({
      attributes: [
        "schoolID",
        "schoolName",
      ],

      order: [["schoolName", "ASC"]],
    });

    return res.json({
      success: true,
      data: schools,
    });
  } catch (error) {
    console.error("School options error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load schools.",
    });
  }
};
