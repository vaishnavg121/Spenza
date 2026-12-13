import { prisma } from "../lib/prisma.js";
import { PrismaExpenseRepository } from "./expense-repository.js";
import { ExpenseService } from "./expense-service.js";

export const expenseRepository = new PrismaExpenseRepository(prisma);
export const expenseService = new ExpenseService(expenseRepository);
