import express from "express";

import {
    addDepartment,
    getDepartments,
    getDepartment,
    updateDepartment,
    deleteDepartment
} from "../../controllers/academics/departmentContoller.js";

import {authenticate,authorizeRoles} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate, authorizeRoles("admin"));

router.get("/", getDepartments);
router.get("/:departmentID", getDepartment);

router.post("/addDepartment", addDepartment);

router.put("/:departmentID", updateDepartment);
router.delete("/:departmentID", deleteDepartment);

export default router;
