import { User } from "../../modules/Users.js";
import { sequelize } from "../../config/sequelizeDB.js";

import { Student } from "../../modules/Acdemics/students.js";
import { Course } from "../../modules/Acdemics/course.js";
import { Class } from "../../modules/Acdemics/class.js";
import { Department } from "../../modules/Acdemics/department.js";
import { Lecturer } from "../../modules/Acdemics/lecturers.js";
import { School } from "../../modules/Acdemics/schools.js";
import { Faculty } from "../../modules/Acdemics/Faculty.js";

import bcrypt from "bcryptjs";
import fs from "fs/promises";
import { timingSafeEqual } from "node:crypto";
import { cloudinary } from "../../config/cloudinary.js";


const registrationError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};


const validateEnrolmentYear = (enrolmentYear) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  // Academic year starts in September.
  const latestAllowedYear =
    currentMonth >= 9 ? currentYear : currentYear - 1;

  const year = Number(enrolmentYear);

  if (
    !Number.isInteger(year) ||
    year < 1900 ||
    year > latestAllowedYear
  ) {
    return {
      valid: false,
      message: `Invalid enrolment year. The latest allowed year is ${latestAllowedYear}.`,
    };
  }

  return {
    valid: true,
    year,
  };
};


const validateManualUserID = (userID, role) => {
  const normalizedID = String(userID || "")
    .trim()
    .toUpperCase();

  const patterns = {
    admin: /^A[A-Z]{3}\/\d{5}$/,
    lecturer: /^L[A-Z]{3}\/\d{5}$/,
  };

  const pattern = patterns[role];

  if (!pattern || !pattern.test(normalizedID)) {
    return {
      valid: false,
      message:
        role === "admin"
          ? "Invalid administrator ID. Expected format: ACCI/00045."
          : "Invalid lecturer ID. Expected format: LCCI/00086.",
    };
  }

  return {
    valid: true,
    userID: normalizedID,
  };
};


/**
 * Faculty prefix + School prefix + Course registration code.
 *
 * Example:
 * S + C + CT = SCCT
 */
const getCourseRegistrationPrefix = async (course, transaction) => {
  const department = await Department.findByPk(
    course.departmentID,
    { transaction }
  );

  if (!department) {
    throw registrationError(
      "The selected course has no valid department."
    );
  }

  const school = await School.findByPk(
    department.schoolID,
    { transaction }
  );

  if (!school) {
    throw registrationError(
      "The selected department has no valid school."
    );
  }

  const faculty = await Faculty.findByPk(
    school.facultyID,
    { transaction }
  );

  if (!faculty) {
    throw registrationError(
      "The selected school has no valid faculty."
    );
  }

  const facultyPrefix = String(
    faculty.registrationPrefix || ""
  ).trim().toUpperCase();

  const schoolPrefix = String(
    school.registrationPrefix || ""
  ).trim().toUpperCase();

  const courseCode = String(
    course.registrationCode || ""
  ).trim().toUpperCase();

  if (!/^[A-Z]{1,3}$/.test(facultyPrefix)) {
    throw registrationError(
      `Invalid registration prefix for faculty: ${faculty.facultyName}.`
    );
  }

  if (!/^[A-Z]{1,3}$/.test(schoolPrefix)) {
    throw registrationError(
      `Invalid registration prefix for school: ${school.schoolName}.`
    );
  }

  if (!/^[A-Z]{1,3}$/.test(courseCode)) {
    throw registrationError(
      `Invalid registration code for course: ${course.courseName}.`
    );
  }

  const prefix = `${facultyPrefix}${schoolPrefix}${courseCode}`;

  if (prefix.length > 9) {
    throw registrationError(
      "The generated registration prefix is too long."
    );
  }

  return prefix;
};


/**
 * Allocate the next number for a course.
 *
 * The sequence is tied to courseID, not enrolmentYear.
 * The row lock prevents concurrent registrations from
 * receiving the same number.
 */
const generateStudentRegistrationNumber = async (
  course,
  enrolmentYear,
  transaction
) => {
  const registrationPrefix =
    await getCourseRegistrationPrefix(course, transaction);

  await sequelize.query(
    `
      INSERT IGNORE INTO course_registration_sequences
        (
          courseID,
          registrationPrefix,
          lastNumber,
          createdAt,
          updatedAt
        )
      VALUES
        (
          :courseID,
          :registrationPrefix,
          0,
          NOW(),
          NOW()
        )
    `,
    {
      replacements: {
        courseID: course.courseID,
        registrationPrefix,
      },
      transaction,
    }
  );

  const [sequenceRows] = await sequelize.query(
    `
      SELECT lastNumber
      FROM course_registration_sequences
      WHERE courseID = :courseID
      FOR UPDATE
    `,
    {
      replacements: {
        courseID: course.courseID,
      },
      transaction,
    }
  );

  if (!sequenceRows || sequenceRows.length === 0) {
    throw registrationError(
      "Unable to allocate a student registration number.",
      500
    );
  }

  const currentNumber = Number(sequenceRows[0].lastNumber);
  const nextNumber = currentNumber + 1;

  if (
    !Number.isSafeInteger(currentNumber) ||
    !Number.isSafeInteger(nextNumber)
  ) {
    throw registrationError(
      "The course registration sequence has reached its limit.",
      500
    );
  }

  await sequelize.query(
    `
      UPDATE course_registration_sequences
      SET
        registrationPrefix = :registrationPrefix,
        lastNumber = :nextNumber,
        updatedAt = NOW()
      WHERE courseID = :courseID
    `,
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


const validateAdminInviteCode = (suppliedCode) => {
  const configuredCode = process.env.ADMIN_INVITE_CODE;

  if (!configuredCode) {
    return {
      valid: false,
      statusCode: 503,
      message: "Administrator registration is not configured.",
    };
  }

  const expected = Buffer.from(configuredCode, "utf8");
  const supplied = Buffer.from(
    String(suppliedCode || ""),
    "utf8"
  );

  const valid =
    expected.length === supplied.length &&
    timingSafeEqual(expected, supplied);

  return valid
    ? { valid: true }
    : {
        valid: false,
        statusCode: 403,
        message: "Invalid administrator invitation code.",
      };
};


/**
 * Register students, lecturers and administrators.
 *
 * Students:
 *   Automatically generated registration number.
 *
 * Lecturers:
 *   Manually supplied LXXX/00000 ID.
 *
 * Administrators:
 *   Manually supplied AXXX/00000 ID and invitation code.
 */
export const userRegistration = async (req, res) => {
  let transaction = null;

  try {
    const {
      fname,
      sname,
      email,
      userID,
      role,
      courseID,
      courseName,
      enrolmentYear,
      password,
      departmentID,
      departmentName,
      adminInviteCode,
    } = req.body;

    const normalizedRole = String(role || "")
      .trim()
      .toLowerCase();

    const firstName = String(fname || "").trim();
    const surname = String(sname || "").trim();
    const normalizedEmail = String(email || "")
      .trim()
      .toLowerCase();

    if (
      !firstName ||
      !surname ||
      !normalizedEmail ||
      !password
    ) {
      throw registrationError(
        "First name, surname, email and password are required."
      );
    }

    if (!["student", "lecturer", "admin"].includes(normalizedRole)) {
      throw registrationError("Invalid user role.");
    }

    if (firstName.length > 15 || surname.length > 15) {
      throw registrationError(
        "First name and surname must not exceed 15 characters."
      );
    }

    if (normalizedEmail.length > 30) {
      throw registrationError(
        "Email address must not exceed 30 characters."
      );
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      throw registrationError("Enter a valid email address.");
    }

    if (String(password).length < 8) {
      throw registrationError(
        "Password must contain at least 8 characters."
      );
    }

    let normalizedUserID = null;

    if (normalizedRole !== "student") {
      const idValidation = validateManualUserID(
        userID,
        normalizedRole
      );

      if (!idValidation.valid) {
        throw registrationError(idValidation.message);
      }

      normalizedUserID = idValidation.userID;
    }
    
    const isAdminRequest = req.user?.role === "admin";
    
    if (normalizedRole === "lecturer" && !isAdminRequest) {
      throw registrationError(
        "Lecturer accounts must be created by an authenticated administrator.",
        403
      );
    }


    if (normalizedRole === "admin" && !isAdminRequest) {
      const invite = validateAdminInviteCode(adminInviteCode);
    
      if (!invite.valid) {
        throw registrationError(
          invite.message,
          invite.statusCode
        );
      }
    }
    

    let normalizedYear = null;

    if (normalizedRole === "student") {
      if ((!courseID && !courseName) || !enrolmentYear) {
        throw registrationError(
          "Course and enrolment year are required for student registration."
        );
      }

      const yearValidation =
        validateEnrolmentYear(enrolmentYear);

      if (!yearValidation.valid) {
        throw registrationError(yearValidation.message);
      }

      normalizedYear = yearValidation.year;
    }

    if (
      normalizedRole === "lecturer" &&
      !departmentID &&
      !departmentName
    ) {
      throw registrationError(
        "Department is required for lecturer registration."
      );
    }

    const hashPassword = await bcrypt.hash(password, 12);

    transaction = await sequelize.transaction();

    let course = null;
    let classRec = null;
    let department = null;

    if (normalizedRole === "student") {
      const courseWhere = courseID
        ? { courseID: String(courseID).trim() }
        : { courseName: String(courseName).trim() };

      course = await Course.findOne({
        where: courseWhere,
        transaction,
      });

      if (!course) {
        throw registrationError("The selected course was not found.", 404);
      }

      classRec = await Class.findOne({
        where: {
          courseID: course.courseID,
          enrolmentYear: normalizedYear,
        },
        transaction,
      });

      if (!classRec) {
        throw registrationError(
          `No class has been configured for ${course.courseName} and enrolment year ${normalizedYear}. Create the course class before registering students.`,
          404
        );
      }

      normalizedUserID =
        await generateStudentRegistrationNumber(
          course,
          normalizedYear,
          transaction
        );
    }

    if (normalizedRole === "lecturer") {
      const departmentWhere = departmentID
        ? { departmentID: String(departmentID).trim() }
        : { departmentName: String(departmentName).trim() };

      department = await Department.findOne({
        where: departmentWhere,
        transaction,
      });

      if (!department) {
        throw registrationError(
          "The selected department was not found.",
          404
        );
      }
    }

    const newUser = await User.create(
      {
        userID: normalizedUserID,
        fname: firstName,
        sname: surname,
        email: normalizedEmail,
        password: hashPassword,
        role: normalizedRole,
        status: "active",
      },
      { transaction }
    );

    if (normalizedRole === "student") {
      await Student.create(
        {
          studentID: normalizedUserID,
          courseID: course.courseID,
          classID: classRec.classID,
        },
        { transaction }
      );
    }

    if (normalizedRole === "lecturer") {
      await Lecturer.create(
        {
          lecturerID: normalizedUserID,
          departmentID: department.departmentID,
        },
        { transaction }
      );
    }

    await transaction.commit();
    transaction = null;

    const safeUser = newUser.toJSON();
    delete safeUser.password;

    return res.status(201).json({
      message: `${normalizedRole} registered successfully.`,
      user: safeUser,
      ...(normalizedRole === "student"
        ? { registrationNumber: normalizedUserID }
        : {}),
    });
  } catch (error) {
    if (transaction) {
      try {
        await transaction.rollback();
      } catch (rollbackError) {
        console.error("Registration rollback error:", rollbackError);
      }
    }

    console.error("Registration error:", error);

    if (
      error.name === "SequelizeUniqueConstraintError" ||
      error.name === "SequelizeForeignKeyConstraintError"
    ) {
      return res.status(409).json({
        error: "Registration conflict",
        message:
          error.name === "SequelizeUniqueConstraintError"
            ? "The supplied ID or email address is already registered."
            : "A related academic record does not exist.",
      });
    }

    if (error.name === "SequelizeValidationError") {
      return res.status(400).json({
        error: "Validation error",
        message: error.errors?.[0]?.message || "Invalid registration details.",
      });
    }

    return res.status(error.statusCode || 500).json({
      error: "Registration failed",
      message: error.message || "An unexpected error occurred.",
    });
  }
};


export const updateUser = async (req, res) => {
  const { fname, lname, email, mobile } = req.body;
  const userID = req.user.userID;
  const file = req.file;

  if (!file) {
    return res.status(400).json({
      message: "No file uploaded.",
    });
  }

  try {
    const profileUrl = await cloudinary.uploader.upload(file.path, {
      resource_type: "image",
      folder: "profile",
      public_id: file.originalname
        .split(".")[0]
        .replace(/\s+/g, "_")
        .replace(/[^a-zA-Z0-9_-]/g, ""),
    });

    await fs.unlink(file.path);

    const user = await User.findOne({
      where: { userID },
    });

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    user.fname = fname || user.fname;
    user.sname = lname || user.sname;
    user.email = email || user.email;
    user.mobile = mobile || user.mobile;
    user.profileUrl = profileUrl.secure_url || user.profileUrl;

    await user.save();

    const safeUser = user.toJSON();
    delete safeUser.password;

    return res.status(200).json({
      message: "User updated successfully.",
      user: safeUser,
    });
  } catch (error) {
    console.error("Update user error:", error);

    if (file?.path) {
      try {
        await fs.unlink(file.path);
      } catch {
        // Temporary file may already have been removed.
      }
    }

    return res.status(500).json({
      message: "An error occurred while updating the user.",
      error: error.message,
    });
  }
};


export const getContacts = async (req, res) => {
  try {
    const userID = req.user.userID;

    const student = await Student.findOne({
      where: { studentID: userID },
      include: {
        model: Course,
        attributes: ["courseID", "courseName", "departmentID"],
      },
    });

    if (!student) {
      return res.status(404).json({
        message: "Student not found.",
      });
    }

    const course = student.course_tb;

    if (!course) {
      return res.status(404).json({
        message: "Student course was not found.",
      });
    }

    const classmates = await Student.findAll({
      where: { courseID: course.courseID },
      include: {
        model: User,
        attributes: [
          "userID",
          "fname",
          "sname",
          "email",
          "mobile",
          "profileUrl",
        ],
      },
    });

    const lecturers = await Lecturer.findAll({
      where: { departmentID: course.departmentID },
      include: {
        model: User,
        attributes: [
          "userID",
          "fname",
          "sname",
          "email",
          "mobile",
          "profileUrl",
        ],
      },
    });

    return res.status(200).json({
      course: course.courseName,
      classmates: classmates.map((item) => item.user_tb),
      lecturers: lecturers.map((item) => item.user_tb),
    });
  } catch (error) {
    console.error("Get contacts error:", error);

    return res.status(500).json({
      error: "Server error",
      message: "Unable to retrieve contacts.",
    });
  }
};