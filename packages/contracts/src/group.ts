import { z } from "zod";
import { DEFAULT_CURRENCY, SUPPORTED_GROUP_CURRENCIES } from "./currency.js";

const GroupCurrencySchema = z.string().transform((value) => value.toUpperCase()).pipe(z.enum(SUPPORTED_GROUP_CURRENCIES));

export const CreateGroupSchema = z.object({
  name: z.string().trim().min(2, "Group name must be at least 2 characters").max(100),
  description: z.string().trim().max(500).optional(),
  currency: GroupCurrencySchema.default(DEFAULT_CURRENCY),
  imageUrl: z.string().url("Invalid image URL").optional(),
}).strict();
export type CreateGroupInput = z.infer<typeof CreateGroupSchema>;

export const UpdateGroupSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  currency: GroupCurrencySchema.optional(),
  isArchived: z.boolean().optional(),
}).strict();
export type UpdateGroupInput = z.infer<typeof UpdateGroupSchema>;

export const GroupMemberUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  image: z.string().nullable().optional(),
});
export type GroupMemberUser = z.infer<typeof GroupMemberUserSchema>;

export const GroupMemberResponseSchema = z.object({
  id: z.string(),
  groupId: z.string(),
  userId: z.string(),
  role: z.enum(["ADMIN", "MEMBER"]),
  isFavorite: z.boolean(),
  createdAt: z.string(),
  user: GroupMemberUserSchema,
});
export type GroupMemberResponse = z.infer<typeof GroupMemberResponseSchema>;

export const GroupResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  imageUrl: z.string().nullable(),
  currency: z.string(),
  inviteLink: z.string().nullable(),
  isArchived: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  members: z.array(GroupMemberResponseSchema),
  _count: z
    .object({
      expenses: z.number().optional(),
    })
    .optional(),
});
export type GroupResponse = z.infer<typeof GroupResponseSchema>;

export const AddGroupMemberSchema = z.object({
  userId: z.string().trim().min(1, "Friend user ID is required"),
}).strict();
export type AddGroupMemberInput = z.infer<typeof AddGroupMemberSchema>;
