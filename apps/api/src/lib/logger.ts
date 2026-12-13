import pino from "pino";
import { env } from "../config/env.js";

export function safeRequestPath(url: string | undefined): string {
  const pathname = url?.split(/[?#]/, 1)[0] || "/";
  return pathname.replace(
    /^(\/v1\/(?:group-invites|local-receipt-uploads|local-receipt-downloads))\/[^/]+/i,
    "$1/:token",
  );
}

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.headers['x-api-key']",
      "password",
      "token",
      "secret",
    ],
    remove: true,
  },
});
