import { clerkClient } from "@clerk/express";
import type { TrustedClerkIdentity } from "./identity-service.js";
import { UnauthorizedError } from "../errors/app-error.js";

export async function getTrustedClerkIdentity(clerkSubjectId: string): Promise<TrustedClerkIdentity> {
  try {
    const user = await clerkClient.users.getUser(clerkSubjectId);
    const email = user.emailAddresses.find((entry) => entry.id === user.primaryEmailAddressId);
    if (email?.verification?.status !== "verified") {
      throw new UnauthorizedError("Verify your primary email address to continue.", "UNVERIFIED_EMAIL");
    }
    return {
      clerkSubjectId,
      primaryVerifiedEmail: email.emailAddress.trim().toLowerCase(),
      displayName: [user.firstName, user.lastName].filter(Boolean).join(" ") || null,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) throw error;
    throw new UnauthorizedError("Failed to resolve Clerk identity", "INVALID_CLERK_IDENTITY");
  }
}
