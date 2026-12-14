// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const upstream = "https://api-preview.vercel.app";
const origin = "https://web-preview.vercel.app";
const params = { params: Promise.resolve({ segments: ["groups", "test-id"] }) };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function configurePreview() {
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("SPENZA_PREVIEW_API_ORIGIN", upstream);
  vi.stubEnv("SPENZA_PREVIEW_API_AUTOMATION_SECRET", "test-secret");
}

describe("protected API preview", () => {
  it("is disabled in production even if the preview credentials are present", async () => {
    configurePreview();
    vi.stubEnv("VERCEL_ENV", "production");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);

    expect((await GET(new NextRequest(origin + "/v1/groups/test-id"), params)).status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("keeps platform credentials server-side and forwards only application request headers", async () => {
    configurePreview();
    const fetcher = vi.fn().mockResolvedValue(new Response('{"data":42}', {
      headers: { "content-type": "application/json", "set-cookie": "platform=internal", "x-request-id": "upstream-id", "retry-after": "8" },
    }));
    vi.stubGlobal("fetch", fetcher);
    const request = new NextRequest(origin + "/v1/groups/test-id?cursor=abcdef&x-vercel-set-bypass-cookie=true", {
      method: "POST",
      headers: { authorization: "Bearer app-session", "idempotency-key": "request-key", cookie: "browser=private", "x-request-id": "request-id" },
      body: "{}",
    });
    const response = await POST(request, params);

    const [target, init] = fetcher.mock.calls[0];
    expect(String(target)).toBe(upstream + "/v1/groups/test-id?cursor=abcdef");
    expect(init.redirect).toBe("manual");
    expect(new Headers(init.headers).get("x-vercel-protection-bypass")).toBe("test-secret");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer app-session");
    expect(new Headers(init.headers).get("idempotency-key")).toBe("request-key");
    expect(new Headers(init.headers).get("x-request-id")).toBe("request-id");
    expect(new Headers(init.headers).has("cookie")).toBe(false);
    expect(response.headers.has("set-cookie")).toBe(false);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-request-id")).toBe("upstream-id");
    expect(response.headers.get("retry-after")).toBe("8");
    expect(await response.json()).toEqual({ data: 42 });
  });

  it("rejects oversized streamed bodies and HTML upstream responses", async () => {
    configurePreview();
    const fetcher = vi.fn().mockResolvedValue(new Response("<html>Upstream error</html>", {
      headers: { "content-type": "text/html" },
    }));
    vi.stubGlobal("fetch", fetcher);
    const request = new NextRequest(origin + "/v1/groups/test-id", { method: "POST", body: "x".repeat(1024 * 1024 + 1) });

    expect((await POST(request, params)).status).toBe(413);
    expect(fetcher).not.toHaveBeenCalled();
    const response = await GET(new NextRequest(origin + "/v1/groups/test-id"), params);
    expect(response.status).toBe(502);
    expect(await response.text()).toBe("");
  });
});
