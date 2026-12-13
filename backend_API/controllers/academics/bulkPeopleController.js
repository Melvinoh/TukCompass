import bcrypt from "bcryptjs";
import { QueryTypes } from "sequelize";

import { sequelize } from "../../config/sequelizeDB.js";
import { User } from "../../modules/Users.js";
import { Student } from "../../modules/Acdemics/students.js";
import { Lecturer } from "../../modules/Acdemics/lecturers.js";
import { Course } from "../../modules/Acdemics/course.js";
import { Class } from "../../modules/Acdemics/class.js";
import { Department } from "../../modules/Acdemics/department.js";
import { School } from "../../modules/Acdemics/schools.js";
import { Faculty } from "../../modules/Acdemics/Faculty.js";

const clean = (value) => String(value ?? "").trim();

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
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

const safeUser = (user) => {
  const data = user.toJSON();
  delete data.password;
  return data;
};

const getCoursePrefix = async (course, transaction) => {
  const department = await Department.findByPk(course.departmentID, {
    transaction,
  });

  if (!department) {
    fail("The course's department was not found.");
  }

  const school = await School.findByPk(department.schoolID, {
    transaction,
  });

  if (!school) {
    fail("The department's school was not found.");
  }

  const faculty = await Faculty.findByPk(school.facultyID, {
    transaction,
  });

  if (!faculty) {
    fail("The school's faculty was not found.");
  }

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

export const createPeopleBulk = async (req, res) => {
  let transaction;

  try {
    const {
      role,
      password,
      departmentID,
      courseID,
      classID,
      items,
    } = req.body;

    const normalizedRole = clean(role).toLowerCase();
    const initialPassword = String(password ?? "");

    if (!["student", "lecturer", "admin"].includes(normalizedRole)) {
      fail("Select a valid account type.");
    }

    if (initialPassword.length < 8) {
      fail("The shared initial password must contain at least 8 characters.");
    }

    if (!Array.isArray(items) || items.length === 0) {
      fail("Add at least one person to the batch.");
    }

    if (items.length > 100) {
      fail("A maximum of 100 accounts can be registered in one batch.");
    }

    const people = items.map((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        fail(`Record ${index + 1}: Invalid account details.`);
      }

      const fname = clean(item.fname);
      const sname = clean(item.sname);
      const email = clean(item.email).toLowerCase();
      const mobile = clean(item.mobile);

      if (!fname || !sname) {
        fail(`Record ${index + 1}: First name and surname are required.`);
      }

      if (fname.length > 15 || sname.length > 15) {
        fail(`Record ${index + 1}: Names must not exceed 15 characters.`);
      }

      if (
        !email ||
        email.length > 30 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ) {
        fail(`Record ${index + 1}: Enter a valid email address of at most 30 characters.`);
      }

      if (mobile.length > 15) {
        fail(`Record ${index + 1}: Mobile number must not exceed 15 characters.`);
      }

      let userID = null;

      if (normalizedRole === "lecturer" || normalizedRole === "admin") {
        userID = validateManualID(item.userID, normalizedRole);
      }

      return {
        fname,
        sname,
        email,
        mobile: mobile || null,
        userID,
      };
    });

    const emails = people.map((person) => person.email);

    if (new Set(emails).size !== emails.length) {
      fail("The batch contains duplicate email addresses.");
    }

    const manualIDs = people
      .map((person) => person.userID)
      .filter(Boolean);

    if (new Set(manualIDs).size !== manualIDs.length) {
      fail("The batch contains duplicate lecturer or administrator IDs.");
    }

    if (normalizedRole === "student" && (!courseID || !classID)) {
      fail("Select a course and an existing class before registering students.");
    }

    if (normalizedRole === "lecturer" && !departmentID) {
      fail("Select a department before registering lecturers.");
    }

    transaction = await sequelize.transaction();

    let selectedCourse = null;
    let selectedClass = null;
    let selectedDepartment = null;

    if (normalizedRole === "student") {
      selectedCourse = await Course.findByPk(clean(courseID), {
        transaction,
      });

      if (!selectedCourse) {
        fail("The selected course does not exist.");
      }

      selectedClass = await Class.findByPk(clean(classID), {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!selectedClass) {
        fail(
          "The selected class does not exist. Create a class in Academic Management first."
        );
      }

      if (
        String(selectedClass.courseID) !==
        String(selectedCourse.courseID)
      ) {
        fail("The selected class does not belong to the selected course.");
      }

      if (!selectedClass.enrolmentYear) {
        fail("The selected class has no valid enrolment year.");
      }

      if (departmentID) {
        const courseDepartmentID = String(selectedCourse.departmentID);
        const requestedDepartmentID = String(departmentID);

        if (courseDepartmentID !== requestedDepartmentID) {
          fail("The selected course does not belong to the selected department.");
        }
      }
    }

    if (normalizedRole === "lecturer") {
      selectedDepartment = await Department.findByPk(
        clean(departmentID),
        { transaction }
      );

      if (!selectedDepartment) {
        fail("The selected department does not exist.");
      }
    }

    const hashedPassword = await bcrypt.hash(initialPassword, 12);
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
            departmentID: selectedDepartment.departmentID,
          },
          { transaction }
        );
      }

      createdAccounts.push({
        ...safeUser(user),
        ...(normalizedRole === "student"
          ? { registrationNumber: userID }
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

    console.error("Bulk people registration error:", error);

    const status =
      error.status ||
      (error.name === "SequelizeUniqueConstraintError" ? 409 : 500);

    return res.status(status).json({
      success: false,
      message:
        error.name === "SequelizeUniqueConstraintError"
          ? "A user ID or email address already exists. The entire batch was cancelled."
          : error.message || "Bulk registration failed. No accounts were saved.",
    });
  }
};
