import express from "express";

import {
    enrollStudentInUnit,
    getEnrolledUnits,
    getEnrollmentById,
    withdrawStudentFromUnit,
    updateEnrollmentStatus
} from "../../controllers/academics/unitEnrollmentController.js";

import {authenticate,authorizeRoles} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate);
router.post(
    "/enrollUnit",
    authorizeRoles("student", "admin"),
    enrollStudentInUnit
);

router.get(
    "/getEnrollednits",
    authorizeRoles("student", "admin"),
    getEnrolledUnits
);

router.get(
    "/:unitEnrollmentID",
    authorizeRoles("student", "admin"),
    getEnrollmentById
);

router.patch(
    "/:unitEnrollmentID/withdraw",
    authorizeRoles("student", "admin"),
    withdrawStudentFromUnit
);

router.patch(
    "/:unitEnrollmentID/status",
    authorizeRoles("admin"),
    updateEnrollmentStatus
);

export default router;
