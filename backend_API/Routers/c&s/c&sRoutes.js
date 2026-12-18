import express from "express";

import {
    creatClubSport,
    enrollClubSport,
    getClubSport,
    getClubSportID,
    getMembers,
    getGallery,
    updateClubSport,
    myclubs,

    adminGetClubSports,
    adminGetPatrons,
    adminCreateClubSport,
    adminUpdateClubSport,
    adminDeleteClubSport,
    adminGetClubSportMembers
} from "../../controllers/club&Sports/c&sController.js";

import { upload } from "../../middlewares/upload.js";
import {
    authenticate,
    authorizeRoles
} from "../../middlewares/Authenticate.js";

const router = express.Router();

const adminOnly = [
    authenticate,
    authorizeRoles("admin")
];

const clubSportUpload = upload.fields([
    { name: "profile", maxCount: 1 },
    { name: "cover", maxCount: 1 }
]);

// Central administration
router.get("/admin/list", ...adminOnly, adminGetClubSports);
router.get("/admin/patrons", ...adminOnly, adminGetPatrons);
router.get("/admin/:id/members", ...adminOnly, adminGetClubSportMembers);

router.post(
    "/admin",
    ...adminOnly,
    clubSportUpload,
    adminCreateClubSport
);

router.patch(
    "/admin/:id",
    ...adminOnly,
    clubSportUpload,
    adminUpdateClubSport
);

router.delete(
    "/admin/:id",
    ...adminOnly,
    adminDeleteClubSport
);

// Existing student-facing endpoints
router.get("/getClubSport", authenticate, getClubSport);
router.post("/enrollClubSport", authenticate, enrollClubSport);
router.get("/getMyClubs", authenticate, myclubs);

router.get("/getClubSport/:id", authenticate, getClubSportID);
router.get("/getMembers/:id", authenticate, getMembers);
router.get("/getGallery/:id", authenticate, getGallery);

// Legacy creation and update are restricted to administrators.
router.post(
    "/createClubSport",
    ...adminOnly,
    clubSportUpload,
    creatClubSport
);

router.patch(
    "/updateClubSport/:id",
    ...adminOnly,
    clubSportUpload,
    updateClubSport
);

export default router;
