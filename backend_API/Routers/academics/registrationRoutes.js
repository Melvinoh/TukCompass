import express from "express";
import {
  updateUser,
  getContacts,
} from "../../controllers/academics/registrationController.js";

import {
  createPerson,
  getPeople,
  getPerson,
  updatePerson,
  updatePersonStatus,
  deactivatePerson,
  getDepartmentOptions,
  getCourseOptions,
  getClassOptions,
} from "../../controllers/academics/peopleControllers.js";

import { upload } from "../../middlewares/upload.js";

import {
  authenticate,
  authorizeRoles,
} from "../../middlewares/Authenticate.js";

const router = express.Router();

// People Management: administrators only.
router.post(
  "/admin-create",
  authenticate,
  authorizeRoles("admin"),
  createPerson
);

router.get(
  "/people",
  authenticate,
  authorizeRoles("admin"),
  getPeople
);

router.get(
  "/people/:userID",
  authenticate,
  authorizeRoles("admin"),
  getPerson
);

router.put(
  "/people/:userID",
  authenticate,
  authorizeRoles("admin"),
  updatePerson
);

router.patch(
  "/people/:userID/status",
  authenticate,
  authorizeRoles("admin"),
  updatePersonStatus
);

router.delete(
  "/people/:userID",
  authenticate,
  authorizeRoles("admin"),
  deactivatePerson
);

// Separate dropdown options: administrators only.
router.get(
  "/options/departments",
  authenticate,
  authorizeRoles("admin"),
  getDepartmentOptions
);

router.get(
  "/options/courses",
  authenticate,
  authorizeRoles("admin"),
  getCourseOptions
);

router.get(
  "/options/classes",
  authenticate,
  authorizeRoles("admin"),
  getClassOptions
);

// Existing authenticated-user features remain available to all roles.
router.patch(
  "/updateUser",
  authenticate,
  upload.single("file"),
  updateUser
);

router.get(
  "/getContacts",
  authenticate,
  getContacts
);

export default router;
