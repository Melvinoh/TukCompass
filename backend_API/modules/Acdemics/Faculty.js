import { sequelize } from "../../config/sequelizeDB.js";
import { User } from "../Users.js";
import { DataTypes } from "sequelize";

export const Faculty = sequelize.define("faculty_tb", {
  facultyID: {
    type: DataTypes.STRING(30),
    primaryKey: true,
  },

  facultyName: {
    type: DataTypes.STRING(50),
  },

  registrationPrefix: {
    type: DataTypes.STRING(3),
    allowNull: false,
    defaultValue: "X",
  },

  deanID: {
    type: DataTypes.STRING(30),
    references: {
      model: User,
      key: "userID",
    },
  },
});
