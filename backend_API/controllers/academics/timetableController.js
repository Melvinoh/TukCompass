
import { Op } from "sequelize";

import { UnitOffering } from "../../modules/Acdemics/unitOffering.js";
import { Student } from "../../modules/Acdemics/students.js";
import { Lecturer } from "../../modules/Acdemics/lecturers.js";
import { Unit } from "../../modules/Acdemics/units.js";
import { ScheduleCourse } from "../../modules/Acdemics/scheduleCourse.js";
import { Class } from "../../modules/Acdemics/class.js";
import { Course } from "../../modules/Acdemics/course.js";
import { Schedule } from "../../modules/Acdemics/schedule.js";
import { User } from "../../modules/Users.js";

import {
    getYearSemister
} from "../../middlewares/academicProgression.js";

const WEEK_DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday"
];

const normaliseDay = (day = "") => {
    const value = String(day).trim().toLowerCase();

    return value
        ? value.charAt(0).toUpperCase() + value.slice(1)
        : "";
};

const normaliseTime = (time = "") => {
    const [hours = "00", minutes = "00"] = String(time).split(":");

    return `${hours.padStart(2, "0")}:${minutes.padStart(2, "0")}`;
};

const getLecturerDetails = (lecturer) => {
    const user = lecturer?.user_tb;

    return {
        lecturerName: user
            ? `${user.fname || ""} ${user.sname || ""}`.trim()
            : lecturer?.lecturerID || "Lecturer",

        lecturerProfile: user?.profileUrl || null
    };
};

const getScheduleIncludes = () => [
    {
        model: Unit,
        attributes: ["unitID", "unitName"]
    },
    {
        model: Lecturer,
        include: [
            {
                model: User,
                attributes: [
                    "userID",
                    "fname",
                    "sname",
                    "profileUrl"
                ]
            }
        ]
    },
    {
        model: Schedule,
        include: [
            {
                model: ScheduleCourse,
                include: [
                    {
                        model: Course,
                        attributes: ["courseID", "courseName"]
                    }
                ]
            }
        ]
    }
];

const toSession = (offering, schedule) => {
    const lecturer = getLecturerDetails(
        offering.lecturers_tb
    );

    const courses = [
        ...new Map(
            (schedule.scheduleCourse_tbs || [])
                .map((row) => row.course_tb)
                .filter(Boolean)
                .map((course) => [
                    course.courseID,
                    {
                        courseID: course.courseID,
                        courseName: course.courseName
                    }
                ])
        ).values()
    ];

    const unit = offering.units_tb;

    return {
        scheduleID: schedule.scheduleID,
        unitOfferingID: offering.unitOfferingID,

        unitID: unit?.unitID || offering.unitID,
        unitName: unit?.unitName || "Unit",

        lecturerID: offering.lecturerID,
        lecturerName: lecturer.lecturerName,
        lecturerProfile: lecturer.lecturerProfile,

        academicYear: offering.academicYear,
        year: offering.year,
        sem: offering.sem,

        day: normaliseDay(schedule.day),
        startTime: normaliseTime(schedule.startTime),
        endTime: normaliseTime(schedule.endTime),
        mode: schedule.mode || "online",

        courses,
        courseIDs: courses.map((course) => course.courseID),
        courseNames: courses.map((course) => course.courseName)
    };
};

/**
 * Returns saved sessions as a list.
 * This is the admin timetable response and is read-only.
 */
export const getAdminTimetable = async (req, res) => {
    try {
        const where = {};

        if (req.query.academicYear) {
            where.academicYear = req.query.academicYear;
        }

        if (req.query.year) {
            where.year = Number(req.query.year);
        }

        if (req.query.sem) {
            where.sem = Number(req.query.sem);
        }

        if (req.query.unitID) {
            where.unitID = req.query.unitID;
        }

        if (req.query.lecturerID) {
            where.lecturerID = req.query.lecturerID;
        }

        const offerings = await UnitOffering.findAll({
            where,
            include: getScheduleIncludes(),
            order: [
                ["academicYear", "DESC"],
                ["year", "ASC"],
                ["sem", "ASC"]
            ]
        });

        const sessions = [];

        for (const offering of offerings) {
            for (const schedule of offering.schedule_tbs || []) {
                sessions.push(toSession(offering, schedule));
            }
        }

        sessions.sort((a, b) => {
            const dayDifference =
                WEEK_DAYS.indexOf(a.day) -
                WEEK_DAYS.indexOf(b.day);

            if (dayDifference !== 0) {
                return dayDifference;
            }

            return a.startTime.localeCompare(b.startTime);
        });

        return res.status(200).json({
            count: sessions.length,
            sessions
        });
    } catch (error) {
        console.error("Get admin timetable error:", error);

        return res.status(500).json({
            message: "Failed to retrieve timetable."
        });
    }
};

/**
 * Creates a timetable grid using the actual saved time ranges.
 * It does not assume that every class uses fixed two-hour slots.
 */
const transformToTimetable = (sessions) => {
    const slotMap = new Map();

    for (const session of sessions) {
        const day = normaliseDay(session.day);

        if (!WEEK_DAYS.includes(day)) continue;

        const startTime = normaliseTime(session.startTime);
        const endTime = normaliseTime(session.endTime);

        const key = `${startTime}-${endTime}`;

        if (!slotMap.has(key)) {
            slotMap.set(key, {
                key,
                startTime,
                endTime,
                sessions: {
                    Monday: null,
                    Tuesday: null,
                    Wednesday: null,
                    Thursday: null,
                    Friday: null
                }
            });
        }

        const row = slotMap.get(key);

        const formatted = {
            scheduleID: session.scheduleID,
            unitName: session.unitName,
            unitID: session.unitID,
            unitOfferingID: session.unitOfferingID,
            lecturerName: session.lecturerName,
            lecturerProfile: session.lecturerProfile,
            courseName: session.courseNames?.join(", ") || null,
            courseIDs: session.courseIDs || [],
            mode: session.mode
        };

        const existing = row.sessions[day];

        if (!existing) {
            row.sessions[day] = formatted;
        } else if (Array.isArray(existing)) {
            existing.push(formatted);
        } else {
            row.sessions[day] = [existing, formatted];
        }
    }

    return [...slotMap.values()].sort((a, b) =>
        a.startTime.localeCompare(b.startTime)
    );
};

// STUDENT TIMETABLE
export const getStudentsTimetable = async (req, res) => {
    try {
        const student = await Student.findByPk(
            req.user.userID,
            {
                include: [
                    { model: Class },
                    { model: Course }
                ]
            }
        );

        if (!student) {
            return res.status(404).json({
                message: "Student record not found."
            });
        }

        const studentClass = student.class_tb;
        const courseID =
            student.courseID || student.course_tb?.courseID;

        if (!studentClass || !courseID) {
            return res.status(400).json({
                message:
                    "The student must be assigned to a class and course before a timetable can be generated."
            });
        }

        const {
            Year,
            semister,
            academicYear
        } = getYearSemister(
            studentClass.enrolmentYear,
            studentClass.completionYear
        );

        const scheduleRows = await ScheduleCourse.findAll({
            where: { courseID },

            include: [
                {
                    model: Schedule,
                    required: true,

                    include: [
                        {
                            model: UnitOffering,
                            required: true,

                            where: {
                                year: Year,
                                sem: semister,
                                academicYear
                            },

                            include: [
                                { model: Unit },

                                {
                                    model: Lecturer,
                                    include: [
                                        {
                                            model: User,
                                            attributes: [
                                                "userID",
                                                "fname",
                                                "sname",
                                                "profileUrl"
                                            ]
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        const sessions = [];

        for (const row of scheduleRows) {
            const schedule = row.schedule_tb;
            const offering = schedule?.unitOffering_tb;

            if (!schedule || !offering || !offering.units_tb) {
                continue;
            }

            const lecturer = getLecturerDetails(
                offering.lecturers_tb
            );

            sessions.push({
                scheduleID: schedule.scheduleID,
                day: schedule.day,
                startTime: schedule.startTime,
                endTime: schedule.endTime,

                unitID: offering.units_tb.unitID,
                unitName: offering.units_tb.unitName,
                unitOfferingID: offering.unitOfferingID,

                lecturerName: lecturer.lecturerName,
                lecturerProfile: lecturer.lecturerProfile,

                courseNames: [
                    student.course_tb?.courseName
                ].filter(Boolean),

                courseIDs: [courseID],
                mode: schedule.mode
            });
        }

        return res.status(200).json({
            academicYear,
            year: Year,
            semester: semister,
            timetable: transformToTimetable(sessions)
        });
    } catch (error) {
        console.error("Get student timetable error:", error);

        return res.status(500).json({
            message: "Failed to retrieve student timetable."
        });
    }
};

// LECTURER TIMETABLE
export const getLecturerTimetable = async (req, res) => {
    try {
        const lecturerID = req.user.userID;

        const lecturer = await Lecturer.findByPk(
            lecturerID,
            {
                include: [
                    {
                        model: User,
                        attributes: [
                            "userID",
                            "fname",
                            "sname",
                            "profileUrl"
                        ]
                    }
                ]
            }
        );

        if (!lecturer) {
            return res.status(404).json({
                message: "Lecturer record not found."
            });
        }

        const offerings = await UnitOffering.findAll({
            where: { lecturerID },
            include: getScheduleIncludes(),
            order: [
                ["academicYear", "DESC"],
                ["year", "ASC"],
                ["sem", "ASC"]
            ]
        });

        const sessions = [];

        for (const offering of offerings) {
            for (const schedule of offering.schedule_tbs || []) {
                sessions.push(toSession(offering, schedule));
            }
        }

        return res.status(200).json({
            timetable: transformToTimetable(sessions)
        });
    } catch (error) {
        console.error("Get lecturer timetable error:", error);

        return res.status(500).json({
            message: "Failed to retrieve lecturer timetable."
        });
    }
};
