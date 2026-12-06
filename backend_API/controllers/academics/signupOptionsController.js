
import { Course } from "../../modules/Acdemics/course.js";
import { Department } from "../../modules/Acdemics/department.js";

// Return course names for the public signup form.
export const getSignupCourses = async (req, res) => {
    try {
        const rows = await Course.findAll({
            attributes: ["courseName"],
            order: [["courseName", "ASC"]]
        });

        return res.status(200).json({
            courseName: rows.map(row => row.courseName)
        });
    } catch (error) {
        console.error("Signup courses error:", error);

        return res.status(500).json({
            message: "Unable to load courses"
        });
    }
};

// Return department names for the public signup form.
export const getSignupDepartments = async (req, res) => {
    try {
        const rows = await Department.findAll({
            attributes: ["departmentName"],
            order: [["departmentName", "ASC"]]
        });

        return res.status(200).json({
            departmentName: rows.map(row => row.departmentName)
        });
    } catch (error) {
        console.error("Signup departments error:", error);

        return res.status(500).json({
            message: "Unable to load departments"
        });
    }
};
