import { afterEach, expect, it, vi } from "vitest";
import { uploadReceiptBinaryApi } from "./api-receipts";

afterEach(() => vi.unstubAllGlobals());

it("includes the storage headers from the signed upload response", async () => {
  const upload = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", upload);
  const file = new File(["test"], "receipt.png", { type: "image/png" });

  await uploadReceiptBinaryApi({
    id: "receipt",
    uploadUrl: "https://storage.example.test/upload",
    objectKey: "receipts/group/receipt",
    method: "PUT",
    headers: { "x-goog-content-length-range": "4,4" },
  }, file);

  expect(upload).toHaveBeenCalledWith("https://storage.example.test/upload", {
    method: "PUT",
    body: file,
    headers: { "Content-Type": "image/png", "x-goog-content-length-range": "4,4" },
  });
});

it("uploads to Supabase in the signed multipart format without an API bearer token", async () => {
  const upload = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", upload);
  const file = new File(["test"], "receipt.png", { type: "image/png" });
  await uploadReceiptBinaryApi({
    id: "receipt", objectKey: "receipts/group/receipt", method: "PUT",
    uploadUrl: "https://storage.example.test/signed", bodyEncoding: "multipart",
  }, file);

  const [url, options] = upload.mock.calls[0];
  expect(url).toBe("https://storage.example.test/signed");
  expect(options.headers).toBeUndefined();
  expect(options.body.get("cacheControl")).toBe("0");
  expect(options.body.get("")).toBeInstanceOf(File);
});
