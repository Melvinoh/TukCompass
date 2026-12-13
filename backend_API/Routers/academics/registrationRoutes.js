import express from "express";
import {
  updateUser,
  getContacts,
} from "../../controllers/academics/registrationController.js";

import {
  createPerson,
  getPerson,
  updatePerson,
  updatePersonStatus,
  deactivatePerson,
  getDepartmentOptions,
  getCourseOptions,
  getClassOptions,
} from "../../controllers/academics/peopleControllers.js";

import {
  getPeople,
  getSchoolOptions,
} from "../../controllers/academics/peopleListController.js";

import {
  createPeopleBulk,
} from "../../controllers/academics/bulkPeopleController.js";

import { upload } from "../../middlewares/upload.js";

import {
  authenticate,
  authorizeRoles,
} from "../../middlewares/Authenticate.js";

const router = express.Router();

// Administrator-only account creation.
router.post(
  "/admin-create",
  authenticate,
  authorizeRoles("admin"),
  createPerson
);

router.post(
  "/admin-create/bulk",
  authenticate,
  authorizeRoles("admin"),
  createPeopleBulk
);

// People list, details and CRUD.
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

// Academic dropdown options.
router.get(
  "/options/schools",
  authenticate,
  authorizeRoles("admin"),
  getSchoolOptions
);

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

// Existing authenticated-user profile and contact features.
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
