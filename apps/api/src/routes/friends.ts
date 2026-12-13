import { Router, type NextFunction, type Request, type Response } from "express";
import { FriendRequestActionSchema, SendFriendRequestSchema } from "@spenza/contracts";
import { AppError, ConflictError, UnauthorizedError } from "../errors/app-error.js";
import { getTrustedClerkIdentity } from "../identity/clerk-identity.js";
import { identityService } from "../identity/identity-composition.js";
import { requireAuthenticatedActor } from "../middleware/auth.js";
import * as friends from "../friends/friend-service.js";

async function resolveActor(req: Request) {
  if (!req.actor) throw new UnauthorizedError();
  const identity = await getTrustedClerkIdentity(req.actor.clerkSubject);
  const mapped = await identityService.resolve(identity);
  if (mapped.kind !== "resolved") {
    throw new ConflictError("Legacy identity reconciliation is required.", "LEGACY_IDENTITY_RECONCILIATION_REQUIRED");
  }
  return mapped.user.id;
}

export function createFriendsRouter(resolve = resolveActor) {
  const router = Router();

  function authenticated(handler: (id: string, req: Request, res: Response) => Promise<unknown>) {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        await handler(await resolve(req), req, res);
      } catch (error) {
        next(error);
      }
    };
  }

  router.get("/v1/friends", requireAuthenticatedActor, authenticated(async (actor, _req, res) => {
    res.json({ data: await friends.getFriends(actor) });
  }));
  router.get("/v1/friend-requests/incoming", requireAuthenticatedActor, authenticated(async (actor, _req, res) => {
    res.json({ data: await friends.getPendingRequests(actor) });
  }));
  router.get("/v1/friend-requests/outgoing", requireAuthenticatedActor, authenticated(async (actor, _req, res) => {
    res.json({ data: await friends.getOutgoingRequests(actor) });
  }));
  router.post("/v1/friend-requests", requireAuthenticatedActor, authenticated(async (actor, req, res) => {
    const { email } = SendFriendRequestSchema.parse(req.body);
    const result = await friends.sendFriendRequest(actor, email);
    if (!result.ok) {
      const status = { INVALID_EMAIL: 400, CANNOT_ADD_SELF: 422, USER_NOT_FOUND: 404, ALREADY_FRIENDS: 409, REQUEST_ALREADY_EXISTS: 409 }[result.code];
      throw new AppError(status, result.code, result.message);
    }
    res.status(201).json({ data: { friendshipId: result.friendshipId } });
  }));
  router.post("/v1/friend-requests/:requestId/:action", requireAuthenticatedActor, authenticated(async (actor, req, res) => {
    const action = FriendRequestActionSchema.parse(req.params.action);
    const respond = action === "accept" ? friends.acceptFriendRequest : friends.declineFriendRequest;
    const result = await respond(actor, String(req.params.requestId));
    if (!result.ok) {
      const status = { INVALID_REQUEST: 400, REQUEST_NOT_FOUND: 404, REQUEST_ALREADY_HANDLED: 409 }[result.code];
      throw new AppError(status, result.code, result.message);
    }
    res.status(204).end();
  }));

  return router;
}
