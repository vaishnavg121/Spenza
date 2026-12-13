import { afterEach, describe, expect, it, vi } from "vitest";
import { SupabaseStorageAdapter } from "../receipts/storage-adapter.js";

const origin = "https://storage.example.test";
const objectKey = "receipts/group/receipt";
const bucket = "spenza-receipts";

afterEach(() => vi.unstubAllGlobals());

describe("Supabase receipt storage", () => {
  it("requests a signed non-overwriting upload in the private bucket", async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ url: `/object/upload/sign/${bucket}/${objectKey}?token=stub` }));
    vi.stubGlobal("fetch", request);
    const adapter = new SupabaseStorageAdapter(origin, "sb_secret_example", bucket);

    await expect(adapter.generateUploadUrl(objectKey)).resolves.toEqual({
      uploadUrl: `${origin}/storage/v1/object/upload/sign/${bucket}/${objectKey}?token=stub`,
      method: "PUT", objectKey, bodyEncoding: "multipart",
    });
    const [url, init] = request.mock.calls[0];
    expect(String(url)).toBe(`${origin}/storage/v1/object/upload/sign/${bucket}/${objectKey}`);
    const headers = new Headers(init.headers);
    expect(headers.get("x-upsert")).not.toBe("true");
    expect(headers.get("apikey")).toBe("sb_secret_example");
    expect(headers.has("authorization")).toBe(false);
  });

  it("checks recorded metadata and the downloaded file signature before readiness", async () => {
    const bytes = Buffer.from("89504e470d0a1a0a", "hex");
    const request = vi.fn()
      .mockResolvedValueOnce(Response.json({ size: bytes.length, content_type: "image/png" }))
      .mockResolvedValueOnce(new Response(bytes));
    vi.stubGlobal("fetch", request);
    const adapter = new SupabaseStorageAdapter(origin, "test-service-key", bucket);

    await expect(adapter.verifyObjectMetadata(objectKey, "image/png", bytes.length)).resolves.toBe(true);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("replaces removed receipt bytes while keeping the original key occupied", async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ Key: `${bucket}/${objectKey}` }));
    vi.stubGlobal("fetch", request);
    const adapter = new SupabaseStorageAdapter(origin, "test-service-key", bucket);

    await adapter.removeReceiptBytes(objectKey);

    const [url, init] = request.mock.calls[0];
    const headers = new Headers(init.headers);
    expect(String(url)).toBe(`${origin}/storage/v1/object/${bucket}/${objectKey}`);
    expect(init.method).toBe("POST");
    expect(headers.get("x-upsert")).toBe("true");
    expect(headers.get("content-type")).toBe("image/png");
    expect(headers.get("cache-control")).toBe("max-age=0");
    expect(init.body.byteLength).toBeLessThan(100);
  });
});
