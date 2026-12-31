import { sequelize } from "../../config/sequelizeDB.js";
import { DataTypes } from "sequelize";
import { User } from "../Users.js";
import { School } from "./schools.js";

export const Lecturer = sequelize.define("lecturers_tb", {
  lecturerID: {
    type: DataTypes.STRING(30),
    primaryKey: true,
    allowNull: false,
    references: {
      model: User,
      key: "userID",
    },
  },

  schoolID: {
    type: DataTypes.STRING(30),
    allowNull: false,
    references: {
      model: School,
      key: "schoolID",
    },
  },

  // Temporary legacy field.
  // It will be removed after existing records are migrated.
  departmentID: {
    type: DataTypes.STRING(30),
    allowNull: true,
    references: {
      model: "department_tb",
      key: "departmentID",
    },
  },
});
