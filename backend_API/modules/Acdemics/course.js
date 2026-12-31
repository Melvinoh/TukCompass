import { sequelize } from "../../config/sequelizeDB.js";
import { DataTypes } from "sequelize";
import { School } from "./schools.js";
import { Department } from "./department.js";

export const Course = sequelize.define("course_tb", {
    courseID: {
        type: DataTypes.STRING(30),
        primaryKey: true,
        allowNull: false
    },

    courseName: {
        type: DataTypes.STRING(100),
        allowNull: false
    },

    registrationCode: {
        type: DataTypes.STRING(3),
        allowNull: false,
        defaultValue: "XX"
    },

    schoolID: {
        type: DataTypes.STRING(30),
        allowNull: false,
        references: {
            model: School,
            key: "schoolID"
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
    },

    departmentID: {
        type: DataTypes.STRING(30),
        allowNull: false,
        references: {
            model: Department,
            key: "departmentID"
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
    }
});