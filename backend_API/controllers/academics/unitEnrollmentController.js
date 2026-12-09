import { UnitEnrollment } from "../../modules/Acdemics/unitEnrollment.js";
import { Student } from "../../modules/Acdemics/students.js";
import { UnitOffering } from "../../modules/Acdemics/unitOffering.js";
import { Unit } from "../../modules/Acdemics/units.js";
import { Lecturer } from "../../modules/Acdemics/lecturers.js";
import { Class } from "../../modules/Acdemics/class.js";
import { getYearSemister } from "../../middlewares/academicProgression.js";
import { sequelize } from "../../config/sequelizeDB.js";


// Reusable enrollment details
const enrollmentIncludes = [
    {
        model: UnitOffering,
        include: [
            { model: Unit },
            { model: Lecturer }
        ]
    }
];


// Get the student's academic period
const getStudentAcademicPeriod = async (studentID) => {
    const student = await Student.findByPk(studentID, {
        include: [{ model: Class }]
    });

    if (!student) {
        const error = new Error("Student not found");
        error.statusCode = 404;
        throw error;
    }

    const classRecord = student.class_tb;

    if (!classRecord || !classRecord.enrolmentYear) {
        const error = new Error("Student class or enrolment year is missing");
        error.statusCode = 400;
        throw error;
    }

    return {
        student,
        period: getYearSemister(
            classRecord.enrolmentYear,
            classRecord.completionYear
        )
    };
};


// ENROLL STUDENT IN UNIT
export const enrollStudentInUnit = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        const { unitOfferingID } = req.body;

        // Students can only enroll themselves.
        // Admins can enroll a selected student.
        const studentID = req.user.role === "admin"
            ? req.body.studentID
            : req.user.userID;

        if (!studentID || !unitOfferingID) {
            await transaction.rollback();

            return res.status(400).json({
                message: "Student ID and unit offering ID are required"
            });
        }

        const { period } = await getStudentAcademicPeriod(studentID);

        const offering = await UnitOffering.findByPk(unitOfferingID, {
            transaction
        });

        if (!offering) {
            await transaction.rollback();

            return res.status(404).json({
                message: "Unit offering not found"
            });
        }

        // Prevent enrollment in a unit from another study year or semester.
        if (
            Number(offering.year) !== Number(period.Year) ||
            Number(offering.sem) !== Number(period.semister) ||
            offering.academicYear !== period.academicYear
        ) {
            await transaction.rollback();

            return res.status(400).json({
                message: "This unit offering does not belong to the student's current academic period",
                currentAcademicPeriod: period
            });
        }

        const existing = await UnitEnrollment.findOne({
            where: {
                studentID,
                unitOfferingID
            },
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (existing) {
            if (existing.status === "withdrawn") {
                await existing.update({
                    status: "active",
                    enrollmentDate: Math.floor(Date.now() / 1000)
                }, { transaction });

                await transaction.commit();

                return res.status(200).json({
                    message: "Previous enrollment successfully reactivated",
                    enrollment: existing
                });
            }

            await transaction.rollback();

            return res.status(409).json({
                message: "Student is already enrolled in this unit",
                enrollment: existing
            });
        }

        const enrollment = await UnitEnrollment.create({
            studentID,
            unitOfferingID,
            enrollmentDate: Math.floor(Date.now() / 1000),
            status: "active"
        }, { transaction });

        await transaction.commit();

        return res.status(201).json({
            message: "Enrollment successful",
            enrollment
        });

    } catch (error) {
        if (!transaction.finished) {
            await transaction.rollback();
        }

        console.error("Unit enrollment error:", error);

        return res.status(error.statusCode || 500).json({
            message: error.message || "Failed to enroll student"
        });
    }
};


// GET ENROLLED UNITS FOR CURRENT ACADEMIC PERIOD
export const getEnrolledUnits = async (req, res) => {
    try {
        const studentID = req.user.role === "admin"
            ? req.query.studentID
            : req.user.userID;

        if (!studentID) {
            return res.status(400).json({
                message: "Please provide a student ID"
            });
        }

        const { period } = await getStudentAcademicPeriod(studentID);

        const enrolledUnits = await UnitEnrollment.findAll({
            where: {
                studentID
            },

            include: [
                {
                    model: UnitOffering,
                    where: {
                        academicYear: period.academicYear,
                        year: period.Year,
                        sem: period.semister
                    },
                    include: [
                        { model: Unit },
                        { model: Lecturer }
                    ]
                }
            ],

            order: [["enrollmentDate", "DESC"]]
        });

        return res.status(200).json({
            academicPeriod: period,
            enrolledUnits
        });

    } catch (error) {
        console.error("Get enrolled units error:", error);

        return res.status(error.statusCode || 500).json({
            message: error.message || "Failed to fetch enrolled units"
        });
    }
};


// GET ONE ENROLLMENT
export const getEnrollmentById = async (req, res) => {
    try {
        const { unitEnrollmentID } = req.params;

        const enrollment = await UnitEnrollment.findByPk(
            unitEnrollmentID,
            {
                include: enrollmentIncludes
            }
        );

        if (!enrollment) {
            return res.status(404).json({
                message: "Enrollment not found"
            });
        }

        // Students can only view their own enrollment.
        if (
            req.user.role !== "admin" &&
            enrollment.studentID !== req.user.userID
        ) {
            return res.status(403).json({
                message: "You cannot access another student's enrollment"
            });
        }

        return res.status(200).json({
            enrollment
        });

    } catch (error) {
        console.error("Get enrollment error:", error);

        return res.status(500).json({
            message: "Failed to retrieve enrollment",
            error: error.message
        });
    }
};


// WITHDRAW STUDENT FROM UNIT
export const withdrawStudentFromUnit = async (req, res) => {
    try {
        const { unitEnrollmentID } = req.params;

        const enrollment = await UnitEnrollment.findByPk(unitEnrollmentID);

        if (!enrollment) {
            return res.status(404).json({
                message: "Enrollment not found"
            });
        }

        if (
            req.user.role !== "admin" &&
            enrollment.studentID !== req.user.userID
        ) {
            return res.status(403).json({
                message: "You cannot withdraw another student's enrollment"
            });
        }

        if (enrollment.status === "withdrawn") {
            return res.status(200).json({
                message: "This enrollment is already withdrawn",
                enrollment
            });
        }

        if (enrollment.status === "complited") {
            return res.status(400).json({
                message: "A completed unit enrollment cannot be withdrawn"
            });
        }

        await enrollment.update({
            status: "withdrawn"
        });

        return res.status(200).json({
            message: "Student successfully withdrawn from the unit. Enrollment history has been preserved.",
            enrollment
        });

    } catch (error) {
        console.error("Withdraw enrollment error:", error);

        return res.status(500).json({
            message: "Failed to withdraw student",
            error: error.message
        });
    }
};


// ADMIN: UPDATE ENROLLMENT STATUS
export const updateEnrollmentStatus = async (req, res) => {
    try {
        const { unitEnrollmentID } = req.params;
        const { status } = req.body;

        const allowedStatuses = [
            "active",
            "complited",
            "withdrawn"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid status. Use active, complited or withdrawn."
            });
        }

        const enrollment = await UnitEnrollment.findByPk(unitEnrollmentID);

        if (!enrollment) {
            return res.status(404).json({
                message: "Enrollment not found"
            });
        }

        await enrollment.update({ status });

        return res.status(200).json({
            message: "Enrollment status updated successfully",
            enrollment
        });

    } catch (error) {
        console.error("Update enrollment status error:", error);

        return res.status(500).json({
            message: "Failed to update enrollment status",
            error: error.message
        });
    }
};
