import express from "express";
import { authenticate, requireRoles } from "../../middleware/auth.js";
import { getKitchenOrders, patchKitchenStatus } from "./kitchen.controller.js";
const router = express.Router();
router.get("/orders", authenticate, requireRoles("admin", "kitchen"), getKitchenOrders);
router.patch("/:orderRef/status", authenticate, requireRoles("admin", "kitchen"), patchKitchenStatus);
export default router;
