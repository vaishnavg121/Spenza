import express, { Router, Request, Response, NextFunction } from "express";
import { PushSubscriptionSchema } from "@spenza/contracts";
import { z } from "zod";
import { ConflictError, NotFoundError, UnauthorizedError } from "../errors/app-error.js";
import { requireAuthenticatedActor } from "../middleware/auth.js";
import { notificationService as defaultNotificationService } from "../notifications/notification-composition.js";
import { getTrustedClerkIdentity } from "../identity/clerk-identity.js";
import { identityService } from "../identity/identity-composition.js";
import { env } from "../config/env.js";

const NotificationsQuery = z.object({
  cursor: z.string().min(1).max(512).optional(),
  limit: z.string().regex(/^([1-9]|[1-9]\d|100)$/).transform(Number).optional().default(20),
}).strict();
const MarkReadInput = z.object({ notificationId: z.string().min(1).max(200).optional() }).strict();

async function defaultActorResolver(request: Request): Promise<string> {
  if (!request.actor?.clerkSubject) throw new UnauthorizedError();
  const trusted = await getTrustedClerkIdentity(request.actor.clerkSubject);
  const resolved = await identityService.resolve(trusted);
  if (resolved.kind === "legacy-reconciliation-required") {
    throw new ConflictError("Legacy identity reconciliation required", "LEGACY_IDENTITY_RECONCILIATION_REQUIRED");
  }
  return resolved.user.id;
}

export function createNotificationRouter(
  service = defaultNotificationService,
  resolveActor = defaultActorResolver,
  registrationEnabled = env.WEB_PUSH_ENABLED,
): Router {
  const router = express.Router();

  router.post("/v1/push-subscriptions", requireAuthenticatedActor, async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!registrationEnabled) throw new NotFoundError("Web Push is unavailable", "PUSH_UNAVAILABLE");
      const actorUserId = await resolveActor(req);
      const input = PushSubscriptionSchema.parse(req.body);
      await service.subscribe(actorUserId, input);
      res.setHeader("Cache-Control", "private, no-store");
      res.status(201).json({ data: { success: true } });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/v1/push-subscriptions/:subscriptionId", requireAuthenticatedActor, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actorUserId = await resolveActor(req);
      const { endpoint } = z.object({ endpoint: z.string().max(2048).optional() }).strict().parse(req.query);
      if (req.params.subscriptionId === "by-endpoint") {
        await service.unsubscribeByEndpoint(actorUserId, z.string().min(1).parse(endpoint));
      } else {
         await service.unsubscribe(actorUserId, req.params.subscriptionId as string);
      }
      res.setHeader("Cache-Control", "private, no-store");
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  router.get("/v1/notifications", requireAuthenticatedActor, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actorUserId = await resolveActor(req);
      const { cursor, limit } = NotificationsQuery.parse(req.query);
      const data = await service.listNotifications(actorUserId, cursor, limit);
      res.setHeader("Cache-Control", "private, no-store");
      res.json({ data }); 
    } catch (error) {
      next(error);
    }
  });

  router.post("/v1/notifications/mark-read", requireAuthenticatedActor, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actorUserId = await resolveActor(req);
      const { notificationId } = MarkReadInput.parse(req.body);
      await service.markAsRead(actorUserId, notificationId);
      res.setHeader("Cache-Control", "private, no-store");
      res.status(200).json({ data: { success: true } });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export const notificationRouter = createNotificationRouter();
