import express from "express";

import {
  userRegistration,
  updateUser,
  getContacts,
} from "../../controllers/academics/registrationController.js";

import { upload } from "../../middlewares/upload.js";

import {
  authenticate,
  authorizeRoles,
} from "../../middlewares/Authenticate.js";

import {
  getSignupCourses,
  getSignupDepartments,
} from "../../controllers/academics/signupOptionsController.js";

const router = express.Router();

// Public registration: students and initial administrator signup.
router.post("/signup", userRegistration);

// Only an authenticated administrator can create accounts from the admin portal.
router.post(
  "/admin-create",
  authenticate,
  authorizeRoles("admin"),
  userRegistration
);

router.patch(
  "/updateUser",
  upload.single("file"),
  authenticate,
  updateUser
);

router.get("/getContacts", authenticate, getContacts);

// Public academic options for registration forms.
router.get("/getCourses", getSignupCourses);
router.get("/getDepartments", getSignupDepartments);

export default router;