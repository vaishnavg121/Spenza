import { Prisma, PrismaClient } from "@prisma/client";
import { ConflictError } from "../errors/app-error.js";
import { lockFriendship } from "../friends/friendship-lock.js";

type InviteWriteFailure = "NOT_FOUND" | "FORBIDDEN";

export type InviteContext = {
  groupId: string;
  groupName: string;
  currency: string;
  inviterId: string;
  inviterName: string;
};

export type AcceptInviteResult = {
  alreadyMember: boolean;
  friendshipChanged: boolean;
};

export interface GroupInviteRepository {
  storeInviteHash(groupId: string, actorUserId: string, inviteHash: string): Promise<"SAVED" | "ARCHIVED" | InviteWriteFailure>;
  revokeInviteHash(groupId: string, actorUserId: string): Promise<"REVOKED" | InviteWriteFailure>;
  findInviteContext(groupId: string, inviterId: string, inviteHash: string): Promise<InviteContext | null>;
  acceptInvite(groupId: string, inviterId: string, joinerId: string, inviteHash: string): Promise<AcceptInviteResult | null>;
}

export class PrismaGroupInviteRepository implements GroupInviteRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async storeInviteHash(groupId: string, actorUserId: string, inviteHash: string) {
    return this.withTransaction(async (transaction) => {
      const group = await transaction.group.findUnique({
        where: { id: groupId },
        select: {
          isArchived: true,
          members: { where: { userId: actorUserId }, select: { role: true } },
        },
      });
      const role = group?.members[0]?.role;
      if (!group || !role) return "NOT_FOUND";
      if (role !== "ADMIN") return "FORBIDDEN";
      if (group.isArchived) return "ARCHIVED";
      await transaction.group.update({ where: { id: groupId }, data: { inviteLink: inviteHash } });
      return "SAVED";
    });
  }

  async revokeInviteHash(groupId: string, actorUserId: string) {
    return this.withTransaction(async (transaction) => {
      const member = await transaction.groupMember.findUnique({
        where: { groupId_userId: { groupId, userId: actorUserId } },
        select: { role: true },
      });
      if (!member) return "NOT_FOUND";
      if (member.role !== "ADMIN") return "FORBIDDEN";
      await transaction.group.update({ where: { id: groupId }, data: { inviteLink: null } });
      return "REVOKED";
    });
  }

  private async withTransaction<T>(work: (transaction: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        throw new ConflictError("The group changed during this operation. Try again.", "GROUP_WRITE_CONFLICT");
      }
      throw error;
    }
  }

  async findInviteContext(groupId: string, inviterId: string, inviteHash: string): Promise<InviteContext | null> {
    const group = await this.prisma.group.findFirst({
      where: { id: groupId, inviteLink: inviteHash, isArchived: false },
      select: {
        id: true,
        name: true,
        currency: true,
        members: {
          where: { userId: inviterId, role: "ADMIN" },
          select: { user: { select: { id: true, name: true } } },
          take: 1,
        },
      },
    });
    const inviter = group?.members[0]?.user;
    if (!group || !inviter) return null;
    return {
      groupId: group.id,
      groupName: group.name,
      currency: group.currency,
      inviterId: inviter.id,
      inviterName: inviter.name,
    };
  }

  async acceptInvite(
    groupId: string,
    inviterId: string,
    joinerId: string,
    inviteHash: string,
  ): Promise<AcceptInviteResult | null> {
    return this.withTransaction(async (transaction) => {
      const context = await transaction.group.findFirst({
        where: {
          id: groupId,
          inviteLink: inviteHash,
          isArchived: false,
          members: { some: { userId: inviterId, role: "ADMIN" } },
        },
        select: { id: true },
      });
      if (!context) return null;

      const membership = await transaction.groupMember.createMany({
        data: [{ groupId, userId: joinerId, role: "MEMBER" }],
        skipDuplicates: true,
      });

      let friendshipChanged = false;
      if (inviterId !== joinerId) {
        await lockFriendship(transaction, inviterId, joinerId);
        const existing = await transaction.friendship.findFirst({
          where: {
            OR: [
              { user1Id: inviterId, user2Id: joinerId },
              { user1Id: joinerId, user2Id: inviterId },
            ],
          },
          select: { id: true, status: true },
        });
        if (existing) {
          if (existing.status !== "ACCEPTED") {
            await transaction.friendship.update({ where: { id: existing.id }, data: { status: "ACCEPTED" } });
            friendshipChanged = true;
          }
        } else {
          const [user1Id, user2Id] = inviterId < joinerId ? [inviterId, joinerId] : [joinerId, inviterId];
          await transaction.friendship.upsert({
            where: { user1Id_user2Id: { user1Id, user2Id } },
            update: { status: "ACCEPTED" },
            create: { user1Id, user2Id, status: "ACCEPTED" },
          });
          friendshipChanged = true;
        }
      }

      if (membership.count === 1) {
        await transaction.activity.create({
          data: {
            userId: joinerId,
            groupId,
            action: "USER_JOINED",
            details: { source: "GROUP_INVITE", inviterId },
          },
        });
      }

      return { alreadyMember: membership.count === 0, friendshipChanged };
    });
  }
}
