import { prisma } from "../lib/prisma.js";
import { z } from "zod";
import { lockFriendship } from "./friendship-lock.js";

const FriendEmailSchema = z.string().trim().email();

export type FriendRequestFailureCode =
  | "INVALID_EMAIL"
  | "CANNOT_ADD_SELF"
  | "USER_NOT_FOUND"
  | "ALREADY_FRIENDS"
  | "REQUEST_ALREADY_EXISTS";

export type SendFriendRequestResult =
  | { ok: true; friendshipId: string }
  | { ok: false; code: FriendRequestFailureCode; message: string };

export type FriendRequestMutationFailureCode =
  | "INVALID_REQUEST"
  | "REQUEST_NOT_FOUND"
  | "REQUEST_ALREADY_HANDLED";

export type FriendRequestMutationResult =
  | { ok: true }
  | { ok: false; code: FriendRequestMutationFailureCode; message: string };

function friendRequestFailure(
  code: FriendRequestFailureCode,
  message: string,
): SendFriendRequestResult {
  return { ok: false, code, message };
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function sendFriendRequest(actorId: string, email: string): Promise<SendFriendRequestResult> {
  const parsedEmail = FriendEmailSchema.safeParse(email);
  if (!parsedEmail.success) {
    return friendRequestFailure("INVALID_EMAIL", "Enter a valid email address");
  }

  const normalizedEmail = parsedEmail.data.toLowerCase();
  const matches = await prisma.user.findMany({
    where: { email: { equals: normalizedEmail, mode: "insensitive" } },
    select: { id: true },
    take: 2,
  });

  if (matches.length !== 1) {
    return friendRequestFailure("USER_NOT_FOUND", "No Spenza account was found for this email");
  }
  const [targetUser] = matches;

  if (targetUser.id === actorId) {
    return friendRequestFailure("CANNOT_ADD_SELF", "You cannot send a friend request to yourself");
  }

  try {
    return await prisma.$transaction(async (transaction) => {
      await lockFriendship(transaction, actorId, targetUser.id);
      const existing = await transaction.friendship.findFirst({
        where: { OR: [{ user1Id: actorId, user2Id: targetUser.id }, { user1Id: targetUser.id, user2Id: actorId }] },
      });

      if (existing?.status === "ACCEPTED") return friendRequestFailure("ALREADY_FRIENDS", "You are already friends");
      if (existing) return friendRequestFailure("REQUEST_ALREADY_EXISTS", "A friend request already exists");

      const friendship = await transaction.friendship.create({
        data: { user1Id: actorId, user2Id: targetUser.id, status: "PENDING" },
        select: { id: true },
      });
      return { ok: true, friendshipId: friendship.id };
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return friendRequestFailure("REQUEST_ALREADY_EXISTS", "A friend request already exists");
    }
    throw error;
  }
}

export function acceptFriendRequest(actorId: string, friendshipId: string): Promise<FriendRequestMutationResult> {
  return respondToFriendRequest(actorId, friendshipId, "ACCEPTED");
}

export function declineFriendRequest(actorId: string, friendshipId: string): Promise<FriendRequestMutationResult> {
  return respondToFriendRequest(actorId, friendshipId, "DECLINED");
}

async function respondToFriendRequest(actorId: string, friendshipId: string, status: "ACCEPTED" | "DECLINED"): Promise<FriendRequestMutationResult> {
  if (!z.string().min(1).max(200).safeParse(friendshipId).success) {
    return { ok: false, code: "INVALID_REQUEST", message: "Invalid friend request" };
  }

  const friendship = await prisma.friendship.findUnique({
    where: { id: friendshipId },
  });

  if (!friendship || friendship.user2Id !== actorId) {
    return { ok: false, code: "REQUEST_NOT_FOUND", message: "Friend request not found" };
  }
  if (friendship.status !== "PENDING") {
    return { ok: false, code: "REQUEST_ALREADY_HANDLED", message: "This friend request was already handled" };
  }
  const updated = await prisma.friendship.updateMany({
    where: { id: friendshipId, user2Id: actorId, status: "PENDING" },
    data: { status },
  });
  if (updated.count !== 1) {
    return { ok: false, code: "REQUEST_ALREADY_HANDLED", message: "This friend request was already handled" };
  }

  return { ok: true };
}

export async function getFriends(actorId: string) {
  const friendships = await prisma.friendship.findMany({
    where: {
      OR: [
        { user1Id: actorId },
        { user2Id: actorId },
      ],
      status: "ACCEPTED",
    },
    include: {
      user1: { select: { id: true, name: true, email: true, image: true } },
      user2: { select: { id: true, name: true, email: true, image: true } },
    },
  });

  // Map to just the "other" user
  return friendships.map((f) => {
    return f.user1Id === actorId ? f.user2 : f.user1;
  });
}

export async function getPendingRequests(actorId: string) {
  return prisma.friendship.findMany({
    where: {
      user2Id: actorId,
      status: "PENDING",
    },
    select: {
      id: true,
      user1: { select: { id: true, name: true, email: true, image: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getOutgoingRequests(actorId: string) {
  return prisma.friendship.findMany({
    where: { user1Id: actorId, status: "PENDING" },
    select: {
      id: true,
      user2: { select: { id: true, name: true, email: true, image: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}
