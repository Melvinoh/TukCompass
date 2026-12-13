import express from "express";

import {
    addClass,
    addClassesBulk,
    getClasses,
    getClass,
    updateClass,
    deleteClass
} from "../../controllers/academics/classContoller.js";

import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

// All class management operations require an authenticated admin.
router.use(authenticate, authorizeRoles("admin"));

router.get("/", getClasses);

// Register bulk before the parameterized route for clarity.
router.post("/bulk", addClassesBulk);

router.post("/addClass", addClass);

router.get("/:classID", getClass);
router.put("/:classID", updateClass);
router.delete("/:classID", deleteClass);

export default router;
