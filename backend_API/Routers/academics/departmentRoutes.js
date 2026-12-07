import express from "express";
import { addDepartment } from "../../controllers/academics/departmentContoller.js";
import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.post(
    "/addDepartment",
    authenticate,
    authorizeRoles("admin"),
    addDepartment
);

export default router;
