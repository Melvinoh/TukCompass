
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

import {authenticate,authorizeRoles} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.use(authenticate);

router.post(
    "/offerUnit",
    authorizeRoles("admin"),
    unitOfferingReg
);


router.post(
    "/fetchCourses",
    authorizeRoles("admin", "lecturer"),
    fetchCourses
);

router.get(
    "/offerings",
    authorizeRoles("admin", "lecturer"),
    getAllUnitOfferings
);

router.get(
    "/studentOfferings",
    authorizeRoles("student"),
    getUnitOffering
);

router.get(
    "/:unitOfferingID",
    authorizeRoles("admin", "lecturer"),
    getUnitOfferingById
);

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
