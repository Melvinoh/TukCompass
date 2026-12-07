import express from "express";
import { adminPanel } from "../../controllers/academics/adminController.js";
import { authenticate, authorizeRoles} from "../../middlewares/Authenticate.js";

const router = express.Router();

router.post("/registration", authenticate, authorizeRoles("admin"), adminPanel);

export default router;
