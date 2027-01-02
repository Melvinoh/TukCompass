import { sequelize } from "../../config/sequelizeDB.js";
import { DataTypes } from "sequelize";
import { Chats } from "./chats.js";
import { Class } from "../Acdemics/class.js";

export const ClassChatGroup = sequelize.define(
    "classChatGroups_tb",
    {
        groupID: {
            type: DataTypes.STRING(45),
            primaryKey: true,
            allowNull: false,
            defaultValue: DataTypes.UUIDV4
        },

        classID: {
            type: DataTypes.STRING(30),
            allowNull: false,
            unique: true,
            references: {
                model: Class,
                key: "classID"
            },
            onUpdate: "CASCADE",
            onDelete: "CASCADE"
        },

        chatID: {
            type: DataTypes.STRING(45),
            allowNull: false,
            unique: true,
            references: {
                model: Chats,
                key: "chatID"
            },
            onUpdate: "CASCADE",
            onDelete: "CASCADE"
        },

        createdAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        }
    },
    {
        indexes: [
            {
                unique: true,
                fields: ["classID"]
            },
            {
                unique: true,
                fields: ["chatID"]
            }
        ]
    }
);