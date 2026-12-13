import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTrustedClerkIdentity } from "../identity/clerk-identity.js";

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }));

vi.mock("@clerk/express", () => ({ clerkClient: { users: { getUser } } }));

describe("trusted Clerk identity", () => {
  beforeEach(() => getUser.mockReset());

  it("uses the verified primary address and normalizes its case", async () => {
    getUser.mockResolvedValue({
      primaryEmailAddressId: "primary",
      emailAddresses: [
        { id: "other", emailAddress: "other@example.com", verification: { status: "verified" } },
        { id: "primary", emailAddress: "Ada@Example.com", verification: { status: "verified" } },
      ],
      firstName: "Ada",
    });

    await expect(getTrustedClerkIdentity("user_1")).resolves.toEqual({
      clerkSubjectId: "user_1",
      primaryVerifiedEmail: "ada@example.com",
      displayName: "Ada",
    });
  });

  it.each([null, { status: "unverified" }])("requires verification on the primary address (%j)", async (verification) => {
    getUser.mockResolvedValue({
      primaryEmailAddressId: "primary",
      emailAddresses: [
        { id: "primary", emailAddress: "ada@example.com", verification },
        { id: "other", emailAddress: "other@example.com", verification: { status: "verified" } },
      ],
    });

    await expect(getTrustedClerkIdentity("user_1")).rejects.toMatchObject({ code: "UNVERIFIED_EMAIL" });
  });
});
