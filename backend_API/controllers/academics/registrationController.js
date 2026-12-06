import { User } from "../../modules/Users.js"
import {sequelize} from "../../config/sequelizeDB.js"
import {Student} from "../../modules/Acdemics/students.js"
import {Course} from "../../modules/Acdemics/course.js"
import {Class} from "../../modules/Acdemics/class.js"
import {Department} from "../../modules/Acdemics/department.js"
import { Lecturer } from "../../modules/Acdemics/lecturers.js"
import bcrypt from "bcryptjs"
import fs from "fs/promises"
import { timingSafeEqual } from "node:crypto";

import { cloudinary } from "../../config/cloudinary.js"


export const userRegistration = async (req, res) => {
    try {
        const {
            fname,
            sname,
            email,
            userID,
            role,
            courseName,
            enrolmentYear,
            password,
            departmentName,
            adminInviteCode
        } = req.body;

        
        const normalizedRole = String(role || "").trim().toLowerCase();


        if (!fname || !sname || !email || !userID || !password) {
            return res.status(400).json({
                message: "Please provide all required registration details"
            });
        }

        if (!["admin", "student", "lecturer"].includes(normalizedRole)) {
            return res.status(400).json({
                message: "Invalid user role"
            });
        }

        if (normalizedRole === "admin") {
            const configuredCode = process.env.ADMIN_INVITE_CODE;

            if (!configuredCode) {
                return res.status(503).json({
                    message: "Admin registration is not configured"
                });
            }

            const expected = Buffer.from(configuredCode);
            const supplied = Buffer.from(String(adminInviteCode || ""));

            const validCode =
                expected.length === supplied.length &&
                timingSafeEqual(expected, supplied);

            if (!validCode) {
                return res.status(403).json({
                    message: "Invalid admin invitation code"
                });
            }
        }

        // Validate student-specific details
        // Validate student-specific details
        // Validate student-specific detai

        // Validate student-specific details
          if (normalizedRole === "student") {
              if (!courseName || !enrolmentYear) {
                  return res.status(400).json({
                      message: "Course and enrolment year are required"
                  });
              }
          
              const yearValidation = validateEnrolmentYear(enrolmentYear);
          
              if (!yearValidation.valid) {
                  return res.status(400).json({
                      message: yearValidation.message
                  });
              }
          }
 

        // Validate lecturer-specific details
        if (normalizedRole === "lecturer" && !departmentName) {
            return res.status(400).json({
                message: "Department is required for lecturer registration"
            });
        }

        const t = await sequelize.transaction();

        try {
            // Check role-specific records before creating the user
            let course = null;
            let classRec = null;
            let department = null;

            if (normalizedRole === "student") {
                course = await Course.findOne({
                    where: { courseName },
                    transaction: t
                });

                if (!course) {
                    const error = new Error("Course not found");
                    error.statusCode = 404;
                    throw error;
                }

                classRec = await Class.findOne({
                    where: {
                        courseID: course.courseID,
                        enrolmentYear
                    },
                    transaction: t
                });

                if (!classRec) {
                    const error = new Error("Could not find the student's class");
                    error.statusCode = 404;
                    throw error;
                }
            }

            if (normalizedRole === "lecturer") {
                department = await Department.findOne({
                    where: { departmentName },
                    transaction: t
                });

                if (!department) {
                    const error = new Error("Department not found");
                    error.statusCode = 404;
                    throw error;
                }
            }

            // Hash password
            const salt = bcrypt.genSaltSync(10);
            const hashPassword = bcrypt.hashSync(password, salt);

            // Create the main user record
            const newUser = await User.create({
                userID,
                fname,
                sname,
                email,
                password: hashPassword,
                role: normalizedRole
            }, {
                transaction: t
            });

            // Create student record when applicable
            if (normalizedRole === "student") {
                await Student.create({
                    studentID: userID,
                    courseID: course.courseID,
                    classID: classRec.classID
                }, {
                    transaction: t
                });
            }

            // Create lecturer record when applicable
            if (normalizedRole === "lecturer") {
                await Lecturer.create({
                    lecturerID: userID,
                    departmentID: department.departmentID
                }, {
                    transaction: t
                });
            }

            await t.commit();

            return res.status(201).json({
                message: "User registered successfully",
                user: newUser
            });

        } catch (error) {
            await t.rollback();
            throw error;
        }

    } catch (err) {
        console.error("Registration error:", err);

        return res.status(err.statusCode || 500).json({
            error: "Registration failed",
            message: err.message
        });
    }
};


export const updateUser = async (req, res) =>{
    const { fname, lname, email, mobile } = req.body;

    const {userID} = req.user;

    const file = req.file;
    if(!file){
        res.status(400).json({
            message:"no file uploaded"
        })
    }
    try {
        const profileUrl = await cloudinary.uploader.upload(file.path, {
            resource_type: "image",
            folder: "profile",
            public_id: file.originalname
                .split(".")[0]
                .replace(/\s+/g, "_")
                .replace(/[^a-zA-Z0-9_-]/g, "")
        })

        await fs.unlink(file.path)

        const user = await User.findOne({ where: { userID } });

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        user.fname = fname || user.fname;
        user.sname = lname || user.sname;
        user.email = email || user.email;
        user.mobile = mobile || user.mobile;
        user.profileUrl = profileUrl.secure_url || user.profileUrl;

        await user.save();

        res.status(200).json({ message: "User updated successfully", user });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "An error occurred while updating the user", error: error.message });
    }

}


export const getContacts = async (req, res) => {
  try {
    const userID = req.user.userID; // from auth middleware
    console.log("Fetching contacts for userID:", userID);

    // 1. Find logged in student with course + course.department
    const student = await Student.findOne({
      where: { studentID: userID },
      include: {
        model: Course,
        attributes: ['courseID', 'courseName', 'departmentID']
      }
    });

    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const { courseID, departmentID } = student.course_tb; // sequelize alias

    // 2. Find classmates (other users in same course)
    const classmates = await Student.findAll({
      where: { courseID },
      include: {
        model: User,
        attributes: ['userID', 'fname', 'sname', 'email', 'mobile', 'profileUrl']
      }
    });

    // 3. Find lecturers in same department
    const lecturers = await Lecturer.findAll({
      where: { departmentID },
      include: {
        model: User,
        attributes: ['userID', 'fname', 'sname', 'email', 'mobile', 'profileUrl']
      }
    });

    return res.json({
      course: student.course_tb.courseName,
      classmates: classmates.map(c => c.user_tb), // return clean users
      lecturers: lecturers.map(l => l.user_tb)
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
};
// Validate student enrolment year
const validateEnrolmentYear = (enrolmentYear) => {
  
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    // September is the enrolment cutoff
    const latestAllowedYear = currentMonth >= 9 ? currentYear : currentYear - 1;
    const year = Number(enrolmentYear);

    if (
        !Number.isInteger(year) ||
        year < 1900 ||
        year > latestAllowedYear
    ) {
        return {
            valid: false,
            message: 'Invalid enrolment year'
        };
    }
    return {
        valid: true,
        message: "Valid enrolment year"
    };
};
