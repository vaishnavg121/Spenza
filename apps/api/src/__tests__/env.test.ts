import { describe, expect, it } from "vitest";
import { EnvSchema } from "../config/env.js";

const productionConfig = {
  NODE_ENV: "production",
  RECEIPTS_BUCKET_NAME: "test-receipts-bucket",
  CLERK_SECRET_KEY: "placeholder",
  GROUP_INVITE_SECRET: "placeholder-for-production-validation",
};

describe("database environment configuration", () => {
  it("defaults to loopback PostgreSQL for development", () => {
    expect(EnvSchema.parse({}).DATABASE_URL).toBe("postgresql://localhost:5432/spenza");
  });

  it("requires an explicit PostgreSQL URL in production", () => {
    for (const DATABASE_URL of [undefined, "", "https://example.test/spenza"]) {
      const parsed = EnvSchema.safeParse({ ...productionConfig, DATABASE_URL });
      expect(parsed.success).toBe(false);
      expect(parsed.error?.issues.map((issue) => issue.path)).toContainEqual(["DATABASE_URL"]);
    }
  });

  it("accepts an explicitly configured PostgreSQL URL", () => {
    const DATABASE_URL = "postgresql://database.example.test/spenza";
    expect(EnvSchema.parse({ ...productionConfig, DATABASE_URL }).DATABASE_URL).toBe(DATABASE_URL);
  });

  it("requires all private-storage settings for the Supabase adapter", () => {
    const parsed = EnvSchema.safeParse({ RECEIPTS_STORAGE: "supabase" });
    expect(parsed.error?.issues.map((issue) => issue.path[0])).toEqual([
      "RECEIPTS_BUCKET_NAME", "SUPABASE_URL", "SUPABASE_SECRET_KEY",
    ]);
  });

  it("accepts an opaque server key or a legacy service-role key for private receipts", () => {
    const config = { RECEIPTS_STORAGE: "supabase", RECEIPTS_BUCKET_NAME: "test", SUPABASE_URL: "https://preview.example.test" };
    expect(EnvSchema.safeParse({ ...config, SUPABASE_SECRET_KEY: "sb_secret_example" }).success).toBe(true);
    expect(EnvSchema.safeParse({ ...config, SUPABASE_SERVICE_ROLE_KEY: "legacy-jwt" }).success).toBe(true);
  });

  it("defaults to in-app notifications and requires full VAPID configuration to enable push", () => {
    expect(EnvSchema.parse({ VAPID_PUBLIC_KEY: "unused" }).WEB_PUSH_ENABLED).toBe(false);
    expect(EnvSchema.safeParse({ WEB_PUSH_ENABLED: "1" }).success).toBe(false);
    expect(EnvSchema.parse({
      WEB_PUSH_ENABLED: "1", VAPID_PUBLIC_KEY: "public", VAPID_PRIVATE_KEY: "private", VAPID_SUBJECT: "mailto:push@example.test",
    }).WEB_PUSH_ENABLED).toBe(true);
  });
});
