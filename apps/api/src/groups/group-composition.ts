import { prisma } from "../lib/prisma.js";
import { PrismaGroupRepository } from "./group-repository.js";
import { GroupService } from "./group-service.js";

export const groupRepository = new PrismaGroupRepository(prisma);
export const groupService = new GroupService(groupRepository);
