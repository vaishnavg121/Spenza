import { prisma } from "../lib/prisma.js";
import { PrismaAnalyticsRepository } from "./analytics-repository.js";
import { AnalyticsService } from "./analytics-service.js";

export const analyticsService = new AnalyticsService(new PrismaAnalyticsRepository(prisma));

export function createAnalyticsService(): AnalyticsService {
  return analyticsService;
}
