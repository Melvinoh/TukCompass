
// backend_API/Routers/academics/timetableRoutes.js

import express from "express";

import {
    getStudentsTimetable,
    getLecturerTimetable
} from "../../controllers/academics/timetableController.js";

import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.get(
    "/studentTimetable",
    authenticate,
    authorizeRoles("student"),
    getStudentsTimetable
);

router.get(
    "/lecturerTimetable",
    authenticate,
    authorizeRoles("lecturer"),
    getLecturerTimetable
);

export default router;
