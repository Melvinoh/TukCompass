import express from "express";

import {
    createAnnouncment,
    getAnnouncments,
    getAnnoncmentById,
    updateAnnouncment,
    deleteAnnouncment
} from "../../controllers/e&a/annoncmentController.js";

import { upload } from "../../middlewares/upload.js";
import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.post(
    "/createAnnouncment",
    authenticate,
    authorizeRoles("admin"),
    upload.single("file"),
    createAnnouncment
);

router.get(
    "/getAnnouncments",
    getAnnouncments
);

router.get(
    "/getAnnouncmentById/:id",
    getAnnoncmentById
);

router.patch(
    "/updateAnnouncment/:id",
    authenticate,
    authorizeRoles("admin"),
    upload.single("file"),
    updateAnnouncment
);

router.delete(
    "/deleteAnnouncment/:id",
    authenticate,
    authorizeRoles("admin"),
    deleteAnnouncment
);

export default router;