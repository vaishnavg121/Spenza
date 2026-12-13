import type { Prisma } from "@prisma/client";

export async function lockFriendship(transaction: Prisma.TransactionClient, first: string, second: string) {
  const pair = JSON.stringify([first, second].sort());
  await transaction.$queryRaw`SELECT 1::int AS locked FROM pg_advisory_xact_lock(hashtextextended(${pair}, 0))`;
}
