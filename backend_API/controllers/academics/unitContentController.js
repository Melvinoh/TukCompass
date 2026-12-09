
// backend_API/controllers/academics/unitContentController.js

import fs from "fs/promises";

import { cloudinary } from "../../config/cloudinary.js";

import { UnitContent } from "../../modules/Acdemics/unitContent.js";
import { UnitOfferingContent } from "../../modules/Acdemics/unitOfferingContent.js";
import { Unit } from "../../modules/Acdemics/units.js";
import { UnitOffering } from "../../modules/Acdemics/unitOffering.js";
import { Lecturer } from "../../modules/Acdemics/lecturers.js";
import { User } from "../../modules/Users.js";

const ALLOWED_CONTENT_TYPES = [
    "video",
    "link",
    "pdf",
    "assignment",
    "past_papers"
];

const FILE_CONTENT_TYPES = [
    "pdf",
    "assignment",
    "past_papers"
];

const isValidUrl = (value) => {
    if (!value || typeof value !== "string") return false;

    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
};

const cleanTemporaryFile = async (file) => {
    if (!file?.path) return;

    try {
        await fs.unlink(file.path);
    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error("Temporary file cleanup failed:", error);
        }
    }
};

const uploadToCloudinary = async (file) => {
    if (!file?.path) {
        throw new Error("No file was supplied for upload.");
    }

    const safeName = file.originalname
        .split(".")[0]
        .replace(/\s+/g, "_")
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 80);

    const result = await cloudinary.uploader.upload(file.path, {
        resource_type: "auto",
        folder: "files",
        public_id: `${Date.now()}-${safeName || "academic-file"}`,
        use_filename: false,
        unique_filename: true
    });

    return result.secure_url;
};

const canManageUnit = async (req, unitID) => {
    if (req.user.role === "admin") return true;

    if (req.user.role !== "lecturer") return false;

    const assignedOffering = await UnitOffering.findOne({
        where: {
            unitID,
            lecturerID: req.user.userID
        }
    });

    return Boolean(assignedOffering);
};

const canManageOffering = async (req, offering) => {
    if (!offering) return false;

    if (req.user.role === "admin") return true;

    return (
        req.user.role === "lecturer" &&
        offering.lecturerID === req.user.userID
    );
};

// CREATE / UPLOAD UNIT COURSE OUTLINE
export const addUnitConent = async (req, res) => {
    try {
        const { unitID, description } = req.body;

        if (!unitID) {
            return res.status(400).json({
                message: "unitID is required."
            });
        }

        if (!req.file) {
            return res.status(400).json({
                message: "Please select a course outline file."
            });
        }

        const unit = await Unit.findByPk(unitID);

        if (!unit) {
            return res.status(404).json({
                message: "Unit not found."
            });
        }

        const allowed = await canManageUnit(req, unitID);

        if (!allowed) {
            return res.status(403).json({
                message:
                    "You are not assigned to this unit and cannot upload its course outline."
            });
        }

        const existing = await UnitContent.findOne({
            where: { unitID }
        });

        if (existing) {
            return res.status(409).json({
                message:
                    "A course outline already exists for this unit. Use the update endpoint to replace it."
            });
        }

        const courseOutline = await uploadToCloudinary(req.file);

        const content = await UnitContent.create({
            unitID,
            courseOutline,
            uploadedBy: req.user.userID,
            uploadDate: new Date(),
            description: description || null
        });

        return res.status(201).json({
            message: "Course outline uploaded successfully.",
            content
        });
    } catch (error) {
        console.error("Upload unit outline error:", error);

        return res.status(500).json({
            message: "Failed to upload course outline.",
            error: error.message
        });
    } finally {
        await cleanTemporaryFile(req.file);
    }
};

// UPDATE UNIT COURSE OUTLINE
export const updateUnitContent = async (req, res) => {
    try {
        const { unitID } = req.params;

        const content = await UnitContent.findOne({
            where: { unitID }
        });

        if (!content) {
            return res.status(404).json({
                message: "Course outline not found."
            });
        }

        const allowed = await canManageUnit(req, unitID);

        if (!allowed) {
            return res.status(403).json({
                message: "You cannot update this course outline."
            });
        }

        const updates = {};

        if (req.body.description !== undefined) {
            updates.description = req.body.description;
        }

        if (req.file) {
            updates.courseOutline = await uploadToCloudinary(req.file);
            updates.uploadDate = new Date();
            updates.uploadedBy = req.user.userID;
        }

        if (!Object.keys(updates).length) {
            return res.status(400).json({
                message: "Provide a new file or description to update."
            });
        }

        await content.update(updates);

        return res.status(200).json({
            message: "Course outline updated successfully.",
            content
        });
    } catch (error) {
        console.error("Update unit outline error:", error);

        return res.status(500).json({
            message: "Failed to update course outline.",
            error: error.message
        });
    } finally {
        await cleanTemporaryFile(req.file);
    }
};

// DELETE UNIT COURSE OUTLINE
export const deleteUnitContent = async (req, res) => {
    try {
        const content = await UnitContent.findOne({
            where: { unitID: req.params.unitID }
        });

        if (!content) {
            return res.status(404).json({
                message: "Course outline not found."
            });
        }

        const allowed = await canManageUnit(req, req.params.unitID);

        if (!allowed) {
            return res.status(403).json({
                message: "You cannot delete this course outline."
            });
        }

        await content.destroy();

        return res.status(200).json({
            message: "Course outline record deleted successfully."
        });
    } catch (error) {
        console.error("Delete unit outline error:", error);

        return res.status(500).json({
            message: "Failed to delete course outline.",
            error: error.message
        });
    }
};

// CREATE / UPLOAD CONTENT FOR A UNIT OFFERING
export const uploadOfferingContent = async (req, res) => {
    try {
        const {
            unitOfferingID,
            link,
            contentType,
            fileName
        } = req.body;

        if (!unitOfferingID || !contentType) {
            return res.status(400).json({
                message: "unitOfferingID and contentType are required."
            });
        }

        if (!ALLOWED_CONTENT_TYPES.includes(contentType)) {
            return res.status(400).json({
                message: "Invalid content type."
            });
        }

        const offering = await UnitOffering.findByPk(unitOfferingID);

        if (!offering) {
            return res.status(404).json({
                message: "Unit offering not found."
            });
        }

        const allowed = await canManageOffering(req, offering);

        if (!allowed) {
            return res.status(403).json({
                message:
                    "You are not assigned to this offering and cannot upload its content."
            });
        }

        let videoUrl = null;
        let savedLink = null;
        let PdfUrl = null;

        if (contentType === "video") {
            if (!isValidUrl(link)) {
                return res.status(400).json({
                    message: "A valid video URL is required."
                });
            }

            videoUrl = link;
        } else if (contentType === "link") {
            if (!isValidUrl(link)) {
                return res.status(400).json({
                    message: "A valid resource URL is required."
                });
            }

            savedLink = link;
        } else if (FILE_CONTENT_TYPES.includes(contentType)) {
            if (!req.file) {
                return res.status(400).json({
                    message: "Please select a file to upload."
                });
            }

            PdfUrl = await uploadToCloudinary(req.file);
        }

        const content = await UnitOfferingContent.create({
            unitOfferingID,
            videoUrl,
            link: savedLink,
            contentType,
            uploadedAt: new Date(),
            PdfUrl,
            fileName: (
                fileName ||
                req.file?.originalname ||
                contentType
            ).slice(0, 100)
        });

        return res.status(201).json({
            message: "Offering content uploaded successfully.",
            content
        });
    } catch (error) {
        console.error("Upload offering content error:", error);

        return res.status(500).json({
            message: "Failed to upload offering content.",
            error: error.message
        });
    } finally {
        await cleanTemporaryFile(req.file);
    }
};

// UPDATE OFFERING CONTENT
export const updateOfferingContent = async (req, res) => {
    try {
        const content = await UnitOfferingContent.findByPk(
            req.params.offeringContentID
        );

        if (!content) {
            return res.status(404).json({
                message: "Offering content not found."
            });
        }

        const offering = await UnitOffering.findByPk(
            content.unitOfferingID
        );

        const allowed = await canManageOffering(req, offering);

        if (!allowed) {
            return res.status(403).json({
                message: "You cannot update this offering content."
            });
        }

        const nextType = req.body.contentType || content.contentType;

        if (!ALLOWED_CONTENT_TYPES.includes(nextType)) {
            return res.status(400).json({
                message: "Invalid content type."
            });
        }

        const updates = {
            contentType: nextType
        };

        if (req.body.fileName !== undefined) {
            updates.fileName = String(req.body.fileName).slice(0, 100);
        }

        if (FILE_CONTENT_TYPES.includes(nextType)) {
            if (req.file) {
                updates.PdfUrl = await uploadToCloudinary(req.file);
            } else if (
                !FILE_CONTENT_TYPES.includes(content.contentType) ||
                !content.PdfUrl
            ) {
                return res.status(400).json({
                    message:
                        "A file is required when changing content to a file type."
                });
            }

            updates.videoUrl = null;
            updates.link = null;
        } else if (nextType === "video") {
            const videoUrl = req.body.link || content.videoUrl;

            if (!isValidUrl(videoUrl)) {
                return res.status(400).json({
                    message: "A valid video URL is required."
                });
            }

            updates.videoUrl = videoUrl;
            updates.link = null;
            updates.PdfUrl = null;
        } else if (nextType === "link") {
            const resourceLink = req.body.link || content.link;

            if (!isValidUrl(resourceLink)) {
                return res.status(400).json({
                    message: "A valid resource URL is required."
                });
            }

            updates.link = resourceLink;
            updates.videoUrl = null;
            updates.PdfUrl = null;
        }

        await content.update(updates);

        return res.status(200).json({
            message: "Offering content updated successfully.",
            content
        });
    } catch (error) {
        console.error("Update offering content error:", error);

        return res.status(500).json({
            message: "Failed to update offering content.",
            error: error.message
        });
    } finally {
        await cleanTemporaryFile(req.file);
    }
};

// DELETE OFFERING CONTENT
export const deleteOfferingContent = async (req, res) => {
    try {
        const content = await UnitOfferingContent.findByPk(
            req.params.offeringContentID
        );

        if (!content) {
            return res.status(404).json({
                message: "Offering content not found."
            });
        }

        const offering = await UnitOffering.findByPk(
            content.unitOfferingID
        );

        const allowed = await canManageOffering(req, offering);

        if (!allowed) {
            return res.status(403).json({
                message: "You cannot delete this offering content."
            });
        }

        await content.destroy();

        return res.status(200).json({
            message: "Offering content record deleted successfully."
        });
    } catch (error) {
        console.error("Delete offering content error:", error);

        return res.status(500).json({
            message: "Failed to delete offering content.",
            error: error.message
        });
    }
};

// GET UNIT DETAILS, COURSE OUTLINE, LECTURERS AND PAST PAPERS
export const getUnitDetails = async (req, res) => {
    try {
        const { unitID } = req.params;

        const unit = await Unit.findByPk(unitID, {
            attributes: [
                "unitID",
                "unitName",
                "unitDescription"
            ]
        });

        if (!unit) {
            return res.status(404).json({
                message: "Unit not found."
            });
        }

        const offerings = await UnitOffering.findAll({
            where: { unitID },
            attributes: [
                "academicYear",
                "year",
                "sem",
                "unitOfferingID"
            ],
            include: [
                {
                    model: Lecturer,
                    attributes: ["lecturerID"],
                    include: [
                        {
                            model: User,
                            attributes: [
                                "fname",
                                "sname",
                                "profileUrl"
                            ]
                        }
                    ]
                }
            ]
        });

        const formattedLecturers = offerings.map(offer => {
            const lecturer = offer.lecturers_tb;
            const user = lecturer?.user_tb;

            return {
                fullName: user
                    ? `${user.fname || ""} ${user.sname || ""}`.trim()
                    : lecturer?.lecturerID || "Lecturer",
                profileUrl: user?.profileUrl || null,
                academicYear: offer.academicYear,
                year: offer.year,
                sem: offer.sem,
                unitOfferingID: offer.unitOfferingID
            };
        });

        const unitContent = await UnitContent.findOne({
            where: { unitID },
            attributes: [
                "contentID",
                "courseOutline",
                "description",
                "uploadDate"
            ],
            include: [
                {
                    model: User,
                    attributes: ["fname", "sname"]
                }
            ]
        });

        const courseOutline = unitContent
            ? {
                contentID: unitContent.contentID,
                courseOutline: unitContent.courseOutline,
                description: unitContent.description,
                uploadedBy: unitContent.user_tb
                    ? `${unitContent.user_tb.fname} ${unitContent.user_tb.sname}`
                    : null,
                uploadDate: unitContent.uploadDate
            }
            : null;

        const pastPapers = await UnitOfferingContent.findAll({
            where: {
                contentType: "past_papers"
            },
            include: [
                {
                    model: UnitOffering,
                    where: { unitID },
                    attributes: []
                }
            ],
            attributes: [
                "offeringContentID",
                "PdfUrl",
                "fileName",
                "uploadedAt"
            ],
            order: [["uploadedAt", "DESC"]]
        });

        return res.status(200).json({
            unit,
            lecturers: formattedLecturers,
            courseOutline,
            pastPapers
        });
    } catch (error) {
        console.error("Get unit details error:", error);

        return res.status(500).json({
            message: "Failed to retrieve unit details.",
            error: error.message
        });
    }
};

// GET OFFERING CONTENT GROUPED BY CONTENT TYPE
export const getUnitOfferingContent = async (req, res) => {
    try {
        const { unitOfferingID } = req.params;

        const offering = await UnitOffering.findByPk(unitOfferingID);

        if (!offering) {
            return res.status(404).json({
                message: "Unit offering not found."
            });
        }

        const contents = await UnitOfferingContent.findAll({
            where: { unitOfferingID },
            attributes: [
                "offeringContentID",
                "contentType",
                "PdfUrl",
                "videoUrl",
                "link",
                "fileName",
                "uploadedAt"
            ],
            order: [["uploadedAt", "DESC"]]
        });

        const grouped = {
            pdf: [],
            assignment: [],
            video: [],
            link: [],
            past_papers: []
        };

        for (const content of contents) {
            const item = {
                id: content.offeringContentID,
                title: content.fileName,
                uploadedAt: content.uploadedAt,
                url:
                    content.PdfUrl ||
                    content.videoUrl ||
                    content.link ||
                    null,
                contentType: content.contentType
            };

            if (grouped[content.contentType]) {
                grouped[content.contentType].push(item);
            }
        }

        return res.status(200).json({
            content: grouped
        });
    } catch (error) {
        console.error("Get offering content error:", error);

        return res.status(500).json({
            message: "Failed to retrieve offering content.",
            error: error.message
        });
    }
};
