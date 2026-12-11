import express from "express";

import {
    addDepartment,
    getDepartments,
    getDepartment,
    updateDepartment,
    deleteDepartment
} from "../../controllers/academics/departmentContoller.js";
import { bulkCreateDepartments } from "../../controllers/academics/bulkAcademicController.js";
import {authenticate,authorizeRoles} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate, authorizeRoles("admin"));
router.post("/bulk", bulkCreateDepartments);
router.get("/", getDepartments);
router.get("/:departmentID", getDepartment);

router.post("/addDepartment", addDepartment);

router.put("/:departmentID", updateDepartment);
router.delete("/:departmentID", deleteDepartment);

export default router;
