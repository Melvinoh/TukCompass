import { Op } from "sequelize";
import { sequelize } from "../../config/sequelizeDB.js";

import { Unit } from "../../modules/Acdemics/units.js";
import { Course } from "../../modules/Acdemics/course.js";
import { CourseUnit } from "../../modules/Acdemics/courseUnit.js";
import { Student } from "../../modules/Acdemics/students.js";

//  payload  supported: { courseID, units: [{ unitID, unitName, Year, Sem }] }

export const addCurriculum = async (req, res) => {
  
    let transaction;

    try {
        const { courseID, units } = req.body;

        if (!courseID || !Array.isArray(units) || !units.length) {
            return res.status(400).json({
                message: "courseID and atleast one unit is required."
            });
        }

        transaction = await sequelize.transaction();

        const course = await Course.findByPk(courseID, { transaction });

        if (!course) {
            throw new Error("course does not exist.");
        }

        const processed = [];

        for (const item of units) {
            const unitID = String(item.unitID || "").trim();
            const unitName = String(item.unitName || "").trim();
            const year = Number(item.year ?? item.Year);
            const sem = Number(item.sem ?? item.Sem);

            if (!unitID || !unitName) {
                throw new Error(
                    "Every curriculum unit must have a unitID and unitName."
                );
            }

            if (!Number.isInteger(year) || year < 1) {
                throw new Error(`Invalid study year for unit ${unitName}.`);
            }

            if (![1, 2, 3].includes(sem)) {
                throw new Error(
                    `Invalid semester for unit ${unitName}. Semester must be 1, 2 or 3.`
                );
            }

            let unit = await Unit.findByPk(unitID, { transaction });

            if (!unit) {
                unit = await Unit.create({
                    unitID,
                    unitName,
                    unitDescription: item.unitDescription || null
                }, { transaction });
            }

            const [courseUnit, created] = await CourseUnit.findOrCreate({
                where: {
                    courseID,
                    unitID,
                    year,
                    sem
                },
                defaults: {
                    courseID,
                    unitID,
                    year,
                    sem
                },
                transaction
            });

            processed.push({
                courseUnit,
                unit,
                created
            });
        }

        await transaction.commit();

        return res.status(201).json({
            message: "Course curriculum saved successfully.",
            courseID,
            units: processed.map(item => item.unit),
            curriculum: processed.map(item => item.courseUnit)
        });
    } catch (error) {
        if (transaction && !transaction.finished) {
            await transaction.rollback();
        }

        console.error("Add curriculum error:", error);

        return res.status(400).json({
            message: error.message || "Failed to save course curriculum."
        });
    }
};

// GET CURRICULUM FOR A SELECTED COURSE

export const getCourseCurriculum = async (req, res) => {
    try {
        const { courseID } = req.params;

        const course = await Course.findByPk(courseID);

        if (!course) {
            return res.status(404).json({
                message: "Course not found."
            });
        }

        const courseUnits = await CourseUnit.findAll({
            where: { courseID },
            include: [
                {
                    model: Unit,
                    attributes: [
                        "unitID",
                        "unitName",
                        "unitDescription"
                    ]
                }
            ],
            order: [
                ["year", "ASC"],
                ["sem", "ASC"]
            ]
        });

        return res.status(200).json({
            courseID,
            courseName: course.courseName,
            count: courseUnits.length,
            curriculum: courseUnits
        });
    } catch (error) {
        console.error("Get course curriculum error:", error);

        return res.status(500).json({
            message: "Failed to retrieve course curriculum."
        });
    }
};

// GET ONE CURRICULUM ENTRY

export const getCurriculumEntry = async (req, res) => {
    try {
        const entry = await CourseUnit.findByPk(
            req.params.courseUnitID,
            {
                include: [
                    {
                        model: Unit,
                        attributes: [
                            "unitID",
                            "unitName",
                            "unitDescription"
                        ]
                    },
                    {
                        model: Course,
                        attributes: ["courseID", "courseName"]
                    }
                ]
            }
        );

        if (!entry) {
            return res.status(404).json({
                message: "Curriculum entry not found."
            });
        }

        return res.status(200).json({ curriculum: entry });
    } catch (error) {
        console.error("Get curriculum entry error:", error);

        return res.status(500).json({
            message: "Failed to retrieve curriculum entry."
        });
    }
};

// UPDATE A CURRICULUM ENTRY

export const updateCurriculumEntry = async (req, res) => {
    try {
        const entry = await CourseUnit.findByPk(
            req.params.courseUnitID
        );

        if (!entry) {
            return res.status(404).json({
                message: "Curriculum entry not found."
            });
        }

        const year = Number(req.body.year ?? entry.year);
        const sem = Number(req.body.sem ?? entry.sem);
        const unitID = req.body.unitID ?? entry.unitID;

        if (!Number.isInteger(year) || year < 1) {
            return res.status(400).json({
                message: "A valid study year is required."
            });
        }

        if (![1, 2, 3].includes(sem)) {
            return res.status(400).json({
                message: "Semester must be 1, 2 or 3."
            });
        }

        const unit = await Unit.findByPk(unitID);

        if (!unit) {
            return res.status(404).json({
                message: "The selected unit does not exist."
            });
        }

        const duplicate = await CourseUnit.findOne({
            where: {
                courseID: entry.courseID,
                unitID,
                year,
                sem,
                courseUnitID: {
                    [Op.ne]: entry.courseUnitID
                }
            }
        });

        if (duplicate) {
            return res.status(409).json({
                message:
                    "This unit is already registered for this course, year and semester."
            });
        }

        await entry.update({
            unitID,
            year,
            sem
        });

        const updated = await CourseUnit.findByPk(
            entry.courseUnitID,
            {
                include: [{ model: Unit }]
            }
        );

        return res.status(200).json({
            message: "Curriculum entry updated successfully.",
            curriculum: updated
        });
    } catch (error) {
        console.error("Update curriculum error:", error);

        return res.status(500).json({
            message: "Failed to update curriculum entry."
        });
    }
};

// DELETE ONE CURRICULUM ENTRY

export const deleteCurriculumEntry = async (req, res) => {
    try {
        const entry = await CourseUnit.findByPk(
            req.params.courseUnitID
        );

        if (!entry) {
            return res.status(404).json({
                message: "Curriculum entry not found."
            });
        }

        await entry.destroy();

        return res.status(200).json({
            message: "Curriculum entry deleted successfully."
        });
    } catch (error) {
        console.error("Delete curriculum error:", error);

        return res.status(500).json({
            message: "Failed to delete curriculum entry."
        });
    }
};

//  get student course curriculum

export const fetchUserCourseUnits = async (req, res) => {
  
    try {
        let courseID = req.query.courseID;

        if (req.user.role === "student") {
            const student = await Student.findByPk(req.user.userID);

            if (!student || !student.courseID) {
                return res.status(404).json({
                    message: "Student or student's course was not found."
                });
            }

            courseID = student.courseID;
        }

        if (!courseID) {
            return res.status(400).json({
                message: "courseID is required."
            });
        }

        const course = await Course.findByPk(courseID);

        if (!course) {
            return res.status(404).json({
                message: "Course not found."
            });
        }

        const courseUnits = await CourseUnit.findAll({
            where: { courseID },
            include: [
                {
                    model: Unit,
                    attributes: [
                        "unitID",
                        "unitName",
                        "unitDescription"
                    ]
                }
            ],
            attributes: [
                "courseUnitID",
                "courseID",
                "unitID",
                "year",
                "sem"
            ],
            order: [
                ["year", "ASC"],
                ["sem", "ASC"]
            ]
        });

        const groupedMap = {};

        for (const item of courseUnits) {
            const year = Number(item.year);
            const sem = Number(item.sem);

            if (!groupedMap[year]) {
                groupedMap[year] = {};
            }

            if (!groupedMap[year][sem]) {
                groupedMap[year][sem] = [];
            }

            groupedMap[year][sem].push({
                courseUnitID: item.courseUnitID,
                unitID: item.unitID,
                unitName: item.units_tb?.unitName || null,
                unitDescription:
                    item.units_tb?.unitDescription || null
            });
        }

        const grouped = Object.keys(groupedMap)
            .map(Number)
            .sort((a, b) => a - b)
            .map(year => ({
                year,
                semesters: Object.keys(groupedMap[year])
                    .map(Number)
                    .sort((a, b) => a - b)
                    .map(sem => ({
                        sem,
                        units: groupedMap[year][sem]
                    }))
            }));

        return res.status(200).json({
            courseID,
            courseName: course.courseName,
            count: courseUnits.length,
            grouped
        });
    } catch (error) {
        console.error("Fetch course units error:", error);

        return res.status(500).json({
            message: "Failed to fetch course curriculum."
        });
    }
};
