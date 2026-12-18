import { sequelize } from "../../config/sequelizeDB.js";
import { DataTypes } from "sequelize";

export const TimetableConfig = sequelize.define(
    "timetable_config_tb",
    {
        configID: {
            type: DataTypes.STRING(40),
            primaryKey: true,
            allowNull: false,
            defaultValue: DataTypes.UUIDV4
        },

        academicYear: {
            type: DataTypes.STRING(20),
            allowNull: false
        },

        // GLOBAL or SCHOOL:<schoolID>
        scopeKey: {
            type: DataTypes.STRING(60),
            allowNull: false
        },

        schoolID: {
            type: DataTypes.STRING(30),
            allowNull: true
        },

        workingDays: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday"
            ]
        },

        openingTime: {
            type: DataTypes.STRING(5),
            allowNull: false,
            defaultValue: "07:00"
        },

        closingTime: {
            type: DataTypes.STRING(5),
            allowNull: false,
            defaultValue: "18:00"
        },

        gridInterval: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 30
        },

        breaks: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [
                {
                    label: "Lunch Break",
                    startTime: "13:00",
                    endTime: "14:00"
                }
            ]
        },

        periodPresets: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: []
        },

        createdAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        },

        updatedAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        }
    },
    {
        indexes: [
            {
                unique: true,
                fields: ["academicYear", "scopeKey"]
            }
        ]
    }
);
