import { act } from "react";
import { createRoot } from "react-dom/client";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { Providers } from "./providers";

const auth = vi.hoisted(() => ({ pathname: "/dashboard", isLoaded: true, sessionId: "first-session" as string | null }));

vi.mock("next/navigation", () => ({ usePathname: () => auth.pathname }));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => auth }));
vi.mock("@/components/pwa/pwa-manager", () => ({ PwaManager: () => null }));
vi.mock("@/components/ui/sonner", () => ({ Toaster: () => null }));

it("discards account data when a browser changes sessions or signs out", async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  const root = createRoot(container);
  const clients = new Map<string | null, QueryClient>();

  function AccountPage() {
    const client = useQueryClient();
    return <button onClick={() => clients.set(auth.sessionId, client)}>Read client</button>;
  }

  async function renderSession(id: string | null) {
    auth.sessionId = id;
    await act(() => root.render(<Providers><AccountPage /></Providers>));
    await act(() => container.querySelector("button")?.click());
    const client = clients.get(id);
    if (!client) throw new Error("Session query client was not available");
    return client;
  }

  try {
    const first = await renderSession("first-session");
    expect(first.getDefaultOptions().mutations).toEqual({ networkMode: "always", retry: false });
    first.setQueryData(["groups"], ["private group"]);

    const second = await renderSession("second-session");
    expect(second).not.toBe(first);
    expect(second.getQueryData(["groups"])).toBeUndefined();
    expect(first.getQueryData(["groups"])).toBeUndefined();
    second.setQueryData(["groups"], ["second private group"]);

    const guest = await renderSession(null);
    expect(guest.getQueryData(["groups"])).toBeUndefined();
    expect(second.getQueryData(["groups"])).toBeUndefined();
  } finally {
    await act(() => root.unmount());
  }
});

it("keeps the public demo mounted through auth initialization and isolates it from account routes", async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  const root = createRoot(container);
  async function renderPage(pathname: string, isLoaded: boolean) {
    Object.assign(auth, { pathname, isLoaded, sessionId: null });
    await act(() => root.render(<Providers><button>Example</button></Providers>));
    return container.querySelector("button");
  }
  const example = await renderPage("/", false);
  expect(example).not.toBeNull();
  expect(await renderPage("/", true)).toBe(example);
  expect(await renderPage("/dashboard", true)).not.toBe(example);
  await act(() => root.unmount());
});
