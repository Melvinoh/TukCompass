import express from "express";

import {
    createEvent,
    getAllEvents,
    getEventById,
    updateEvent,
    deleteEvent
} from "../../controllers/e&a/eventController.js";

import { upload } from "../../middlewares/upload.js";
import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.post(
    "/createEvent",
    authenticate,
    authorizeRoles("admin"),
    upload.single("image"),
    createEvent
);

router.get("/getEvents", getAllEvents);
router.get("/getEvents/:id", getEventById);

router.patch(
    "/updateEvent/:id",
    authenticate,
    authorizeRoles("admin"),
    upload.single("file"),
    updateEvent
);

router.delete(
    "/deleteEvent/:id",
    authenticate,
    authorizeRoles("admin"),
    deleteEvent
);

export default router;
