
import express from "express";

import {
    getAdminTimetable,
    getStudentsTimetable,
    getLecturerTimetable
} from "../../controllers/academics/timetableController.js";

import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate);

// Admin reads all saved timetable sessions and may filter them.
router.get(
    "/admin",
    authorizeRoles("admin"),
    getAdminTimetable
);

// Existing mobile endpoints remain unchanged.
router.get(
    "/studentTimetable",
    authorizeRoles("student"),
    getStudentsTimetable
);

router.get(
    "/lecturerTimetable",
    authorizeRoles("lecturer"),
    getLecturerTimetable
);

export default router;
