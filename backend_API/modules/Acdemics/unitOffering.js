import { sequelize } from "../../config/sequelizeDB.js";
import { DataTypes } from "sequelize";
import { Lecturer } from "./lecturers.js";
import { Unit } from "./units.js";

export const UnitOffering = sequelize.define(
    "unitOffering_tb",
    {
        unitOfferingID: {
            type: DataTypes.STRING(40),
            primaryKey: true,
            allowNull: false,
            defaultValue: DataTypes.UUIDV4
        },

        lecturerID: {
            type: DataTypes.STRING(30),
            allowNull: false,
            references: {
                model: Lecturer,
                key: "lecturerID"
            }
        },

        unitID: {
            type: DataTypes.STRING(30),
            allowNull: false,
            references: {
                model: Unit,
                key: "unitID"
            }
        },

        academicYear: {
            type: DataTypes.STRING(10),
            allowNull: false
        },

        year: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        sem: {
            type: DataTypes.INTEGER,
            allowNull: false
        }
    },
    {
        indexes: [
            {
                unique: true,
                fields: [
                    "lecturerID",
                    "unitID",
                    "academicYear",
                    "year",
                    "sem"
                ]
            }
        ]
    }
);
