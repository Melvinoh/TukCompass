import express from "express";

import {
    getTimetableConfig,
    saveTimetableConfig,
    deleteSchoolTimetableConfig
} from "../../controllers/academics/timetableConfigController.js";

import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate, authorizeRoles("admin"));

router.get("/", getTimetableConfig);
router.put("/", saveTimetableConfig);
router.delete("/school/:schoolID", deleteSchoolTimetableConfig);

export default router;
