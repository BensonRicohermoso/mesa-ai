import express from "express";
import { authenticate, requireRoles } from "../../middleware/auth.js";
import { getCashierOrder, getPendingPayments, postPayment } from "./payments.controller.js";
const router = express.Router();
router.get("/pending", authenticate, requireRoles("admin", "cashier"), getPendingPayments);
router.get("/orders/:orderRef", authenticate, requireRoles("admin", "cashier"), getCashierOrder);
router.post("/", authenticate, requireRoles("admin", "cashier"), postPayment);
export default router;
