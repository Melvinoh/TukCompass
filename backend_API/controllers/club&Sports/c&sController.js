import { randomUUID } from "crypto";
import { Op } from "sequelize";

import { ClubSports } from "../../modules/club&sport/c&s.js";
import { CS_Members } from "../../modules/club&sport/c&sMembers.js";
import { CS_Posts } from "../../modules/club&sport/c&sPosts.js";
import { Posts } from "../../modules/club&sport/post.js";
import { User } from "../../modules/Users.js";

import { cloudinary } from "../../config/cloudinary.js";

const clean = (value) => String(value ?? "").trim();

const validType = (type) =>
    type === "clubs" || type === "sports";

const createClubSportID = () =>
    `CS-${randomUUID()}`;

const uploadImage = async (file, folder) => {
    if (!file) return null;

    const result = await cloudinary.uploader.upload(file.path, {
        resource_type: "image",
        folder,
        public_id: `${Date.now()}-${randomUUID()}`
    });

    return result.secure_url;
};

const uploadClubSportImages = async (files = {}) => {
    const profileFile = files.profile?.[0];
    const coverFile = files.cover?.[0];

    const [profileURL, coverURL] = await Promise.all([
        uploadImage(profileFile, "TukCompass/club-sports/profile"),
        uploadImage(coverFile, "TukCompass/club-sports/cover")
    ]);

    return { profileURL, coverURL };
};

const sendAdminError = (res, error, action) => {
    console.error(`${action} error:`, error);

    if (error.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({
            success: false,
            message: "A club or sport with these details already exists."
        });
    }

    if (error.name === "SequelizeForeignKeyConstraintError") {
        return res.status(409).json({
            success: false,
            message: "The selected patron is invalid or this record is still linked to other records."
        });
    }

    return res.status(500).json({
        success: false,
        message: `${action} failed.`,
        error: error.message
    });
};


export const adminGetClubSports = async (req, res) => {
    try {
        const requestedLimit = Number.parseInt(req.query.limit, 10);
        const requestedPage = Number.parseInt(req.query.page, 10);

        const limit = Math.min(
            Math.max(Number.isNaN(requestedLimit) ? 10 : requestedLimit, 1),
            100
        );

        const page = Math.max(
            Number.isNaN(requestedPage) ? 1 : requestedPage,
            1
        );

        const offset = (page - 1) * limit;
        const where = {};

        const type = clean(req.query.type).toLowerCase();
        const search = clean(req.query.search);

        if (type && type !== "all") {
            if (!validType(type)) {
                return res.status(400).json({
                    success: false,
                    message: "Type must be clubs or sports."
                });
            }

            where.type = type;
        }

        if (search) {
            where[Op.or] = [
                { clubSportsID: { [Op.like]: `%${search}%` } },
                { name: { [Op.like]: `%${search}%` } },
                { description: { [Op.like]: `%${search}%` } },
                { patron: { [Op.like]: `%${search}%` } }
            ];
        }

        const result = await ClubSports.findAndCountAll({
            where,
            limit,
            offset,
            order: [["name", "ASC"]]
        });

        const data = await Promise.all(
            result.rows.map(async (record) => {
                const item = record.toJSON();

                item.memberCount = await CS_Members.count({
                    where: {
                        clubSportID: item.clubSportsID
                    }
                });

                return item;
            })
        );

        const [clubsCount, sportsCount] = await Promise.all([
            ClubSports.count({ where: { type: "clubs" } }),
            ClubSports.count({ where: { type: "sports" } })
        ]);

        return res.status(200).json({
            success: true,
            data,
            summary: {
                total: result.count,
                clubs: clubsCount,
                sports: sportsCount
            },
            pagination: {
                page,
                limit,
                total: result.count,
                totalPages: Math.max(1, Math.ceil(result.count / limit))
            }
        });
    } catch (error) {
        return sendAdminError(res, error, "Fetch clubs and sports");
    }
};

export const adminGetPatrons = async (req, res) => {
    try {
        const patrons = await User.findAll({
            where: {
                role: {
                    [Op.in]: ["admin", "lecturer"]
                },
                status: "active"
            },
            attributes: ["userID", "fname", "sname", "email", "role"],
            order: [
                ["fname", "ASC"],
                ["sname", "ASC"]
            ]
        });

        return res.status(200).json({
            success: true,
            data: patrons
        });
    } catch (error) {
        return sendAdminError(res, error, "Fetch patrons");
    }
};


export const adminCreateClubSport = async (req, res) => {
    const name = clean(req.body.name);
    const type = clean(req.body.type).toLowerCase();
    const description = clean(req.body.description);
    const patron = clean(req.body.patron) || null;

    if (!name) {
        return res.status(400).json({
            success: false,
            message: "Name is required."
        });
    }

    if (name.length > 30) {
        return res.status(400).json({
            success: false,
            message: "Name cannot exceed 30 characters."
        });
    }

    if (!validType(type)) {
        return res.status(400).json({
            success: false,
            message: "Select either clubs or sports."
        });
    }

    try {
        if (patron) {
            const patronExists = await User.findOne({
                where: {
                    userID: patron,
                    role: {
                        [Op.in]: ["admin", "lecturer"]
                    },
                    status: "active"
                }
            });

            if (!patronExists) {
                return res.status(400).json({
                    success: false,
                    message: "The selected patron is not an active administrator or lecturer."
                });
            }
        }

        const { profileURL, coverURL } =
            await uploadClubSportImages(req.files);

        const record = await ClubSports.create({
            clubSportsID: createClubSportID(),
            name,
            type,
            description: description || null,
            patron,
            profileURL,
            coverURL
        });

        return res.status(201).json({
            success: true,
            message: `${type === "clubs" ? "Club" : "Sport"} created successfully.`,
            data: {
                ...record.toJSON(),
                memberCount: 0
            }
        });
    } catch (error) {
        return sendAdminError(res, error, "Create club or sport");
    }
};


export const adminUpdateClubSport = async (req, res) => {
    const id = clean(req.params.id);

    try {
        const record = await ClubSports.findByPk(id);

        if (!record) {
            return res.status(404).json({
                success: false,
                message: "Club or sport not found."
            });
        }

        const changes = {};

        if (req.body.name !== undefined) {
            const name = clean(req.body.name);

            if (!name || name.length > 30) {
                return res.status(400).json({
                    success: false,
                    message: "Name is required and cannot exceed 30 characters."
                });
            }

            changes.name = name;
        }

        if (req.body.type !== undefined) {
            const type = clean(req.body.type).toLowerCase();

            if (!validType(type)) {
                return res.status(400).json({
                    success: false,
                    message: "Type must be clubs or sports."
                });
            }

            changes.type = type;
        }

        if (req.body.description !== undefined) {
            changes.description = clean(req.body.description) || null;
        }

        if (req.body.patron !== undefined) {
            const patron = clean(req.body.patron) || null;

            if (patron) {
                const patronExists = await User.findOne({
                    where: {
                        userID: patron,
                        role: {
                            [Op.in]: ["admin", "lecturer"]
                        },
                        status: "active"
                    }
                });

                if (!patronExists) {
                    return res.status(400).json({
                        success: false,
                        message: "The selected patron is not an active administrator or lecturer."
                    });
                }
            }

            changes.patron = patron;
        }

        const { profileURL, coverURL } =
            await uploadClubSportImages(req.files);

        if (profileURL) changes.profileURL = profileURL;
        if (coverURL) changes.coverURL = coverURL;

        await record.update(changes);

        const memberCount = await CS_Members.count({
            where: { clubSportID: record.clubSportsID }
        });

        return res.status(200).json({
            success: true,
            message: "Club or sport updated successfully.",
            data: {
                ...record.toJSON(),
                memberCount
            }
        });
    } catch (error) {
        return sendAdminError(res, error, "Update club or sport");
    }
};


export const adminGetClubSportMembers = async (req, res) => {
    try {
        const id = clean(req.params.id);

        const record = await ClubSports.findByPk(id);

        if (!record) {
            return res.status(404).json({
                success: false,
                message: "Club or sport not found."
            });
        }

        const members = await CS_Members.findAll({
            where: {
                // Use the relationship table's clubSportID column.
                clubSportID: id
            },
            attributes: ["csMemberID", "clubSportID", "userID"],
            include: [
                {
                    model: User,
                    as: "user",
                    attributes: [
                        "userID",
                        "fname",
                        "sname",
                        "email",
                        "role",
                        "profileUrl"
                    ]
                }
            ],
            order: [["csMemberID", "DESC"]]
        });

        return res.status(200).json({
            success: true,
            clubSport: record,
            data: members,
            total: members.length
        });
    } catch (error) {
        return sendAdminError(res, error, "Fetch club or sport members");
    }
};


export const adminDeleteClubSport = async (req, res) => {
    try {
        const id = clean(req.params.id);

        const record = await ClubSports.findByPk(id);

        if (!record) {
            return res.status(404).json({
                success: false,
                message: "Club or sport not found."
            });
        }

        const [memberCount, postCount] = await Promise.all([
            CS_Members.count({
                where: { clubSportID: id }
            }),
            CS_Posts.count({
                where: { clubSportID: id }
            })
        ]);

        if (memberCount > 0 || postCount > 0) {
            return res.status(409).json({
                success: false,
                message: "This record still has members or posts. Remove or reassign those linked records before deleting it.",
                memberCount,
                postCount
            });
        }

        await record.destroy();

        return res.status(200).json({
            success: true,
            message: "Club or sport deleted successfully."
        });
    } catch (error) {
        return sendAdminError(res, error, "Delete club or sport");
    }
};


export const creatClubSport = async (req, res) => {
    try {
        const name = clean(req.body.name);
        const type = clean(req.body.type).toLowerCase();

        if (!name || !validType(type)) {
            return res.status(400).json({
                message: "A name and valid type are required."
            });
        }

        const { profileURL, coverURL } =
            await uploadClubSportImages(req.files);

        const newClubSport = await ClubSports.create({
            clubSportsID: createClubSportID(),
            name,
            type,
            profileURL,
            coverURL,
            description: clean(req.body.description) || null,
            patron: clean(req.body.patron) || null
        });

        return res.status(201).json({
            message: "Created successfully",
            clubSport: newClubSport
        });
    } catch (error) {
        console.error("Create club or sport error:", error);

        return res.status(500).json({
            message: "Could not create club or sport",
            error: error.message
        });
    }
};

export const getClubSportID = async (req, res) => {
    try {
        const response = await ClubSports.findByPk(req.params.id);

        if (!response) {
            return res.status(404).json({
                message: "Club or sport not found"
            });
        }

        return res.status(200).json({
            message: "Fetch successful",
            clubSport: response
        });
    } catch (error) {
        console.error("Fetch club or sport error:", error);

        return res.status(500).json({
            message: "Could not fetch data",
            error: error.message
        });
    }
};

export const updateClubSport = async (req, res) => {
    try {
        const record = await ClubSports.findByPk(req.params.id);

        if (!record) {
            return res.status(404).json({
                message: "Club or sport not found"
            });
        }

        const changes = {};

        if (req.body.name !== undefined) {
            changes.name = clean(req.body.name);
        }

        if (req.body.type !== undefined) {
            const type = clean(req.body.type).toLowerCase();

            if (!validType(type)) {
                return res.status(400).json({
                    message: "Type must be clubs or sports."
                });
            }

            changes.type = type;
        }

        if (req.body.description !== undefined) {
            changes.description = clean(req.body.description);
        }

        if (req.body.patron !== undefined) {
            changes.patron = clean(req.body.patron) || null;
        }

        const { profileURL, coverURL } =
            await uploadClubSportImages(req.files);

        if (profileURL) changes.profileURL = profileURL;
        if (coverURL) changes.coverURL = coverURL;

        // The clubs/sports table primary key is clubSportsID.
        await record.update(changes);

        return res.status(200).json({
            message: "Update successful",
            clubSport: record
        });
    } catch (error) {
        console.error("Update club or sport error:", error);

        return res.status(500).json({
            message: "Could not update club or sport",
            error: error.message
        });
    }
};

export const enrollClubSport = async (req, res) => {
    const clubSportID = clean(req.body.clubSportID);
    const userID = req.user.userID;

    if (!clubSportID) {
        return res.status(400).json({
            message: "Club or sport ID is required."
        });
    }

    try {
        const record = await ClubSports.findByPk(clubSportID);

        if (!record) {
            return res.status(404).json({
                message: "Club or sport not found."
            });
        }

        const existingEnrollment = await CS_Members.findOne({
            where: {
                userID,
                clubSportID
            }
        });

        if (existingEnrollment) {
            return res.status(409).json({
                message: "You are already a member."
            });
        }

        await CS_Members.create({
            userID,
            clubSportID
        });

        return res.status(201).json({
            message: "Enrolled successfully"
        });
    } catch (error) {
        console.error("Error enrolling in club/sport:", error);

        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
};

export const myclubs = async (req, res) => {
    const userID = req.user.userID;

    try {
        const clubs = await CS_Members.findAll({
            where: { userID },
            attributes: ["clubSportID"],
            include: [
                {
                    model: ClubSports,
                    as: "clubSport",
                    attributes: [
                        "clubSportsID",
                        "name",
                        "type",
                        "profileURL",
                        "coverURL"
                    ]
                }
            ]
        });

        return res.status(200).json({
            message: "Clubs fetched successfully",
            clubSports: clubs
                .map((item) => item.clubSport)
                .filter(Boolean)
        });
    } catch (error) {
        console.error("Error fetching user's clubs:", error);

        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
};

export const getMembers = async (req, res) => {
    try {
        const members = await CS_Members.findAll({
            where: {
                clubSportID: req.params.id
            },
            attributes: ["userID", "clubSportID"],
            include: [
                {
                    model: User,
                    as: "user",
                    attributes: ["profileUrl", "fname", "sname"]
                }
            ]
        });

        return res.status(200).json(members);
    } catch (error) {
        console.error("Error fetching members:", error);

        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
};

export const getGallery = async (req, res) => {
    try {
        const gallery = await CS_Posts.findAll({
            where: {
                clubSportID: req.params.id
            },
            include: [
                {
                    model: Posts,
                    attributes: ["imageURL"],
                    as: "post"
                }
            ]
        });

        return res.status(200).json(
            gallery
                .map((item) => item.post?.imageURL)
                .filter(Boolean)
        );
    } catch (error) {
        console.error("Error fetching gallery:", error);

        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
};

export const getClubSport = async (req, res) => {
    const userID = req.user.userID;

    try {
        const enrolledClubs = await CS_Members.findAll({
            where: { userID },
            attributes: ["clubSportID"]
        });

        const enrolledIDs = enrolledClubs.map(
            (item) => item.clubSportID
        );

        const clubs = await ClubSports.findAll({
            where: enrolledIDs.length
                ? {
                    clubSportsID: {
                        [Op.notIn]: enrolledIDs
                    }
                }
                : {},
            attributes: [
                "clubSportsID",
                "name",
                "type",
                "profileURL",
                "coverURL",
                "description"
            ],
            order: [["name", "ASC"]]
        });

        return res.status(200).json({
            message: "Clubs user has not joined",
            clubSports: clubs
        });
    } catch (error) {
        console.error("Error fetching clubs not joined:", error);

        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
};
