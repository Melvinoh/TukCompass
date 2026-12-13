import express from "express";

import {
    addUnit,
    bulkCreateUnits,
    getUnits,
    getUnit,
    updateUnit,
    deleteUnit
} from "../../controllers/academics/unitController.js";

import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate, authorizeRoles("admin"));

router.post("/bulk", bulkCreateUnits);

router.get("/", getUnits);

router.get("/:unitID", getUnit);

router.post("/addUnit", addUnit);

router.put("/:unitID", updateUnit);

router.delete("/:unitID", deleteUnit);

export default router;