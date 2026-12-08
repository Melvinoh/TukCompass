import express from "express";
import {
    addFaculty,
    getFaculties,
    getFaculty,
    updateFaculty,
    deleteFaculty
} from "../../controllers/academics/facultyController.js";

import {authenticate,authorizeRoles} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate, authorizeRoles("admin"));

router.get("/", getFaculties);
router.get("/:facultyID", getFaculty);

router.post("/addFaculty", addFaculty);

router.put("/:facultyID", updateFaculty);
router.delete("/:facultyID", deleteFaculty);

export default router;
