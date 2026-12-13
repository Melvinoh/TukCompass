import { sequelize } from "../../config/sequelizeDB.js";
import { DataTypes } from "sequelize";
import { Schedule } from "./schedule.js";
import { Course } from "./course.js";

export const ScheduleCourse = sequelize.define(
    "scheduleCourse_tb",
    {
        scheduleCourseID: {
            type: DataTypes.STRING(40),
            primaryKey: true,
            allowNull: false,
            defaultValue: DataTypes.UUIDV4
        },

        courseID: {
            type: DataTypes.STRING(30),
            allowNull: false,
            references: {
                model: Course,
                key: "courseID"
            }
        },

        scheduleID: {
            type: DataTypes.STRING(30),
            allowNull: false,
            references: {
                model: Schedule,
                key: "scheduleID"
            }
        }
    }
);
