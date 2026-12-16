import { DEFAULT_CURRENCY } from "@spenza/contracts";
import type { User } from "@prisma/client";
import { randomUUID } from "node:crypto";
import type { IdentityRepository } from "./identity-repository.js";
import { AppError, ConflictError } from "../errors/app-error.js";

export type TrustedClerkIdentity = { clerkSubjectId: string; primaryVerifiedEmail: string; displayName?: string | null };
export type IdentityResolution = { kind: "resolved"; user: User } | { kind: "legacy-reconciliation-required" };
export class IdentityConflictError extends ConflictError {
  constructor(message = "Identity conflict", code = "IDENTITY_CONFLICT") {
    super(message, code);
  }
}
export class IdentityRepositoryError extends AppError {
  constructor(message = "Identity resolution failed", code = "IDENTITY_RESOLUTION_FAILED") {
    super(500, code, message);
  }
}
const isUniqueViolation = (error: unknown) => typeof error === "object" && error !== null && "code" in error && error.code === "P2002";

export class IdentityService {
  constructor(private readonly repository: IdentityRepository) {}
  async resolve(identity: TrustedClerkIdentity): Promise<IdentityResolution> {
    let existing: User | null;
    try { existing = await this.repository.findByClerkSubjectId(identity.clerkSubjectId); } catch { throw new IdentityRepositoryError(); }
    if (existing) return this.resolveExisting(existing, identity.primaryVerifiedEmail);
    let candidates: User[];
    try { candidates = await this.repository.findLegacyCandidatesByEmail(identity.primaryVerifiedEmail); } catch { throw new IdentityRepositoryError(); }
    if (candidates.length > 0) return { kind: "legacy-reconciliation-required" };
    try {
      const user = await this.repository.createUser({
        id: randomUUID(),
        clerkSubjectId: identity.clerkSubjectId,
        email: identity.primaryVerifiedEmail,
        emailVerified: true,
        currency: DEFAULT_CURRENCY,
        name: identity.displayName?.trim() || "Spenza user",
      });
      return { kind: "resolved", user };
    } catch (error) {
      if (!isUniqueViolation(error)) throw new IdentityRepositoryError();
      const raced = await this.repository.findByClerkSubjectId(identity.clerkSubjectId);
      if (raced) return this.resolveExisting(raced, identity.primaryVerifiedEmail);
      throw new IdentityConflictError();
    }
  }

  private async resolveExisting(user: User, email: string): Promise<IdentityResolution> {
    if (user.email === email && user.emailVerified) return { kind: "resolved", user };
    try {
      if (user.email !== email && (await this.repository.findLegacyCandidatesByEmail(email)).length > 0) {
        return { kind: "legacy-reconciliation-required" };
      }
      const updated = await this.repository.syncVerifiedEmail(user.id, email);
      return { kind: "resolved", user: updated };
    } catch (error) {
      if (isUniqueViolation(error)) throw new IdentityConflictError();
      throw new IdentityRepositoryError();
    }
  }
}
