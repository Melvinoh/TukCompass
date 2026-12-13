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

const VALID_DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

const normaliseTime = (value) => {
    if (typeof value !== "string") return null;

    const trimmed = value.trim();

    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) {
        return `${trimmed}:00`;
    }

    if (/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(trimmed)) {
        return trimmed;
    }

    return null;
};

const validatePeriod = ({ academicYear, year, sem }) => {
    if (
        !academicYear ||
        String(academicYear).trim().length > 10
    ) {
        throw new Error("A valid academic year is required.");
    }

    if (!Number.isInteger(Number(year)) || Number(year) < 1) {
        throw new Error("Study year must be a positive integer.");
    }

    if (![1, 2, 3].includes(Number(sem))) {
        throw new Error("Semester must be 1, 2 or 3.");
    }
};

const resolveUnit = async (unitID, transaction) => {
    if (!unitID) {
        throw new Error("Select an academic unit.");
    }

    const unit = await Unit.findByPk(unitID, { transaction });

    if (!unit) {
        throw new Error("The selected unit does not exist.");
    }

    return unit;
};

const resolveLecturer = async (lecturerID, transaction) => {
    if (!lecturerID) {
        throw new Error("Select a lecturer.");
    }

    const lecturer = await Lecturer.findByPk(lecturerID, {
        transaction
    });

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
    let courseIDs = [];

    if (Array.isArray(schedule.courseIDs)) {
        courseIDs = schedule.courseIDs;
    } else if (Array.isArray(schedule.courseNames)) {
        const names = schedule.courseNames
            .map((name) => String(name).trim())
            .filter(Boolean);

        const courses = await Course.findAll({
            where: {
                courseName: {
                    [Op.in]: names
                }
            },
            attributes: ["courseID", "courseName"],
            transaction
        });

        if (courses.length !== names.length) {
            throw new Error("One or more selected courses were not found.");
        }

        courseIDs = courses.map((course) => course.courseID);
    }

    courseIDs = [...new Set(
        courseIDs.map((id) => String(id).trim()).filter(Boolean)
    )];

    if (!courseIDs.length) {
        throw new Error(
            "Every schedule group must have at least one course."
        );
    }

    const courses = await Course.findAll({
        where: {
            courseID: {
                [Op.in]: courseIDs
            }
        },
        attributes: ["courseID"],
        transaction
    });

    if (courses.length !== courseIDs.length) {
        throw new Error("One or more selected courses do not exist.");
    }

    const curriculumRows = await CourseUnit.findAll({
        where: {
            unitID,
            year: Number(year),
            sem: Number(sem),
            courseID: {
                [Op.in]: courseIDs
            }
        },
        attributes: ["courseID"],
        transaction
    });

    const allowed = new Set(
        curriculumRows.map((row) => row.courseID)
    );

    const invalid = courseIDs.filter((id) => !allowed.has(id));

    if (invalid.length) {
        throw new Error(
            `These courses do not have this unit in Year ${year}, Semester ${sem}: ${invalid.join(", ")}`
        );
    }

    return courseIDs;
};

const overlaps = (aStart, aEnd, bStart, bEnd) =>
    aStart < bEnd && aEnd > bStart;

/**
 * Checks existing timetable records before writing a schedule.
 * An existing offering can be excluded during its own update.
 */
const checkExistingConflicts = async ({
    lecturerID,
    courseIDs,
    day,
    startTime,
    endTime,
    excludeOfferingID,
    transaction
}) => {
    const offeringWhere = {};

    if (excludeOfferingID) {
        offeringWhere.unitOfferingID = {
            [Op.ne]: excludeOfferingID
        };
    }

    const lecturerConflict = await Schedule.findOne({
        where: {
            day,
            startTime: { [Op.lt]: endTime },
            endTime: { [Op.gt]: startTime }
        },
        include: [
            {
                model: UnitOffering,
                required: true,
                where: {
                    ...offeringWhere,
                    lecturerID
                }
            }
        ],
        transaction
    });

    if (lecturerConflict) {
        throw new Error(
            `Lecturer timetable clash on ${day} between ${startTime.slice(0, 5)} and ${endTime.slice(0, 5)}.`
        );
    }

    const courseConflict = await Schedule.findOne({
        where: {
            day,
            startTime: { [Op.lt]: endTime },
            endTime: { [Op.gt]: startTime }
        },
        include: [
            {
                model: UnitOffering,
                required: true,
                where: offeringWhere
            },
            {
                model: ScheduleCourse,
                required: true,
                where: {
                    courseID: {
                        [Op.in]: courseIDs
                    }
                }
            }
        ],
        transaction
    });

    if (courseConflict) {
        throw new Error(
            `One or more selected courses already have a class on ${day} during this time.`
        );
    }
};

const saveSchedules = async ({
    offering,
    schedules,
    year,
    sem,
    transaction,
    excludeOfferingID = null
}) => {
    if (!Array.isArray(schedules) || schedules.length === 0) {
        throw new Error("At least one schedule group is required.");
    }

    const submittedSlots = [];

    for (const group of schedules) {
        if (
            !Array.isArray(group.timeSlots) ||
            group.timeSlots.length === 0
        ) {
            throw new Error(
                "Each schedule group must contain at least one time slot."
            );
        }

        const courseIDs = await resolveScheduleCourses(
            group,
            offering.unitID,
            year,
            sem,
            transaction
        );

        for (const slot of group.timeSlots) {
            if (!VALID_DAYS.includes(slot.day)) {
                throw new Error(`Invalid timetable day: ${slot.day}`);
            }

            const startTime = normaliseTime(slot.startTime);
            const endTime = normaliseTime(slot.endTime);

            if (!startTime || !endTime) {
                throw new Error(
                    "Time must use 24-hour HH:mm or HH:mm:ss format."
                );
            }

            if (startTime >= endTime) {
                throw new Error(
                    "Schedule end time must be later than start time."
                );
            }

            // Prevent overlaps inside the same request.
            for (const previous of submittedSlots) {
                if (
                    previous.day === slot.day &&
                    overlaps(
                        startTime,
                        endTime,
                        previous.startTime,
                        previous.endTime
                    )
                ) {
                    const sameLecturer = true;
                    const sharedCourse = courseIDs.some(
                        (id) => previous.courseIDs.includes(id)
                    );

                    if (sameLecturer || sharedCourse) {
                        throw new Error(
                            `The submitted timetable contains overlapping sessions on ${slot.day}.`
                        );
                    }
                }
            }

            await checkExistingConflicts({
                lecturerID: offering.lecturerID,
                courseIDs,
                day: slot.day,
                startTime,
                endTime,
                excludeOfferingID,
                transaction
            });

            submittedSlots.push({
                day: slot.day,
                startTime,
                endTime,
                courseIDs
            });

            const mode = String(
                slot.mode || slot.room || "online"
            ).trim();

            const savedSchedule = await Schedule.create({
                unitOfferingID: offering.unitOfferingID,
                day: slot.day,
                startTime,
                endTime,
                mode
            }, { transaction });

            await ScheduleCourse.bulkCreate(
                courseIDs.map((courseID) => ({
                    scheduleID: savedSchedule.scheduleID,
                    courseID
                })),
                { transaction }
            );
        }
    }
};

const getOfferingIncludes = () => [
    { model: Unit },
    {
        model: Lecturer,
        include: [
            {
                association: Lecturer.associations.user_tb,
                attributes: ["userID", "fname", "sname", "profileUrl"]
            }
        ]
    },
    {
        model: Schedule,
        include: [
            {
                model: ScheduleCourse,
                include: [{ model: Course }]
            }
        ]
    }
];

// CREATE OFFERING
export const unitOfferingReg = async (req, res) => {
    let transaction;

    try {
        const {
            unitID,
            lecturerID,
            academicYear,
            year,
            sem,
            schedules
        } = req.body;

        validatePeriod({ academicYear, year, sem });

        if (!Array.isArray(schedules) || !schedules.length) {
            return res.status(400).json({
                message: "At least one schedule is required."
            });
        }

        transaction = await sequelize.transaction();

        const unit = await resolveUnit(unitID, transaction);
        await resolveLecturer(lecturerID, transaction);

        const existing = await UnitOffering.findOne({
            where: {
                unitID: unit.unitID,
                lecturerID,
                academicYear: String(academicYear),
                year: Number(year),
                sem: Number(sem)
            },
            transaction
        });

        if (existing) {
            throw new Error(
                "This lecturer already has this unit offering for the selected academic period."
            );
        }

        const offering = await UnitOffering.create({
            unitID: unit.unitID,
            lecturerID,
            academicYear: String(academicYear),
            year: Number(year),
            sem: Number(sem)
        }, { transaction });

        await saveSchedules({
            offering,
            schedules,
            year,
            sem,
            transaction
        });

        await transaction.commit();

        const saved = await UnitOffering.findByPk(
            offering.unitOfferingID,
            { include: getOfferingIncludes() }
        );

        return res.status(201).json({
            message: "Unit offering created successfully.",
            unitOffering: saved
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
export const fetchCourses = async (req, res) => {
    try {
        const searchTerm = String(
            req.body.courseID || req.query.search || ""
        ).trim();

        if (searchTerm.length < 2) {
            return res.status(400).json({
                message: "Enter at least two characters to search."
            });
        }

        const courses = await Course.findAll({
            where: {
                [Op.or]: [
                    {
                        courseID: {
                            [Op.like]: `%${searchTerm}%`
                        }
                    },
                    {
                        courseName: {
                            [Op.like]: `%${searchTerm}%`
                        }
                    }
                ]
            },
            attributes: ["courseID", "courseName"],
            limit: 30,
            order: [["courseName", "ASC"]]
        });

        return res.status(200).json({
            courses,
            courseName: courses.map((course) => course.courseName)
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

        if (req.user.role === "lecturer") {
            where.lecturerID = req.user.userID;
        }

        const offerings = await UnitOffering.findAll({
            where,
            include: getOfferingIncludes(),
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
            { include: getOfferingIncludes() }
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
                message: "You cannot view another lecturer's offering."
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

// UPDATE OFFERING AND REPLACE ITS SCHEDULES
export const updateUnitOffering = async (req, res) => {
    let transaction;

    try {
        transaction = await sequelize.transaction();

        const offering = await UnitOffering.findByPk(
            req.params.unitOfferingID,
            {
                transaction,
                lock: transaction.LOCK.UPDATE
            }
        );

        if (!offering) {
            await transaction.rollback();

            return res.status(404).json({
                message: "Unit offering not found."
            });
        }

        const next = {
            unitID: req.body.unitID ?? offering.unitID,
            lecturerID: req.body.lecturerID ?? offering.lecturerID,
            academicYear:
                req.body.academicYear ?? offering.academicYear,
            year: req.body.year ?? offering.year,
            sem: req.body.sem ?? offering.sem
        };

        validatePeriod(next);

        await resolveUnit(next.unitID, transaction);
        await resolveLecturer(next.lecturerID, transaction);

        const duplicate = await UnitOffering.findOne({
            where: {
                unitID: next.unitID,
                lecturerID: next.lecturerID,
                academicYear: String(next.academicYear),
                year: Number(next.year),
                sem: Number(next.sem),
                unitOfferingID: {
                    [Op.ne]: offering.unitOfferingID
                }
            },
            transaction
        });

        if (duplicate) {
            throw new Error(
                "Another offering already exists for this lecturer, unit and academic period."
            );
        }

        const hasNewSchedules = req.body.schedules !== undefined;

        if (
            hasNewSchedules &&
            (!Array.isArray(req.body.schedules) ||
                req.body.schedules.length === 0)
        ) {
            throw new Error(
                "An offering must have at least one schedule. Do not submit an empty schedule list."
            );
        }

        await offering.update({
            unitID: next.unitID,
            lecturerID: next.lecturerID,
            academicYear: String(next.academicYear),
            year: Number(next.year),
            sem: Number(next.sem)
        }, { transaction });

        if (hasNewSchedules) {
            // Validate and write replacements in the same transaction.
            // Exclude this offering from existing clash checks.
            const oldSchedules = await Schedule.findAll({
                where: {
                    unitOfferingID: offering.unitOfferingID
                },
                attributes: ["scheduleID"],
                transaction
            });

            const oldIDs = oldSchedules.map((row) => row.scheduleID);

            if (oldIDs.length) {
                await ScheduleCourse.destroy({
                    where: {
                        scheduleID: { [Op.in]: oldIDs }
                    },
                    transaction
                });

                await Schedule.destroy({
                    where: {
                        scheduleID: { [Op.in]: oldIDs }
                    },
                    transaction
                });
            }

            await saveSchedules({
                offering,
                schedules: req.body.schedules,
                year: next.year,
                sem: next.sem,
                transaction,
                excludeOfferingID: offering.unitOfferingID
            });
        }

        await transaction.commit();

        const updated = await UnitOffering.findByPk(
            offering.unitOfferingID,
            { include: getOfferingIncludes() }
        );

        return res.status(200).json({
            message: "Unit offering updated successfully.",
            unitOffering: updated
        });
    } catch (error) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error("Update unit offering error:", error);

        return res.status(400).json({
            message: error.message || "Failed to update offering."
        });
    }
};

// DELETE OFFERING
export const deleteUnitOffering = async (req, res) => {
    let transaction;

    try {
        transaction = await sequelize.transaction();

        const offering = await UnitOffering.findByPk(
            req.params.unitOfferingID,
            {
                transaction,
                lock: transaction.LOCK.UPDATE
            }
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
                    "This offering has student enrollment records. Preserve it for academic history."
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

        const schedules = await Schedule.findAll({
            where: {
                unitOfferingID: offering.unitOfferingID
            },
            attributes: ["scheduleID"],
            transaction
        });

        const scheduleIDs = schedules.map((row) => row.scheduleID);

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

// STUDENT: CURRENT COURSE/YEAR/SEMESTER OFFERINGS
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
                    "The student's current academic period has not been configured."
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
            ...new Set(curriculum.map((row) => row.unitID))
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
            include: getOfferingIncludes()
        });

        return res.status(200).json({ offeredUnits });
    } catch (error) {
        console.error("Get student offerings error:", error);

        return res.status(500).json({
            message: "Failed to retrieve available unit offerings."
        });
    }
};
