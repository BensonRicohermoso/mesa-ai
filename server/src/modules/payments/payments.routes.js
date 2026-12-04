import express from "express";
import { authenticate, requireRoles } from "../../middleware/auth.js";
import {
  getCashierOrder,
  getManualOptions,
  getPendingPayments,
  postCancelOrder,
  postManualOrder,
  postPayment,
} from "./payments.controller.js";
const router = express.Router();
router.get("/pending", authenticate, requireRoles("admin", "cashier"), getPendingPayments);
router.get("/manual-order/options", authenticate, requireRoles("admin", "cashier"), getManualOptions);
router.post("/orders", authenticate, requireRoles("admin", "cashier"), postManualOrder);
router.get("/orders/:orderRef", authenticate, requireRoles("admin", "cashier"), getCashierOrder);
router.post("/orders/:orderRef/cancel", authenticate, requireRoles("admin", "cashier"), postCancelOrder);
router.post("/", authenticate, requireRoles("admin", "cashier"), postPayment);
export default router;
