import { Op } from "sequelize";

import { User } from "../../modules/Users.js";
import { Student } from "../../modules/Acdemics/students.js";
import { Course } from "../../modules/Acdemics/course.js";
import { Department } from "../../modules/Acdemics/department.js";
import { School } from "../../modules/Acdemics/schools.js";

const clean = (value) => String(value ?? "").trim();

export const getSchoolOptions = async (req, res) => {
  try {
    const schools = await School.findAll({
      attributes: ["schoolID", "schoolName"],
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

export const getPeople = async (req, res) => {
  try {
    const role = clean(req.query.role).toLowerCase();
    const searchText = clean(req.query.search);
    const status = clean(req.query.status).toLowerCase();
    const schoolID = clean(req.query.schoolID);
    const courseID = clean(req.query.courseID);

    if (role && !["student", "lecturer", "admin"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account type.",
      });
    }

    if (status && !["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account status.",
      });
    }

    const limit = Math.min(
      Math.max(Number(req.query.limit) || 20, 1),
      100
    );

    const page = Math.max(Number(req.query.page) || 1, 1);
    const offset = (page - 1) * limit;

    const where = {};

    if (role) where.role = role;
    if (status) where.status = status;

    if (searchText) {
      const search = `%${searchText}%`;

      where[Op.or] = [
        { userID: { [Op.like]: search } },
        { fname: { [Op.like]: search } },
        { sname: { [Op.like]: search } },
        { email: { [Op.like]: search } },
      ];
    }

    // School and course filters apply only to student accounts.
    if (role === "student" && (schoolID || courseID)) {
      let allowedCourseIDs = null;

      if (schoolID) {
        const school = await School.findByPk(schoolID);

        if (!school) {
          return res.status(404).json({
            success: false,
            message: "The selected school was not found.",
          });
        }

        const departments = await Department.findAll({
          where: { schoolID },
          attributes: ["departmentID"],
        });

        const departmentIDs = departments.map(
          (department) => department.departmentID
        );

        if (departmentIDs.length === 0) {
          allowedCourseIDs = [];
        } else {
          const schoolCourses = await Course.findAll({
            where: {
              departmentID: { [Op.in]: departmentIDs },
            },
            attributes: ["courseID"],
          });

          allowedCourseIDs = schoolCourses.map(
            (course) => course.courseID
          );
        }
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

      if (!allowedCourseIDs || allowedCourseIDs.length === 0) {
        where.userID = { [Op.in]: [] };
      } else {
        const studentRows = await Student.findAll({
          where: {
            courseID: { [Op.in]: allowedCourseIDs },
          },
          attributes: ["studentID"],
        });

        const studentIDs = studentRows.map(
          (student) => student.studentID
        );

        where.userID = { [Op.in]: studentIDs };
      }
    }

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
