import { Course } from "../../modules/Acdemics/course.js";
import { Department } from "../../modules/Acdemics/department.js";

export const getSignupCourses = async (req, res) => {
  try {
    const rows = await Course.findAll({
      attributes: ["courseID", "courseName"],
      order: [["courseName", "ASC"]],
    });

    return res.status(200).json({
      courses: rows.map((row) => ({
        courseID: row.courseID,
        courseName: row.courseName,
      })),

      // Retained for compatibility with existing clients.
      courseName: rows.map((row) => row.courseName),
    });
  } catch (error) {
    console.error("Signup courses error:", error);

    return res.status(500).json({
      message: "Unable to load courses.",
    });
  }
};

export const getSignupDepartments = async (req, res) => {
  try {
    const rows = await Department.findAll({
      attributes: ["departmentID", "departmentName"],
      order: [["departmentName", "ASC"]],
    });

    return res.status(200).json({
      departments: rows.map((row) => ({
        departmentID: row.departmentID,
        departmentName: row.departmentName,
      })),

      // Retained for compatibility with existing clients.
      departmentName: rows.map((row) => row.departmentName),
    });
  } catch (error) {
    console.error("Signup departments error:", error);

    return res.status(500).json({
      message: "Unable to load departments.",
    });
  }
};