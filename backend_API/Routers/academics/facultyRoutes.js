import express from "express";
import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.post(
    "/addFaculty",
    authenticate,
    authorizeRoles("admin"),
    addFaculty
);

export default router;
