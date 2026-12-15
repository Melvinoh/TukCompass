import express from "express";

import {
    addCurriculum,
    fetchUserCourseUnits,
    getCourseCurriculum,
    getCurriculumEntry,
    updateCurriculumEntry,
    deleteCurriculumEntry,
    getCoursesForUnit
} from "../../controllers/academics/curriculumController.js";

import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate);

// Admin: register units against a course
router.post(
    "/unitsRegistration",
    authorizeRoles("admin"),
    addCurriculum
);

// Admin: find courses offering a unit in a particular year and semester
router.get(
    "/courses-for-unit",
    authorizeRoles("admin"),
    getCoursesForUnit
);

// Student: own course curriculum
// Admin: selected course curriculum using ?courseID=...
router.get(
    "/fetchUnits",
    authorizeRoles("student", "admin"),
    fetchUserCourseUnits
);

// Admin and lecturers: view a selected course curriculum
router.get(
    "/course/:courseID",
    authorizeRoles("admin", "lecturer"),
    getCourseCurriculum
);

// Admin: retrieve one curriculum entry
router.get(
    "/entry/:courseUnitID",
    authorizeRoles("admin"),
    getCurriculumEntry
);

// Admin: update a curriculum entry
router.put(
    "/entry/:courseUnitID",
    authorizeRoles("admin"),
    updateCurriculumEntry
);

// Admin: delete a curriculum entry
router.delete(
    "/entry/:courseUnitID",
    authorizeRoles("admin"),
    deleteCurriculumEntry
);

export default router;
