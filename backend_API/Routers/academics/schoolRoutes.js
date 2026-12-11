import express from "express";

import {
    addSchool,
    getSchools,
    getSchool,
    updateSchool,
    deleteSchool
} from "../../controllers/academics/schoolContoller.js";

import {authenticate,authorizeRoles} from "../../middlewares/Authenticate.js";
import { bulkCreateSchools } from "../../controllers/academics/bulkAcademicController.js";
const router = express.Router();

router.use(authenticate, authorizeRoles("admin"));

router.get("/", getSchools);
router.get("/:schoolID", getSchool);
router.post("/bulk", bulkCreateSchools);
router.post("/addSchool", addSchool);

router.put("/:schoolID", updateSchool);
router.delete("/:schoolID", deleteSchool);

export default router;
