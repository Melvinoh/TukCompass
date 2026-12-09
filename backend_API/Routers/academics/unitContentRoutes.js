
// backend_API/Routers/academics/unitContentRoutes.js

import express from "express";

import {
    addUnitConent,
    updateUnitContent,
    deleteUnitContent,
    uploadOfferingContent,
    updateOfferingContent,
    deleteOfferingContent,
    getUnitDetails,
    getUnitOfferingContent
} from "../../controllers/academics/unitContentController.js";

import { upload } from "../../middlewares/upload.js";

import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate);

// UNIT COURSE OUTLINE
router.post(
    "/addUnitConent",
    authorizeRoles("admin", "lecturer"),
    upload.single("file"),
    addUnitConent
);

router.put(
    "/unitOutline/:unitID",
    authorizeRoles("admin", "lecturer"),
    upload.single("file"),
    updateUnitContent
);

router.delete(
    "/unitOutline/:unitID",
    authorizeRoles("admin", "lecturer"),
    deleteUnitContent
);

// UNIT OFFERING LEARNING MATERIALS
router.post(
    "/uploadOfferingContent",
    authorizeRoles("admin", "lecturer"),
    upload.single("file"),
    uploadOfferingContent
);

router.put(
    "/offeringContent/:offeringContentID",
    authorizeRoles("admin", "lecturer"),
    upload.single("file"),
    updateOfferingContent
);

router.delete(
    "/offeringContent/:offeringContentID",
    authorizeRoles("admin", "lecturer"),
    deleteOfferingContent
);

// READ UNIT INFORMATION AND MATERIALS
router.get(
    "/getUnitDetails/:unitID",
    authorizeRoles("admin", "lecturer", "student"),
    getUnitDetails
);

router.get(
    "/getUnitOfferingContent/:unitOfferingID",
    authorizeRoles("admin", "lecturer", "student"),
    getUnitOfferingContent
);

export default router;
