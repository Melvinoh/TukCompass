import express from "express";

import {
    addClass,
    getClasses,
    getClass,
    updateClass,
    deleteClass
} from "../../controllers/academics/classContoller.js";

import {authenticate,authorizeRoles} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate, authorizeRoles("admin"));
router.get("/", getClasses);
router.get("/:classID", getClass);
router.post("/addClass", addClass);
router.put("/:classID", updateClass);
router.delete("/:classID", deleteClass);

export default router;
