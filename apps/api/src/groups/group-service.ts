import { CreateGroupInput, UpdateGroupInput, AddGroupMemberInput, GroupResponse } from "@spenza/contracts";
import { DuplicateGroupMemberError, GroupRepository, GroupWithMembers } from "./group-repository.js";
import { NotFoundError, ForbiddenError, ConflictError } from "../errors/app-error.js";

export class GroupService {
  constructor(private readonly repository: GroupRepository) {}

  async createGroup(actorUserId: string, data: CreateGroupInput): Promise<GroupResponse> {
    const group = await this.repository.createGroup(actorUserId, data);
    return this.serializeGroup(group);
  }

  async getUserGroups(actorUserId: string, archived = false): Promise<GroupResponse[]> {
    const groups = await this.repository.findGroupsByUserId(actorUserId, archived);
    return groups.map((g) => this.serializeGroup(g));
  }

  async getGroupById(actorUserId: string, groupId: string): Promise<GroupResponse> {
    const group = await this.repository.findGroupById(groupId);
    if (!group) {
      throw new NotFoundError("Group not found");
    }

    // Object-level authorization: actor MUST be a member
    const isMember = group.members.some((m) => m.userId === actorUserId);
    if (!isMember) {
      throw new NotFoundError("Group not found");
    }

    return this.serializeGroup(group);
  }

  async updateGroup(actorUserId: string, groupId: string, data: UpdateGroupInput): Promise<GroupResponse> {
    return this.repository.withTransaction(async (transaction) => {
      const group = await transaction.findGroupById(groupId);
      const member = group?.members.find((entry) => entry.userId === actorUserId);
      if (!group || !member) throw new NotFoundError("Group not found");
      if (member.role !== "ADMIN") {
        throw new ForbiddenError("Only group administrators can update group details");
      }

      if (data.currency !== undefined && data.currency !== group.currency) {
        throw new ConflictError("A group’s currency is fixed when it’s created.", "GROUP_CURRENCY_IMMUTABLE");
      }

      return this.serializeGroup(await transaction.updateGroup(groupId, data));
    });
  }

  async addGroupMember(actorUserId: string, groupId: string, input: AddGroupMemberInput): Promise<GroupResponse> {
    return this.repository.withTransaction(async (transaction) => {
      const group = await transaction.findGroupById(groupId);
      const actorMember = group?.members.find((entry) => entry.userId === actorUserId);
      if (!group || !actorMember) throw new NotFoundError("Group not found");
      if (actorMember.role !== "ADMIN") {
        throw new ForbiddenError("Only group administrators can add new members");
      }
      if (group.isArchived) {
        throw new ConflictError("Restore the group before adding members", "GROUP_ARCHIVED");
      }
      if (group.members.some((entry) => entry.userId === input.userId)) {
        throw new ConflictError("User is already a member of this group", "GROUP_MEMBER_ALREADY_EXISTS");
      }
      const targetUser = await transaction.findAcceptedFriend(actorUserId, input.userId);
      if (!targetUser) {
        throw new ForbiddenError("Only accepted friends can be added to a group", "ACCEPTED_FRIEND_REQUIRED");
      }

      try {
        await transaction.addMember(groupId, targetUser.id, "MEMBER");
      } catch (error) {
        if (error instanceof DuplicateGroupMemberError) {
          throw new ConflictError("User is already a member of this group", "GROUP_MEMBER_ALREADY_EXISTS");
        }
        throw error;
      }
      await transaction.createActivity(targetUser.id, groupId, "USER_JOINED", { name: targetUser.name });

      const updated = await transaction.findGroupById(groupId);
      if (!updated) throw new NotFoundError("Group not found");
      return this.serializeGroup(updated);
    });
  }

  async removeGroupMember(actorUserId: string, groupId: string, targetUserId: string): Promise<void> {
    await this.repository.withTransaction(async (transaction) => {
      const actorMember = await transaction.findMember(groupId, actorUserId);
      if (!actorMember) throw new NotFoundError("Group not found");
      const leaving = actorUserId === targetUserId;
      if (!leaving && actorMember.role !== "ADMIN") {
        throw new ForbiddenError("Only group administrators can remove other members");
      }
      const targetMember = leaving ? actorMember : await transaction.findMember(groupId, targetUserId);
      if (!targetMember) throw new NotFoundError("Member not found in group");

      if (targetMember.role === "ADMIN" && await transaction.countAdmins(groupId) <= 1) {
        throw new ConflictError(
          leaving
            ? "Transfer ownership to another member before leaving."
            : "The sole administrator cannot be removed",
          "SOLE_ADMIN_REQUIRED",
        );
      }

      // Active membership is required to retain access to a member's financial history.
      if (await transaction.hasFinancialHistory(groupId, targetUserId)) {
        throw new ConflictError(
          "This member has expense or settlement history and cannot be removed safely",
          "MEMBER_HAS_FINANCIAL_HISTORY",
        );
      }
      await transaction.removeMember(groupId, targetUserId);
    });
  }

  async transferOwnership(actorUserId: string, groupId: string, targetUserId: string): Promise<GroupResponse> {
    return this.repository.withTransaction(async (transaction) => {
      const group = await transaction.findGroupById(groupId);
      const actor = group?.members.find((member) => member.userId === actorUserId);
      if (!group || !actor) throw new NotFoundError("Group not found");
      if (actor.role !== "ADMIN") throw new ForbiddenError("Only group administrators can transfer ownership");
      if (group.isArchived) throw new ConflictError("Restore the group before transferring ownership", "GROUP_ARCHIVED");
      if (actorUserId === targetUserId) {
        throw new ConflictError("Choose another group member", "INVALID_OWNERSHIP_TRANSFER");
      }
      const target = group.members.find((member) => member.userId === targetUserId);
      if (!target) throw new NotFoundError("Member not found in group");

      await transaction.updateMemberRole(groupId, targetUserId, "ADMIN");
      await transaction.updateMemberRole(groupId, actorUserId, "MEMBER");
      const updated = await transaction.findGroupById(groupId);
      if (!updated) throw new NotFoundError("Group not found");
      return this.serializeGroup(updated);
    });
  }

  private serializeGroup(group: GroupWithMembers): GroupResponse {
    return {
      id: group.id,
      name: group.name,
      description: group.description,
      imageUrl: group.imageUrl,
      currency: group.currency,
      // The database column temporarily stores only the active invite token hash.
      // Never expose that server-side verifier through the group response.
      inviteLink: null,
      isArchived: group.isArchived,
      createdAt: group.createdAt.toISOString(),
      updatedAt: group.updatedAt.toISOString(),
      members: group.members.map((m) => ({
        id: m.id,
        groupId: m.groupId,
        userId: m.userId,
        role: m.role as "ADMIN" | "MEMBER",
        isFavorite: m.isFavorite,
        createdAt: m.createdAt.toISOString(),
        user: {
          id: m.user.id,
          name: m.user.name,
          email: m.user.email,
          image: m.user.image,
        },
      })),
      _count: group._count,
    };
  }
}
