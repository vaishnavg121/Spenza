import { prisma } from "../lib/prisma.js";
import { PrismaNotificationRepository } from "./notification-repository.js";
import { NotificationService } from "./notification-service.js";

export const notificationService = new NotificationService(new PrismaNotificationRepository(prisma));
