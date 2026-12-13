import express from "express";

import {
    unitOfferingReg,
    fetchCourses,
    getAllUnitOfferings,
    getUnitOfferingById,
    updateUnitOffering,
    deleteUnitOffering,
    getUnitOffering
} from "../../controllers/academics/unitOfferingController.js";

import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate);

// Admin creates an offering, assigns its lecturer and saves its timetable.
router.post(
    "/offerUnit",
    authorizeRoles("admin"),
    unitOfferingReg
);

// Course search used when configuring the offering's schedule.
router.post(
    "/fetchCourses",
    authorizeRoles("admin", "lecturer"),
    fetchCourses
);

// Admin sees all offerings; lecturers only see their own.
router.get(
    "/offerings",
    authorizeRoles("admin", "lecturer"),
    getAllUnitOfferings
);

// Students see offerings for their current course/year/semester.
router.get(
    "/studentOfferings",
    authorizeRoles("student"),
    getUnitOffering
);

// One offering and its saved schedule.
router.get(
    "/:unitOfferingID",
    authorizeRoles("admin", "lecturer"),
    getUnitOfferingById
);

// Only administrators can change offering assignments or schedules.
router.put(
    "/:unitOfferingID",
    authorizeRoles("admin"),
    updateUnitOffering
);

router.delete(
    "/:unitOfferingID",
    authorizeRoles("admin"),
    deleteUnitOffering
);

export default router;
