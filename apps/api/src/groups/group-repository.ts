import { PrismaClient, Prisma, Group, GroupMember, GroupRole, Activity } from "@prisma/client";
import { CreateGroupInput, UpdateGroupInput } from "@spenza/contracts";
import { ConflictError } from "../errors/app-error.js";

export interface GroupWithMembers extends Group {
  members: (GroupMember & {
    user: {
      id: string;
      name: string;
      email: string;
      image: string | null;
    };
  })[];
  _count?: {
    expenses: number;
  };
}

interface GroupDataAccess {
  createGroup(userId: string, data: CreateGroupInput): Promise<GroupWithMembers>;
  findGroupById(groupId: string): Promise<GroupWithMembers | null>;
  findGroupsByUserId(userId: string, archived?: boolean): Promise<GroupWithMembers[]>;
  updateGroup(groupId: string, data: UpdateGroupInput): Promise<GroupWithMembers>;
  findMember(groupId: string, userId: string): Promise<GroupMember | null>;
  addMember(groupId: string, userId: string, role: GroupRole): Promise<GroupMember>;
  removeMember(groupId: string, userId: string): Promise<void>;
  updateMemberRole(groupId: string, userId: string, role: GroupRole): Promise<void>;
  countAdmins(groupId: string): Promise<number>;
  hasFinancialHistory(groupId: string, userId: string): Promise<boolean>;
  findAcceptedFriend(userId: string, friendUserId: string): Promise<{ id: string; name: string; email: string; image: string | null } | null>;
  createActivity(userId: string, groupId: string, action: "GROUP_CREATED" | "USER_JOINED", details?: Record<string, unknown>): Promise<Activity>;
}

export interface GroupRepository extends GroupDataAccess {
  withTransaction<T>(work: (transaction: GroupDataAccess) => Promise<T>): Promise<T>;
}

export class DuplicateGroupMemberError extends Error {
  constructor() {
    super("Group member already exists");
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

class PrismaGroupDataAccess implements GroupDataAccess {
  constructor(private readonly prisma: Prisma.TransactionClient) {}

  async createGroup(userId: string, data: CreateGroupInput): Promise<GroupWithMembers> {
    return this.prisma.group.create({
      data: {
        name: data.name,
        description: data.description || null,
        currency: data.currency,
        imageUrl: data.imageUrl || null,
        members: {
          create: {
            userId,
            role: "ADMIN",
          },
        },
        activities: {
          create: {
            userId,
            action: "GROUP_CREATED",
            details: { name: data.name },
          },
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, image: true },
            },
          },
        },
        _count: {
          select: { expenses: true },
        },
      },
    });
  }

  async findGroupById(groupId: string): Promise<GroupWithMembers | null> {
    return this.prisma.group.findUnique({
      where: { id: groupId },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, image: true },
            },
          },
        },
        _count: {
          select: { expenses: true },
        },
      },
    });
  }

  async findGroupsByUserId(userId: string, archived = false): Promise<GroupWithMembers[]> {
    return this.prisma.group.findMany({
      where: {
        members: {
          some: {
            userId,
          },
        },
        isArchived: archived,
      },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, image: true },
            },
          },
        },
        _count: {
          select: { expenses: true },
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
    });
  }

  async updateGroup(groupId: string, data: UpdateGroupInput): Promise<GroupWithMembers> {
    return this.prisma.group.update({
      where: { id: groupId },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl }),
        ...(data.currency !== undefined && { currency: data.currency }),
        ...(data.isArchived !== undefined && { isArchived: data.isArchived }),
        ...(data.isArchived === true && { inviteLink: null }),
      },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, image: true },
            },
          },
        },
        _count: {
          select: { expenses: true },
        },
      },
    });
  }

  async findMember(groupId: string, userId: string): Promise<GroupMember | null> {
    return this.prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId,
          userId,
        },
      },
    });
  }

  async addMember(groupId: string, userId: string, role: GroupRole): Promise<GroupMember> {
    try {
      return await this.prisma.groupMember.create({
        data: {
          groupId,
          userId,
          role,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new DuplicateGroupMemberError();
      }
      throw error;
    }
  }

  async removeMember(groupId: string, userId: string): Promise<void> {
    await this.prisma.groupMember.delete({
      where: {
        groupId_userId: {
          groupId,
          userId,
        },
      },
    });
  }

  async updateMemberRole(groupId: string, userId: string, role: GroupRole): Promise<void> {
    await this.prisma.groupMember.update({
      where: { groupId_userId: { groupId, userId } },
      data: { role },
    });
  }

  async countAdmins(groupId: string): Promise<number> {
    return this.prisma.groupMember.count({
      where: {
        groupId,
        role: "ADMIN",
      },
    });
  }

  async hasFinancialHistory(groupId: string, userId: string): Promise<boolean> {
    const [expenseCount, settlementCount] = await Promise.all([
      this.prisma.expense.count({
        where: {
          groupId,
          OR: [
            { creatorId: userId },
            { payments: { some: { userId } } },
            { splits: { some: { userId } } },
          ],
        },
      }),
      this.prisma.settlement.count({
        where: { groupId, OR: [{ payerId: userId }, { payeeId: userId }] },
      }),
    ]);
    return expenseCount > 0 || settlementCount > 0;
  }

  async findAcceptedFriend(userId: string, friendUserId: string): Promise<{ id: string; name: string; email: string; image: string | null } | null> {
    const friendship = await this.prisma.friendship.findFirst({
      where: {
        status: "ACCEPTED",
        OR: [
          { user1Id: userId, user2Id: friendUserId },
          { user1Id: friendUserId, user2Id: userId },
        ],
      },
      include: {
        user1: { select: { id: true, name: true, email: true, image: true } },
        user2: { select: { id: true, name: true, email: true, image: true } },
      },
    });

    if (!friendship) return null;
    return friendship.user1Id === userId ? friendship.user2 : friendship.user1;
  }

  async createActivity(userId: string, groupId: string, action: "GROUP_CREATED" | "USER_JOINED", details?: Record<string, unknown>): Promise<Activity> {
    return this.prisma.activity.create({
      data: {
        userId,
        groupId,
        action,
        details: (details as Prisma.InputJsonValue) || {},
      },
    });
  }
}

export class PrismaGroupRepository extends PrismaGroupDataAccess implements GroupRepository {
  constructor(private readonly client: PrismaClient) {
    super(client);
  }

  async withTransaction<T>(work: (transaction: GroupDataAccess) => Promise<T>): Promise<T> {
    try {
      return await this.client.$transaction(
        (transaction) => work(new PrismaGroupDataAccess(transaction)),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        throw new ConflictError("The group changed during this operation. Try again.", "GROUP_WRITE_CONFLICT");
      }
      throw error;
    }
  }
}
