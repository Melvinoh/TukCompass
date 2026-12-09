
// backend_API/controllers/academics/timetableController.js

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

const FIXED_SLOTS = [
    { startTime: "07:00", endTime: "09:00" },
    { startTime: "09:00", endTime: "11:00" },
    { startTime: "11:00", endTime: "13:00" },
    { startTime: "14:00", endTime: "16:00" },
    { startTime: "16:00", endTime: "18:00" }
];

const WEEK_DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday"
];

const capitalizeDay = (day = "") =>
    day.charAt(0).toUpperCase() + day.slice(1).toLowerCase();

const formatTime = (time = "") => {
    const [hours = "00", minutes = "00"] = String(time).split(":");

    return `${hours.padStart(2, "0")}:${minutes.padStart(2, "0")}`;
};

const createEmptyTimetable = () =>
    FIXED_SLOTS.map(slot => ({
        startTime: slot.startTime,
        endTime: slot.endTime,
        key: `${slot.startTime}-${slot.endTime}`,
        sessions: {
            Monday: null,
            Tuesday: null,
            Wednesday: null,
            Thursday: null,
            Friday: null
        }
    }));

const transformToFixedTimetable = (sessions) => {
    const timetable = createEmptyTimetable();

    for (const session of sessions) {
        const day = capitalizeDay(session.day);
        const startTime = formatTime(session.startTime);
        const endTime = formatTime(session.endTime);

        if (!WEEK_DAYS.includes(day)) continue;

        const slot = timetable.find(
            item =>
                item.startTime === startTime &&
                item.endTime === endTime
        );

        if (!slot) continue;

        // Keep multiple sessions in the same timetable cell
        // instead of silently replacing an earlier session.
        const existing = slot.sessions[day];

        const formattedSession = {
            unitName: session.unitName,
            unitID: session.unitID,
            unitOfferingID: session.unitOfferingID,
            lecturerName: session.lecturerName,
            lecturerProfile: session.lecturerProfile || null,
            courseName: session.courseName || null,
            mode: session.mode || "online"
        };

        if (!existing) {
            slot.sessions[day] = formattedSession;
        } else if (Array.isArray(existing)) {
            existing.push(formattedSession);
        } else {
            slot.sessions[day] = [
                existing,
                formattedSession
            ];
        }
    }

    return timetable;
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

// STUDENT TIMETABLE
export const getStudentsTimetable = async (req, res) => {
    try {
        const student = await Student.findByPk(req.user.userID, {
            include: [
                { model: Class },
                { model: Course }
            ]
        });

        if (!student) {
            return res.status(404).json({
                message: "Student record not found."
            });
        }

        const studentClass = student.class_tb;
        const courseID = student.courseID || student.course_tb?.courseID;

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
            ],
            order: [
                ["scheduleID", "ASC"]
            ]
        });

        const sessions = [];

        for (const row of scheduleRows) {
            const schedule = row.schedule_tb;
            const offering = schedule?.unitOffering_tb;

            if (!schedule || !offering || !offering.units_tb) {
                continue;
            }

            const lecturerDetails = getLecturerDetails(
                offering.lecturers_tb
            );

            sessions.push({
                day: schedule.day,
                startTime: schedule.startTime,
                endTime: schedule.endTime,
                unitName: offering.units_tb.unitName,
                unitID: offering.units_tb.unitID,
                unitOfferingID: offering.unitOfferingID,
                lecturerName: lecturerDetails.lecturerName,
                lecturerProfile: lecturerDetails.lecturerProfile,
                courseName: student.course_tb?.courseName || null,
                mode: schedule.mode
            });
        }

        return res.status(200).json({
            academicYear,
            year: Year,
            semester: semister,
            timetable: transformToFixedTimetable(sessions)
        });
    } catch (error) {
        console.error("Get student timetable error:", error);

        return res.status(500).json({
            message: "Failed to retrieve student timetable.",
            error: error.message
        });
    }
};

// LECTURER TIMETABLE
export const getLecturerTimetable = async (req, res) => {
    try {
        // lecturerID is the same user ID according to your model.
        const lecturerID = req.user.userID;

        const lecturer = await Lecturer.findByPk(lecturerID, {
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
        });

        if (!lecturer) {
            return res.status(404).json({
                message: "Lecturer record not found."
            });
        }

        const offerings = await UnitOffering.findAll({
            where: { lecturerID },
            include: [
                {
                    model: Unit,
                    attributes: [
                        "unitID",
                        "unitName"
                    ]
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
                                    attributes: [
                                        "courseID",
                                        "courseName"
                                    ]
                                }
                            ]
                        }
                    ]
                }
            ],
            order: [
                ["academicYear", "DESC"],
                ["year", "ASC"],
                ["sem", "ASC"]
            ]
        });

        const sessions = [];

        for (const offering of offerings) {
            const unit = offering.units_tb;
            const lecturerDetails = getLecturerDetails(
                offering.lecturers_tb
            );

            const schedules = offering.schedule_tbs || [];

            for (const schedule of schedules) {
                const courseNames = [
                    ...new Set(
                        (schedule.scheduleCourse_tbs || [])
                            .map(item => item.course_tb?.courseName)
                            .filter(Boolean)
                    )
                ];

                sessions.push({
                    day: schedule.day,
                    startTime: schedule.startTime,
                    endTime: schedule.endTime,
                    unitName: unit?.unitName || "Unit",
                    unitID: unit?.unitID || offering.unitID,
                    unitOfferingID: offering.unitOfferingID,
                    lecturerName: lecturerDetails.lecturerName,
                    lecturerProfile: lecturerDetails.lecturerProfile,
                    courseName: courseNames.join(", ") || null,
                    mode: schedule.mode
                });
            }
        }

        return res.status(200).json({
            timetable: transformToFixedTimetable(sessions)
        });
    } catch (error) {
        console.error("Get lecturer timetable error:", error);

        return res.status(500).json({
            message: "Failed to retrieve lecturer timetable.",
            error: error.message
        });
    }
};
