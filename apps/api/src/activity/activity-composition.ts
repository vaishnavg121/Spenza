import { prisma } from "../lib/prisma.js";
import { PrismaActivityRepository } from "./activity-repository.js";
import { ActivityService } from "./activity-service.js";

export const activityService = new ActivityService(new PrismaActivityRepository(prisma));

export function createActivityService(): ActivityService {
  return activityService;
}
