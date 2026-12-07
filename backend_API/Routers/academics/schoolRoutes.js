import express from "express";
import { addSchool } from "../../controllers/academics/schoolContoller.js";
import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.post(
    "/addSchool",
    authenticate,
    authorizeRoles("admin"),
    addSchool
);

export default router;
