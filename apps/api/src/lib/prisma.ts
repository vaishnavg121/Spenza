import { PrismaClient } from "@prisma/client";

// The HTTP process uses a single PostgreSQL connection pool across its repositories.
export const prisma = new PrismaClient();
