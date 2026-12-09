import { Op } from "sequelize";
import { sequelize } from "../../config/sequelizeDB.js";

import { Unit } from "../../modules/Acdemics/units.js";
import { UnitOffering } from "../../modules/Acdemics/unitOffering.js";
import { Course } from "../../modules/Acdemics/course.js";
import { CourseUnit } from "../../modules/Acdemics/courseUnit.js";
import { Schedule } from "../../modules/Acdemics/schedule.js";
import { ScheduleCourse } from "../../modules/Acdemics/scheduleCourse.js";
import { Student } from "../../modules/Acdemics/students.js";
import { Class } from "../../modules/Acdemics/class.js";
import { Lecturer } from "../../modules/Acdemics/lecturers.js";
import { UnitEnrollment } from "../../modules/Acdemics/unitEnrollment.js";
import { UnitOfferingContent } from "../../modules/Acdemics/unitOfferingContent.js";

const validDays = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

const validTime = (value) =>
    typeof value === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value);

const normaliseTime = (value) =>
    value.length === 5 ? `${value}:00` : value;

const validateOfferingPeriod = ({ academicYear, year, sem }) => {
    if (!academicYear || String(academicYear).length > 10) {
        throw new Error("A valid academicYear is required.");
    }

    if (!Number.isInteger(Number(year)) || Number(year) < 1) {
        throw new Error("A valid study year is required.");
    }

    if (![1, 2, 3].includes(Number(sem))) {
        throw new Error("Semester must be 1, 2 or 3.");
    }
};

const resolveUnit = async ({ unitID, unitName }, transaction) => {
    if (unitID) {
        return Unit.findByPk(unitID, { transaction });
    }

    if (unitName) {
        return Unit.findOne({
            where: { unitName: unitName.trim() },
            transaction
        });
    }

    return null;
};

const resolveLecturer = async (lecturerID, transaction) => {
    if (!lecturerID) {
        throw new Error("lecturerID is required.");
    }

    const lecturer = await Lecturer.findByPk(lecturerID, { transaction });

    if (!lecturer) {
        throw new Error("The selected lecturer does not exist.");
    }

    return lecturer;
};

const resolveScheduleCourses = async (
    schedule,
    unitID,
    year,
    sem,
    transaction
) => {
    let courses = [];

    if (Array.isArray(schedule.courseIDs) && schedule.courseIDs.length) {
        courses = await Course.findAll({
            where: {
                courseID: {
                    [Op.in]: schedule.courseIDs
                }
            },
            transaction
        });

        if (courses.length !== schedule.courseIDs.length) {
            throw new Error("One or more selected courses do not exist.");
        }
    } else if (
        Array.isArray(schedule.courseNames) &&
        schedule.courseNames.length
    ) {
        courses = await Course.findAll({
            where: {
                courseName: {
                    [Op.in]: schedule.courseNames.map(name => name.trim())
                }
            },
            transaction
        });

        if (courses.length !== schedule.courseNames.length) {
            throw new Error(
                "One or more course names were not found. Use exact course names or courseIDs."
            );
        }
    } else {
        throw new Error(
            "Each schedule must contain courseIDs or courseNames."
        );
    }

    const courseIDs = courses.map(course => course.courseID);

    // A course can only be attached to this offering if the unit
    // exists in that course's curriculum for the selected period.
    const curriculumRows = await CourseUnit.findAll({
        where: {
            unitID,
            year: Number(year),
            sem: Number(sem),
            courseID: {
                [Op.in]: courseIDs
            }
        },
        transaction
    });

    const allowedCourseIDs = new Set(
        curriculumRows.map(row => row.courseID)
    );

    const invalidCourses = courseIDs.filter(
        id => !allowedCourseIDs.has(id)
    );

    if (invalidCourses.length) {
        throw new Error(
            "Some selected courses do not have this unit in the selected year and semester."
        );
    }

    return courseIDs;
};

const saveSchedules = async (
    offering,
    schedules,
    year,
    sem,
    transaction
) => {
    if (!Array.isArray(schedules)) {
        throw new Error("schedules must be an array.");
    }

    for (const schedule of schedules) {
        if (!Array.isArray(schedule.timeSlots) || !schedule.timeSlots.length) {
            throw new Error(
                "Each schedule group must contain at least one time slot."
            );
        }

        const courseIDs = await resolveScheduleCourses(
            schedule,
            offering.unitID,
            year,
            sem,
            transaction
        );

        for (const slot of schedule.timeSlots) {
            if (!validDays.includes(slot.day)) {
                throw new Error(`Invalid timetable day: ${slot.day}`);
            }

            if (!validTime(slot.startTime) || !validTime(slot.endTime)) {
                throw new Error(
                    "Time must use HH:mm or HH:mm:ss format."
                );
            }

            const startTime = normaliseTime(slot.startTime);
            const endTime = normaliseTime(slot.endTime);

            if (startTime >= endTime) {
                throw new Error(
                    "A schedule's endTime must be later than its startTime."
                );
            }

            const mode = slot.mode || slot.room || "online";

            const [savedSchedule] = await Schedule.findOrCreate({
                where: {
                    unitOfferingID: offering.unitOfferingID,
                    day: slot.day,
                    startTime,
                    endTime,
                    mode
                },
                defaults: {
                    unitOfferingID: offering.unitOfferingID,
                    day: slot.day,
                    startTime,
                    endTime,
                    mode
                },
                transaction
            });

            for (const courseID of courseIDs) {
                await ScheduleCourse.findOrCreate({
                    where: {
                        scheduleID: savedSchedule.scheduleID,
                        courseID
                    },
                    defaults: {
                        scheduleID: savedSchedule.scheduleID,
                        courseID
                    },
                    transaction
                });
            }
        }
    }
};

// CREATE UNIT OFFERING
export const unitOfferingReg = async (req, res) => {
    let transaction;

    try {
        const {
            unitID,
            unitName,
            lecturerID,
            academicYear,
            year,
            sem,
            schedules
        } = req.body;

        validateOfferingPeriod({ academicYear, year, sem });

        if (!Array.isArray(schedules) || !schedules.length) {
            return res.status(400).json({
                message: "At least one schedule is required."
            });
        }

        transaction = await sequelize.transaction();

        const unit = await resolveUnit(
            { unitID, unitName },
            transaction
        );

        if (!unit) {
            await transaction.rollback();
            return res.status(404).json({
                message: "Unit not found."
            });
        }

        await resolveLecturer(lecturerID, transaction);

        const [offering, created] = await UnitOffering.findOrCreate({
            where: {
                lecturerID,
                unitID: unit.unitID,
                academicYear: String(academicYear),
                year: Number(year),
                sem: Number(sem)
            },
            defaults: {
                lecturerID,
                unitID: unit.unitID,
                academicYear: String(academicYear),
                year: Number(year),
                sem: Number(sem)
            },
            transaction
        });

        if (!created) {
            throw new Error(
                "This lecturer already has an offering for this unit and academic period."
            );
        }

        await saveSchedules(
            offering,
            schedules,
            year,
            sem,
            transaction
        );

        await transaction.commit();

        return res.status(201).json({
            message: "Unit offering created successfully.",
            unitOffering: offering
        });
    } catch (error) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error("Create unit offering error:", error);

        return res.status(400).json({
            message: error.message || "Failed to create unit offering."
        });
    }
};

// SEARCH COURSES
// Keeps the existing POST /fetchCourses endpoint and response key.
export const fetchCourses = async (req, res) => {
    try {
        const searchTerm = String(
            req.body.courseID || req.query.search || ""
        ).trim();

        if (searchTerm.length < 2) {
            return res.status(400).json({
                message: "Enter at least two characters to search for a course."
            });
        }

        const courses = await Course.findAll({
            where: {
                courseName: {
                    [Op.like]: `%${searchTerm}%`
                }
            },
            attributes: ["courseID", "courseName"],
            limit: 20,
            order: [["courseName", "ASC"]]
        });

        return res.status(200).json({
            courseName: courses.map(course => course.courseName),
            courses
        });
    } catch (error) {
        console.error("Fetch courses error:", error);

        return res.status(500).json({
            message: "Failed to fetch courses."
        });
    }
};

// LIST OFFERINGS
export const getAllUnitOfferings = async (req, res) => {
    try {
        const where = {};

        if (req.query.unitID) where.unitID = req.query.unitID;
        if (req.query.lecturerID) where.lecturerID = req.query.lecturerID;
        if (req.query.academicYear) {
            where.academicYear = req.query.academicYear;
        }
        if (req.query.year) where.year = Number(req.query.year);
        if (req.query.sem) where.sem = Number(req.query.sem);

        // A lecturer can only view their own offerings.
        if (req.user.role === "lecturer") {
            where.lecturerID = req.user.userID;
        }

        const offerings = await UnitOffering.findAll({
            where,
            include: [
                { model: Unit },
                { model: Lecturer }
            ],
            order: [
                ["academicYear", "DESC"],
                ["year", "ASC"],
                ["sem", "ASC"]
            ]
        });

        return res.status(200).json({
            count: offerings.length,
            offerings
        });
    } catch (error) {
        console.error("Get unit offerings error:", error);

        return res.status(500).json({
            message: "Failed to retrieve unit offerings."
        });
    }
};

// GET ONE OFFERING
export const getUnitOfferingById = async (req, res) => {
    try {
        const offering = await UnitOffering.findByPk(
            req.params.unitOfferingID,
            {
                include: [
                    { model: Unit },
                    { model: Lecturer },
                    {
                        model: Schedule,
                        include: [{ model: ScheduleCourse, include: [Course] }]
                    }
                ]
            }
        );

        if (!offering) {
            return res.status(404).json({
                message: "Unit offering not found."
            });
        }

        if (
            req.user.role === "lecturer" &&
            offering.lecturerID !== req.user.userID
        ) {
            return res.status(403).json({
                message: "You are not allowed to view this offering."
            });
        }

        return res.status(200).json({ offering });
    } catch (error) {
        console.error("Get unit offering error:", error);

        return res.status(500).json({
            message: "Failed to retrieve unit offering."
        });
    }
};

// UPDATE OFFERING
export const updateUnitOffering = async (req, res) => {
    let transaction;

    try {
        transaction = await sequelize.transaction();

        const offering = await UnitOffering.findByPk(
            req.params.unitOfferingID,
            { transaction, lock: transaction.LOCK.UPDATE }
        );

        if (!offering) {
            await transaction.rollback();
            return res.status(404).json({
                message: "Unit offering not found."
            });
        }

        const {
            unitID,
            lecturerID,
            academicYear,
            year,
            sem,
            schedules
        } = req.body;

        const nextPeriod = {
            academicYear: academicYear ?? offering.academicYear,
            year: year ?? offering.year,
            sem: sem ?? offering.sem
        };

        validateOfferingPeriod(nextPeriod);

        const nextUnitID = unitID ?? offering.unitID;
        const nextLecturerID = lecturerID ?? offering.lecturerID;

        const unit = await Unit.findByPk(nextUnitID, { transaction });

        if (!unit) {
            throw new Error("The selected unit does not exist.");
        }

        await resolveLecturer(nextLecturerID, transaction);

        const duplicate = await UnitOffering.findOne({
            where: {
                lecturerID: nextLecturerID,
                unitID: nextUnitID,
                academicYear: String(nextPeriod.academicYear),
                year: Number(nextPeriod.year),
                sem: Number(nextPeriod.sem),
                unitOfferingID: {
                    [Op.ne]: offering.unitOfferingID
                }
            },
            transaction
        });

        if (duplicate) {
            throw new Error(
                "Another offering already exists for this lecturer, unit and period."
            );
        }

        await offering.update({
            lecturerID: nextLecturerID,
            unitID: nextUnitID,
            academicYear: String(nextPeriod.academicYear),
            year: Number(nextPeriod.year),
            sem: Number(nextPeriod.sem)
        }, { transaction });

        if (schedules !== undefined) {
            if (!Array.isArray(schedules)) {
                throw new Error("schedules must be an array.");
            }

            const existingSchedules = await Schedule.findAll({
                where: { unitOfferingID: offering.unitOfferingID },
                attributes: ["scheduleID"],
                transaction
            });

            const scheduleIDs = existingSchedules.map(
                item => item.scheduleID
            );

            if (scheduleIDs.length) {
                await ScheduleCourse.destroy({
                    where: {
                        scheduleID: { [Op.in]: scheduleIDs }
                    },
                    transaction
                });

                await Schedule.destroy({
                    where: {
                        scheduleID: { [Op.in]: scheduleIDs }
                    },
                    transaction
                });
            }

            if (schedules.length) {
                await saveSchedules(
                    offering,
                    schedules,
                    nextPeriod.year,
                    nextPeriod.sem,
                    transaction
                );
            }
        }

        await transaction.commit();

        return res.status(200).json({
            message: "Unit offering updated successfully.",
            unitOffering: offering
        });
    } catch (error) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error("Update unit offering error:", error);

        return res.status(400).json({
            message: error.message || "Failed to update unit offering."
        });
    }
};

// DELETE OFFERING
// An offering with enrollment records cannot be deleted.
export const deleteUnitOffering = async (req, res) => {
    let transaction;

    try {
        transaction = await sequelize.transaction();

        const offering = await UnitOffering.findByPk(
            req.params.unitOfferingID,
            { transaction, lock: transaction.LOCK.UPDATE }
        );

        if (!offering) {
            await transaction.rollback();
            return res.status(404).json({
                message: "Unit offering not found."
            });
        }

        const enrollmentCount = await UnitEnrollment.count({
            where: {
                unitOfferingID: offering.unitOfferingID
            },
            transaction
        });

        if (enrollmentCount > 0) {
            await transaction.rollback();

            return res.status(409).json({
                message:
                    "This offering has student enrollment records and cannot be deleted. Preserve it for academic history."
            });
        }

        const schedules = await Schedule.findAll({
            where: { unitOfferingID: offering.unitOfferingID },
            attributes: ["scheduleID"],
            transaction
        });

        const scheduleIDs = schedules.map(item => item.scheduleID);

        if (scheduleIDs.length) {
            await ScheduleCourse.destroy({
                where: {
                    scheduleID: { [Op.in]: scheduleIDs }
                },
                transaction
            });

            await Schedule.destroy({
                where: {
                    scheduleID: { [Op.in]: scheduleIDs }
                },
                transaction
            });
        }
        const contentCount = await UnitOfferingContent.count({
            where: {
                unitOfferingID: offering.unitOfferingID
            },
            transaction
        });
        
        if (contentCount > 0) {
            await transaction.rollback();
        
            return res.status(409).json({
                message:
                    "This offering contains learning materials and cannot be deleted."
            });
        }

        await offering.destroy({ transaction });
        await transaction.commit();

        return res.status(200).json({
            message: "Unit offering deleted successfully."
        });
    } catch (error) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error("Delete unit offering error:", error);

        return res.status(500).json({
            message: "Failed to delete unit offering."
        });
    }
};

// STUDENT: GET OFFERINGS FOR THE STUDENT'S CURRENT COURSE PERIOD
export const getUnitOffering = async (req, res) => {
    try {
        const student = await Student.findByPk(req.user.userID, {
            include: [{ model: Class }]
        });

        if (!student) {
            return res.status(404).json({
                message: "Student record not found."
            });
        }

        const studentClass = student.class_tb;

        if (
            !studentClass ||
            !student.courseID ||
            !studentClass.currentYear ||
            !studentClass.currentSem ||
            !studentClass.academicYear
        ) {
            return res.status(400).json({
                message:
                    "The student's class academic period has not been configured."
            });
        }

        const curriculum = await CourseUnit.findAll({
            where: {
                courseID: student.courseID,
                year: studentClass.currentYear,
                sem: studentClass.currentSem
            },
            attributes: ["unitID"]
        });

        const unitIDs = [
            ...new Set(curriculum.map(item => item.unitID))
        ];

        if (!unitIDs.length) {
            return res.status(200).json({
                offeredUnits: []
            });
        }

        const offeredUnits = await UnitOffering.findAll({
            where: {
                unitID: { [Op.in]: unitIDs },
                academicYear: studentClass.academicYear,
                year: studentClass.currentYear,
                sem: studentClass.currentSem
            },
            include: [
                { model: Unit },
                { model: Lecturer }
            ]
        });

        return res.status(200).json({
            offeredUnits
        });
    } catch (error) {
        console.error("Get student unit offerings error:", error);

        return res.status(500).json({
            message: "Failed to retrieve available unit offerings."
        });
    }
};
