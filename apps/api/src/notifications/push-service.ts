import webpush from "web-push";
import { PrismaClient } from "@prisma/client";
import { logger } from "../lib/logger.js";
import { env } from "../config/env.js";
import { isSupportedPushEndpoint } from "./push-endpoint.js";

function setupVapid(): boolean {
  const { WEB_PUSH_ENABLED, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = env;
  if (!WEB_PUSH_ENABLED || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) {
    return false;
  }
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  return true;
}

const isWebPushEnabled = setupVapid();

export interface PushService {
  sendPushNotification(userId: string, payload: { title: string; body: string; url?: string }): Promise<void>;
  processOutbox(): Promise<void>;
}

export class DefaultPushService implements PushService {
  constructor(private readonly prisma: PrismaClient) {}

  async sendPushNotification(userId: string, payload: { title: string; body: string; url?: string }): Promise<void> {
    if (!isWebPushEnabled) {
      logger.debug({ userId }, "Skipping push notification: Web Push is disabled");
      return;
    }

    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId },
    });

    for (const sub of subscriptions) {
      if (!isSupportedPushEndpoint(sub.endpoint)) continue;
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload)
        );
      } catch (error) {
        const status = typeof error === "object" && error !== null && "statusCode" in error ? error.statusCode : undefined;
        if (status === 404 || status === 410) {
          await this.prisma.pushSubscription.deleteMany({ where: { id: sub.id, userId } });
        } else {
          logger.error({ status }, "Failed to send push notification");
        }
      }
    }
  }

  async processOutbox(): Promise<void> {
    if (!isWebPushEnabled) return;
    const pendingEvents = await this.prisma.outboxEvent.findMany({
      where: { status: "PENDING" },
      take: 10,
    });

    for (const event of pendingEvents) {
      try {
        const payload = event.payload as any; // e.g. { userId, title, body, type }
        
        if (payload.userId && payload.title) {
           // Older events still need their in-app notification created by the worker.
           if (!payload.notificationId) {
             await this.prisma.notification.create({
               data: {
                 userId: payload.userId,
                 title: payload.title,
                 body: payload.body,
                 type: payload.type || "SYSTEM",
                 link: payload.url,
               }
             });
           }
           
           // Send Web Push if enabled
           await this.sendPushNotification(payload.userId, {
             title: payload.title,
             body: payload.body,
             url: payload.url,
           });
        }

        await this.prisma.outboxEvent.update({
          where: { id: event.id },
          data: { status: "PROCESSED" },
        });
      } catch (error: any) {
        await this.prisma.outboxEvent.update({
          where: { id: event.id },
          data: {
            status: "FAILED",
            error: error.message,
            attempts: { increment: 1 },
          },
        });
      }
    }
  }
}
