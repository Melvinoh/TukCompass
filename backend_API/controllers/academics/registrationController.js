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