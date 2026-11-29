// Routes for the analytics module. Owner (admin) only.
import express from "express";
import { authenticate, requireRoles } from "../../middleware/auth.js";
import {
  getMenuEngineering,
  getPerformance,
  getRecentOrders,
  getSummary,
  getTrends,
} from "./analytics.controller.js";

const router = express.Router();

router.use(authenticate, requireRoles("admin"));

router.get("/summary", getSummary);
router.get("/trends", getTrends);
router.get("/menu-engineering", getMenuEngineering);
router.get("/performance", getPerformance);
router.get("/recent-orders", getRecentOrders);

export default router;
