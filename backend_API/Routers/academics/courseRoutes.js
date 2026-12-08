import express from "express";

import {
    addCourse,
    getCourses,
    getCourse,
    updateCourse,
    deleteCourse
} from "../../controllers/academics/courseController.js";

import {authenticate,authorizeRoles} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate, authorizeRoles("admin"));

router.get("/", getCourses);
router.get("/:courseID", getCourse);

router.post("/addCourse", addCourse);

router.put("/:courseID", updateCourse);
router.delete("/:courseID", deleteCourse);

export default router;
