// HTTP controllers for the analytics module.
import { analyticsService } from "./analytics.service.js";

function handle(method) {
  return async function controller(req, res, next) {
    try {
      res.json(await analyticsService[method](req.query || {}));
    } catch (error) {
      next(error);
    }
  };
}

export const getSummary = handle("getSummary");
export const getTrends = handle("getTrends");
export const getMenuEngineering = handle("getMenuEngineering");
export const getPerformance = handle("getPerformance");
export const getRecentOrders = handle("getRecentOrders");
