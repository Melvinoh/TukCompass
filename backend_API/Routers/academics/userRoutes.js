import express from "express";
import {getContacts} from "../../controllers/academics/registrationController.js";
import {
  createUser,
  createBulkUsers,
  getUser,
  updateUser,
  updateUserStatus,
  deactivateUser,
  getUsers,
  getDepartmentOptions,
  getCourseOptions,
  getClassOptions,
  getSchoolOptions,
} from "../../controllers/academics/userControllers.js";

import { upload } from "../../middlewares/upload.js";
import {authenticate,authorizeRoles} from "../../middlewares/Authenticate.js";


const router = express.Router();

router.use(authenticate,authorizeRoles("admin"))

router.post("/admin-create", createUser);
router.post("/admin-create/bulk", createBulkUsers);
router.get("/users", getUsers);
router.get("/users/:userID",getUser);
router.put("/users/:userID",updateUser);
router.patch("/users/:userID/status", updateUserStatus);
router.delete("/users/:userID",deactivateUser);

// Academic dropdown options.
router.get("/options/schools",getSchoolOptions);
router.get("/options/departments",getDepartmentOptions);
router.get("/options/courses",getCourseOptions);
router.get("/options/classes",getClassOptions);

// Existing authenticated-user profile and contact features.
//router.get("/getContacts",getContacts);
export default router;
