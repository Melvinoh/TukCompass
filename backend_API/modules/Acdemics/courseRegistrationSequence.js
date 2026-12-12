import { DataTypes } from "sequelize";
import { sequelize } from "../../config/sequelizeDB.js";

export const CourseRegistrationSequence = sequelize.define(
  "course_registration_sequences",
  {
    courseID: {
      type: DataTypes.STRING(30),
      primaryKey: true,
      allowNull: false,
      references: {
        model: "course_tb",
        key: "courseID",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    registrationPrefix: {
      type: DataTypes.STRING(9),
      allowNull: false,
    },

    lastNumber: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },

    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },

    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "course_registration_sequences",
    timestamps: false,
    freezeTableName: true,
  }
);
