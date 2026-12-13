import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { createFriendsRouter } from "../routes/friends.js";
import { errorHandler } from "../middleware/error-handler.js";

const mocks = vi.hoisted(() => ({
  findUser: vi.fn(),
  findFriendship: vi.fn(),
  createFriendship: vi.fn(),
  findFriendshipById: vi.fn(),
  updateFriendships: vi.fn(),
  listFriendships: vi.fn(),
}));

vi.mock("../lib/prisma.js", () => {
  const transaction = {
    $queryRaw: vi.fn(),
    user: {
      findMany: mocks.findUser,
    },
    friendship: {
      findFirst: mocks.findFriendship,
      findUnique: mocks.findFriendshipById,
      findMany: mocks.listFriendships,
      create: mocks.createFriendship,
      updateMany: mocks.updateFriendships,
    },
  };
  return { prisma: { ...transaction, $transaction: (run: (tx: typeof transaction) => unknown) => run(transaction) } };
});

import { acceptFriendRequest, declineFriendRequest, getOutgoingRequests, sendFriendRequest } from "../friends/friend-service.js";

const currentUser = {
  id: "user_current",
  email: "current@example.com",
  name: "Current User",
};

const targetUser = {
  id: "user_target",
  email: "target@example.com",
  name: "Target User",
};

describe("sendFriendRequest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findUser.mockResolvedValue([targetUser]);
    mocks.findFriendship.mockResolvedValue(null);
    mocks.createFriendship.mockResolvedValue({ id: "friendship_1" });
    mocks.updateFriendships.mockResolvedValue({ count: 1 });
  });

  it("returns a structured user-not-found result", async () => {
    mocks.findUser.mockResolvedValue([]);

    await expect(sendFriendRequest(currentUser.id, "missing@example.com")).resolves.toEqual({
      ok: false,
      code: "USER_NOT_FOUND",
      message: "No Spenza account was found for this email",
    });
    expect(mocks.createFriendship).not.toHaveBeenCalled();
  });

  it("declines a request when a case-insensitive lookup matches multiple legacy accounts", async () => {
    mocks.findUser.mockResolvedValue([targetUser, { id: "duplicate_legacy_user" }]);

    await expect(sendFriendRequest(currentUser.id, targetUser.email)).resolves.toMatchObject({
      ok: false, code: "USER_NOT_FOUND",
    });
    expect(mocks.createFriendship).not.toHaveBeenCalled();
  });

  it("returns a structured result when adding yourself", async () => {
    mocks.findUser.mockResolvedValue([currentUser]);

    await expect(sendFriendRequest(currentUser.id, " CURRENT@example.com ")).resolves.toMatchObject({
      ok: false,
      code: "CANNOT_ADD_SELF",
    });
    expect(mocks.createFriendship).not.toHaveBeenCalled();
  });

  it("returns a structured result for an accepted friendship", async () => {
    mocks.findFriendship.mockResolvedValue({ status: "ACCEPTED" });

    await expect(sendFriendRequest(currentUser.id, targetUser.email)).resolves.toMatchObject({
      ok: false,
      code: "ALREADY_FRIENDS",
    });
    expect(mocks.createFriendship).not.toHaveBeenCalled();
  });

  it("returns a structured result when a request already exists", async () => {
    mocks.findFriendship.mockResolvedValue({ status: "PENDING" });

    await expect(sendFriendRequest(currentUser.id, targetUser.email)).resolves.toMatchObject({
      ok: false,
      code: "REQUEST_ALREADY_EXISTS",
    });
    expect(mocks.createFriendship).not.toHaveBeenCalled();
  });

  it("returns a structured result if concurrent creation hits the unique constraint", async () => {
    mocks.createFriendship.mockRejectedValue({ code: "P2002" });

    await expect(sendFriendRequest(currentUser.id, targetUser.email)).resolves.toMatchObject({
      ok: false,
      code: "REQUEST_ALREADY_EXISTS",
    });
  });

  it("creates a pending friend request for a valid target", async () => {
    await expect(sendFriendRequest(currentUser.id, targetUser.email)).resolves.toEqual({
      ok: true,
      friendshipId: "friendship_1",
    });
    expect(mocks.createFriendship).toHaveBeenCalledWith({
      data: {
        user1Id: currentUser.id,
        user2Id: targetUser.id,
        status: "PENDING",
      },
      select: { id: true },
    });
  });

  it("does not hide unexpected persistence errors", async () => {
    const persistenceError = new Error("database unavailable");
    mocks.createFriendship.mockRejectedValue(persistenceError);

    await expect(sendFriendRequest(currentUser.id, targetUser.email)).rejects.toBe(persistenceError);
  });
});

describe("incoming friend request lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateFriendships.mockResolvedValue({ count: 1 });
  });

  it("accepts a pending request only as its recipient", async () => {
    mocks.findFriendshipById.mockResolvedValue({ id: "request_1", user1Id: targetUser.id, user2Id: currentUser.id, status: "PENDING" });
    await expect(acceptFriendRequest(currentUser.id, "request_1")).resolves.toEqual({ ok: true });
    expect(mocks.updateFriendships).toHaveBeenCalledWith({
      where: { id: "request_1", user2Id: currentUser.id, status: "PENDING" },
      data: { status: "ACCEPTED" },
    });
  });

  it("rejects an incoming request without deleting its audit state", async () => {
    mocks.findFriendshipById.mockResolvedValue({ id: "request_1", user1Id: targetUser.id, user2Id: currentUser.id, status: "PENDING" });
    await expect(declineFriendRequest(currentUser.id, "request_1")).resolves.toEqual({ ok: true });
    expect(mocks.updateFriendships).toHaveBeenCalledWith({
      where: { id: "request_1", user2Id: currentUser.id, status: "PENDING" },
      data: { status: "DECLINED" },
    });
  });

  it("does not allow the sender to accept their outgoing request", async () => {
    mocks.findFriendshipById.mockResolvedValue({ id: "request_1", user1Id: currentUser.id, user2Id: targetUser.id, status: "PENDING" });
    await expect(acceptFriendRequest(currentUser.id, "request_1")).resolves.toMatchObject({ ok: false, code: "REQUEST_NOT_FOUND" });
    expect(mocks.updateFriendships).not.toHaveBeenCalled();
  });

  it("returns a structured result when a request was handled concurrently", async () => {
    mocks.findFriendshipById.mockResolvedValue({ id: "request_1", user1Id: targetUser.id, user2Id: currentUser.id, status: "PENDING" });
    mocks.updateFriendships.mockResolvedValue({ count: 0 });
    await expect(acceptFriendRequest(currentUser.id, "request_1")).resolves.toMatchObject({ ok: false, code: "REQUEST_ALREADY_HANDLED" });
  });

  it("lists outgoing requests using the internal actor", async () => {
    mocks.listFriendships.mockResolvedValue([]);
    await expect(getOutgoingRequests(currentUser.id)).resolves.toEqual([]);
    expect(mocks.listFriendships).toHaveBeenCalledWith(expect.objectContaining({
      where: { user1Id: currentUser.id, status: "PENDING" },
    }));
  });
});

it("takes the request owner from the authenticated actor and refuses a body-supplied owner", async () => {
  const app = express().use(express.json());
  const resolve = vi.fn().mockResolvedValue(currentUser.id);
  app.use((req, _res, next) => {
    req.actor = { clerkSubject: "verified" };
    next();
  });
  app.use(createFriendsRouter(resolve), errorHandler);
  const response = await request(app).post("/v1/friend-requests").send({ email: targetUser.email, owner: "other" });
  expect(response.status).toBe(400);
  expect(response.headers["cache-control"]).toBe("private, no-store");
  expect(resolve).toHaveBeenCalledOnce();
});
