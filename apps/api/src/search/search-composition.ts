import { prisma } from "../lib/prisma.js";
import { PrismaSearchRepository } from "./search-repository.js";
import { SearchService } from "./search-service.js";

export const searchService = new SearchService(new PrismaSearchRepository(prisma));

export function createSearchService(): SearchService {
  return searchService;
}
