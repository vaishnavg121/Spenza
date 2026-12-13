import { z } from "zod";

export const SendFriendRequestSchema = z.object({ email: z.string().trim().max(254).pipe(z.email()) }).strict();
export const FriendRequestActionSchema = z.enum(["accept", "decline"]);

export type FriendContact = { id: string; name: string; email: string; image: string | null };
export type IncomingFriendRequest = { id: string; user1: FriendContact };
export type OutgoingFriendRequest = { id: string; user2: FriendContact };
