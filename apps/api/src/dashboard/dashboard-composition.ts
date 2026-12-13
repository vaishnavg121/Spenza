import { prisma } from "../lib/prisma.js";
import { PrismaDashboardRepository } from "./dashboard-repository.js";
import { DashboardService } from "./dashboard-service.js";

export const dashboardService = new DashboardService(new PrismaDashboardRepository(prisma));

export function createDashboardService(): DashboardService {
  return dashboardService;
}
