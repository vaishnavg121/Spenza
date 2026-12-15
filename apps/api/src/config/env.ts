import { z } from "zod";
import dotenv from "dotenv";
import path from "node:path";
import fs from "node:fs";

// Load .env.local first if it exists, then fallback to .env
const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
}
dotenv.config();

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }).optional(),
    ALLOWED_ORIGINS: z.string().default("http://localhost:3000"),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
    RECEIPTS_BUCKET_NAME: z.string().optional(),
    RECEIPTS_STORAGE: z.enum(["gcs", "supabase"]).default("gcs"),
    SUPABASE_URL: z.url({ protocol: /^https$/ }).optional(),
    SUPABASE_SECRET_KEY: z.string().startsWith("sb_secret_").optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
    VAPID_PUBLIC_KEY: z.string().optional(),
    VAPID_PRIVATE_KEY: z.string().optional(),
    VAPID_SUBJECT: z.string().optional(),
    WEB_PUSH_ENABLED: z.enum(["0", "1"]).default("0").transform(value => value === "1"),
    CLERK_SECRET_KEY: z.string().optional(),
    CLERK_PUBLISHABLE_KEY: z.string().optional(),
    GROUP_INVITE_SECRET: z.string().min(32).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.WEB_PUSH_ENABLED && (!data.VAPID_PUBLIC_KEY || !data.VAPID_PRIVATE_KEY || !data.VAPID_SUBJECT)) {
      ctx.addIssue({ code: "custom", path: ["WEB_PUSH_ENABLED"], message: "Web Push requires explicit VAPID configuration" });
    }
    if (data.RECEIPTS_STORAGE === "supabase") {
      for (const field of ["RECEIPTS_BUCKET_NAME", "SUPABASE_URL"] as const) {
        if (!data[field]) ctx.addIssue({ code: "custom", path: [field], message: `${field} is required for Supabase receipts` });
      }
      if (!data.SUPABASE_SECRET_KEY && !data.SUPABASE_SERVICE_ROLE_KEY) {
        ctx.addIssue({ code: "custom", path: ["SUPABASE_SECRET_KEY"], message: "A Supabase server key is required for receipts" });
      }
    }
    if (data.NODE_ENV === "production") {
      if (!data.DATABASE_URL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "DATABASE_URL is required in production",
          path: ["DATABASE_URL"],
        });
      }
      if (!data.RECEIPTS_BUCKET_NAME) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "RECEIPTS_BUCKET_NAME is required in production",
          path: ["RECEIPTS_BUCKET_NAME"],
        });
      }
      if (!data.CLERK_SECRET_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "CLERK_SECRET_KEY is required in production",
          path: ["CLERK_SECRET_KEY"],
        });
      }
      if (!data.GROUP_INVITE_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "GROUP_INVITE_SECRET is required in production",
          path: ["GROUP_INVITE_SECRET"],
        });
      }
    }
  })
  .transform((data) => ({
    ...data,
    DATABASE_URL: data.DATABASE_URL ?? "postgresql://localhost:5432/spenza",
  }));

export type Env = z.infer<typeof EnvSchema>;

export function parseEnv(): Env {
  const result = EnvSchema.safeParse(process.env);
  if (!result.success) {
    console.error("Invalid environment configuration:", result.error.format());
    throw new Error("Invalid environment configuration");
  }
  return result.data;
}

export const env = parseEnv();
process.env.DATABASE_URL = env.DATABASE_URL;
