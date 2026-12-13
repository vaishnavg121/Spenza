import { afterEach, describe, expect, it, vi } from "vitest";
import { apiFetch, apiFetchPage } from "./api-client";

describe("API response handling", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("rejects offline writes before sending a request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);

    await expect(apiFetch("/v1/groups/group_1/expenses", { method: "POST" }, "test-token")).rejects.toThrow("offline");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("unwraps a single-resource success envelope", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ data: { id: "group_1" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiFetch<{ id: string }>("/v1/groups/group_1", {}, "test-token"))
      .resolves.toEqual({ id: "group_1" });
  });

  it("preserves the documented top-level pagination metadata", async () => {
    const page = {
      data: [],
      page: { nextCursor: null, hasMore: false },
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(page),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiFetchPage<typeof page>("/v1/groups/group_1/expenses", {}, "test-token"))
      .resolves.toEqual(page);
  });
});
