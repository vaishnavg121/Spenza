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
    const adapter = new SupabaseStorageAdapter(origin, "test-service-key", bucket);

    await expect(adapter.generateUploadUrl(objectKey)).resolves.toEqual({
      uploadUrl: `${origin}/storage/v1/object/upload/sign/${bucket}/${objectKey}?token=stub`,
      method: "PUT", objectKey, bodyEncoding: "multipart",
    });
    const [url, init] = request.mock.calls[0];
    expect(String(url)).toBe(`${origin}/storage/v1/object/upload/sign/${bucket}/${objectKey}`);
    expect(new Headers(init.headers).get("x-upsert")).not.toBe("true");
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
});
