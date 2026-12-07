import { sequelize } from "../../config/sequelizeDB.js";
import { Faculty } from "../../modules/Acdemics/Faculty.js";
import { School } from "../../modules/Acdemics/schools.js";
import { Department } from "../../modules/Acdemics/department.js";

export const adminPanel = async (req, res) => {
    const {facultyID,facultyName,deanID,schools } = req.body;

    // Validate faculty details
    if (
        !facultyID ||
        !facultyName ||
        !Array.isArray(schools) ||
        schools.length === 0
    ) {
        return res.status(400).json({
            message: "Faculty ID, faculty name and at least one school are required"
        });
    }

    // Validate all nested school and department details
    for (const school of schools) {
        if (
            !school.schoolID ||
            !school.schoolName ||
            !Array.isArray(school.departments) ||
            school.departments.length === 0
        ) {
            return res.status(400).json({
                message: "Every school must have an ID, name and at least one department"
            });
        }

        for (const department of school.departments) {
            if (!department.departmentID || !department.departmentName) {
                return res.status(400).json({
                    message: "Every department must have an ID and name"
                });
            }
        }
    }

    try {
        const result = await sequelize.transaction(async (transaction) => {

            // Create faculty
            const newFaculty = await Faculty.create({
                facultyID: String(facultyID).trim().toUpperCase(),
                facultyName: String(facultyName).trim(),
                deanID: deanID ? String(deanID).trim().toUpperCase() : null
            }, { transaction });

            let schoolsCreated = 0;
            let departmentsCreated = 0;

            // Create schools and their departments
            for (const school of schools) {

                const newSchool = await School.create({
                    schoolID: String(school.schoolID).trim().toUpperCase(),
                    schoolName: String(school.schoolName).trim(),
                    facultyID: newFaculty.facultyID,
                    schoolHeadID: school.schoolHeadID
                        ? String(school.schoolHeadID).trim().toUpperCase()
                        : null
                }, { transaction });

                schoolsCreated++;

                for (const department of school.departments) {

                    await Department.create({
                        departmentID: String(department.departmentID)
                            .trim()
                            .toUpperCase(),

                        departmentName: String(department.departmentName).trim(),

                        schoolID: newSchool.schoolID,

                        departmentHeadID: department.departmentHeadID
                            ? String(department.departmentHeadID).trim().toUpperCase()
                            : null

                    }, { transaction });

                    departmentsCreated++;
                }
            }

            return {
                facultyID: newFaculty.facultyID,
                facultyName: newFaculty.facultyName,
                schoolsCreated,
                departmentsCreated
            };
        });

        return res.status(201).json({
            message: "Faculty, schools and departments created successfully",
            data: result
        });

    } catch (error) {
        console.error("Academic structure creation error:", error);

        if (
            error.name === "SequelizeUniqueConstraintError" ||
            error.name === "SequelizeForeignKeyConstraintError"
        ) {
            return res.status(409).json({
                message: "A record already exists or a referenced user does not exist",
                error: error.message
            });
        }

        return res.status(500).json({
            message: "Could not create academic structure",
            error: error.message
        });
    }
};

