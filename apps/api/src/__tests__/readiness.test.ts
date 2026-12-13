import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { safeRequestPath } from "../lib/logger.js";
import { createReadinessRouter } from "../routes/health.js";

describe("database readiness", () => {
  it("reports ready when the database responds", async () => {
    const app = express().use(createReadinessRouter(async () => [{ ready: 1 }]));
    const result = await request(app).get("/health/ready");
    expect(result.status).toBe(200);
    expect(result.body).toEqual({ status: "ready" });
    expect(result.headers["cache-control"]).toBe("no-store");
  });

  it("reports unavailable without returning provider diagnostics", async () => {
    const app = express().use(createReadinessRouter(async () => { throw new Error("provider details"); }));
    const result = await request(app).get("/health/ready");
    expect(result.status).toBe(503);
    expect(result.body).toEqual({ status: "unavailable" });
  });
});

describe("HTTP request logs", () => {
  it.each([
    ["/v1/group-invites/hidden/accept", "/v1/group-invites/:token/accept"],
    ["/V1/local-receipt-uploads/hidden", "/V1/local-receipt-uploads/:token"],
    ["/v1/local-receipt-downloads/hidden", "/v1/local-receipt-downloads/:token"],
    ["/v1/search/expenses?q=personal%20note", "/v1/search/expenses"],
  ])("keeps sensitive URL values out of %s", (path, expected) => {
    expect(safeRequestPath(path)).toBe(expected);
  });
});
