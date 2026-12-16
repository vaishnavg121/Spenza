import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const source = readFileSync("public/sw.js", "utf8");
const origin = "https://spenza.example";

function serviceWorker() {
  const listeners = new Map<string, (event: unknown) => void>();
  const skipWaiting = vi.fn();
  const openWindow = vi.fn();
  const offlinePage = { status: 200 };
  const cache = { addAll: vi.fn(), match: vi.fn().mockResolvedValue(offlinePage), put: vi.fn() };
  const fetch = vi.fn().mockRejectedValue(new TypeError("offline"));
  runInNewContext(source, {
    URL,
    Request: vi.fn(),
    fetch,
    caches: { open: vi.fn().mockResolvedValue(cache) },
    self: {
      location: { origin },
      addEventListener: (name: string, listener: (event: unknown) => void) => listeners.set(name, listener),
      skipWaiting,
      clients: { matchAll: vi.fn().mockResolvedValue([]), openWindow },
    },
  });

  return { listeners, skipWaiting, openWindow, offlinePage, cache, fetch };
}

describe("production service worker", () => {
  it.each([
    { pathname: "/icons/icon.svg?v=4&token=private", destination: "image" },
    { pathname: "/v1/me" },
    { pathname: "/login?redirect_url=/dashboard", mode: "navigate" },
    { pathname: "/__clerk/v1/client/handshake", mode: "navigate" },
    { pathname: "/join/invite-token", mode: "navigate" },
    { pathname: "/private/attachment.png", destination: "image" },
    { pathname: "/_next/static/chunk.js?token=ignored", destination: "script" },
    { pathname: "/dashboard", method: "POST", mode: "navigate" },
  ])("leaves $pathname to the network", ({ pathname, method, mode, destination }) => {
    const { listeners } = serviceWorker();
    const respondWith = vi.fn();
    listeners.get("fetch")?.({
      request: { url: origin + pathname, method: method ?? "GET", mode, destination, headers: new Headers() },
      respondWith,
    });
    expect(respondWith).not.toHaveBeenCalled();
  });

  it("falls back for offline navigation without storing private HTML", async () => {
    const { listeners, offlinePage, cache } = serviceWorker();
    const respondWith = vi.fn();
    listeners.get("fetch")?.({
      request: { url: origin + "/dashboard", method: "GET", mode: "navigate", headers: new Headers() },
      respondWith,
    });
    await expect(respondWith.mock.calls[0][0]).resolves.toBe(offlinePage);
    expect(cache.match).toHaveBeenCalledWith("/offline");
    expect(cache.put).not.toHaveBeenCalled();
  });

  it("awaits an explicit update request before skipping the waiting phase", async () => {
    const { listeners, skipWaiting } = serviceWorker();
    const waitUntil = vi.fn();
    listeners.get("install")?.({ waitUntil });
    await waitUntil.mock.calls[0][0];
    expect(skipWaiting).not.toHaveBeenCalled();
    listeners.get("message")?.({ data: { type: "SKIP_WAITING" } });
    expect(skipWaiting).toHaveBeenCalledOnce();
  });

  it.each(["//external.example/", "/dashboard/\\/external.example", "/login", "/dashboard/groups/group-id"])(
    "handles notification paths safely (%s)", async (url) => {
      const { listeners, openWindow } = serviceWorker();
      const waitUntil = vi.fn();
      listeners.get("notificationclick")?.({ notification: { close: vi.fn(), data: { url } }, waitUntil });
      await waitUntil.mock.calls[0][0];
      const destination = new URL(openWindow.mock.calls[0][0]);
      expect(destination.origin).toBe(origin);
      expect(destination.pathname).toMatch(/^\/dashboard(?:\/|$)/);
    },
  );
});
