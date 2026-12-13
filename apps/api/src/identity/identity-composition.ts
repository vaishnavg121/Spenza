import { prisma } from "../lib/prisma.js";
import { createPrismaIdentityRepository } from "./identity-repository.js";
import { IdentityService } from "./identity-service.js";

export const identityRepository = createPrismaIdentityRepository(prisma);
export const identityService = new IdentityService(identityRepository);
