import { Op } from "sequelize";

import { User } from "../../modules/Users.js";

import {
    assertCanMessage
} from "../../middlewares/chatService.js";

export const searchChatDirectory = async (req, res) => {
    try {
        const search = String(req.query.search || "").trim();

        if (search.length < 2) {
            return res.status(400).json({
                message: "Enter at least two characters to search."
            });
        }

        const users = await User.findAll({
            where: {
                userID: { [Op.ne]: req.user.userID },
                status: "active",
                role: {
                    [Op.in]: ["student", "lecturer", "admin"]
                },
                [Op.or]: [
                    { fname: { [Op.like]: `%${search}%` } },
                    { sname: { [Op.like]: `%${search}%` } },
                    { userID: { [Op.like]: `%${search}%` } }
                ]
            },
            attributes: [
                "userID",
                "fname",
                "sname",
                "role",
                "profileUrl"
            ],
            limit: 60,
            order: [
                ["fname", "ASC"],
                ["sname", "ASC"]
            ]
        });

        const contacts = [];

        for (const user of users) {
            try {
                await assertCanMessage(
                    req.user.userID,
                    user.userID
                );

                contacts.push({
                    userID: user.userID,
                    name: `${user.fname} ${user.sname}`,
                    role: user.role,
                    profileUrl: user.profileUrl || null
                });
            } catch {
                // Exclude users the requester cannot contact.
            }
        }

        return res.status(200).json({
            count: contacts.length,
            contacts
        });
    } catch (error) {
        console.error("Search chat directory:", error);

        return res.status(500).json({
            message: "Failed to search the communication directory."
        });
    }
};