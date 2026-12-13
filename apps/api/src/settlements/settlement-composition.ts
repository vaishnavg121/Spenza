import { prisma } from "../lib/prisma.js";
import { PrismaSettlementRepository } from "./settlement-repository.js";
import { SettlementService } from "./settlement-service.js";

export const settlementRepository = new PrismaSettlementRepository(prisma);
export const settlementService = new SettlementService(settlementRepository);
