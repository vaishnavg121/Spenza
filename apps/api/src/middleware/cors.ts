import cors from "cors";
import { env } from "../config/env.js";

export function getAllowedOrigins(): string[] {
  const origins = env.ALLOWED_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean);
  if (origins.length === 0) throw new Error("ALLOWED_ORIGINS must contain a web origin");
  return origins;
}

export function createCorsMiddleware(allowedOrigins = getAllowedOrigins()) {
  return cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. server-to-server or tests)
      if (!origin || allowedOrigins.includes(origin) || env.NODE_ENV === "development") {
        callback(null, true);
      } else {
        callback(new Error("CORS policy error: Origin not allowed"));
      }
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id", "Idempotency-Key"],
    exposedHeaders: ["X-Request-Id"],
    credentials: true,
    maxAge: 86400,
  });
}
