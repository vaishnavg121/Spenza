import { Storage } from "@google-cloud/storage";
import { randomBytes } from "node:crypto";
import { StorageClient } from "@supabase/storage-js";

export interface SignedUpload {
  uploadUrl: string;
  method: string;
  objectKey: string;
  bodyEncoding?: "multipart";
  headers?: { "x-goog-content-length-range": string; "x-goog-if-generation-match"?: "0" };
}

export interface StorageAdapter {
  generateUploadUrl(objectKey: string, contentType: string, sizeBytes: number): Promise<SignedUpload>;
  generateDownloadUrl(objectKey: string): Promise<string>;
  removeReceiptBytes(objectKey: string): Promise<void>;
  verifyObjectMetadata(objectKey: string, expectedContentType: string, expectedSizeBytes: number): Promise<boolean>;
}

// Occupy the key with a blank image so unexpired create-only credentials cannot write there again.
const REMOVED_RECEIPT_IMAGE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4x8AAAAASUVORK5CYII=",
  "base64",
);

function matchesImageSignature(bytes: Buffer, contentType: string): boolean {
  switch (contentType) {
    case "image/png":
      return bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
    case "image/jpeg":
      return bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"));
    case "image/webp":
      return bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
    default:
      return false;
  }
}

export class MockStorageAdapter implements StorageAdapter {
  private readonly objects = new Map<string, { contentType: string; bytes: Buffer }>();
  private readonly uploadTickets = new Map<string, {
    objectKey: string;
    contentType: string;
    sizeBytes: number;
    expiresAt: number;
  }>();
  private readonly downloadTickets = new Map<string, { objectKey: string; expiresAt: number }>();

  async generateUploadUrl(objectKey: string, contentType: string, sizeBytes: number): Promise<SignedUpload> {
    const token = randomBytes(32).toString("base64url");
    this.uploadTickets.set(token, {
      objectKey,
      contentType,
      sizeBytes,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });
    return {
      uploadUrl: `/v1/local-receipt-uploads/${token}`,
      method: "PUT",
      objectKey,
    };
  }

  async generateDownloadUrl(objectKey: string): Promise<string> {
    if (!this.objects.has(objectKey)) {
      throw new Error("Receipt object is unavailable");
    }
    const token = randomBytes(32).toString("base64url");
    this.downloadTickets.set(token, { objectKey, expiresAt: Date.now() + 60 * 60 * 1000 });
    return `/v1/local-receipt-downloads/${token}`;
  }

  async removeReceiptBytes(objectKey: string): Promise<void> {
    for (const [token, upload] of this.uploadTickets) {
      if (upload.objectKey === objectKey) this.uploadTickets.delete(token);
    }
    this.objects.delete(objectKey);
  }

  async verifyObjectMetadata(objectKey: string, expectedContentType: string, expectedSizeBytes: number): Promise<boolean> {
    const obj = this.objects.get(objectKey);
    if (!obj) return false;
    return obj.contentType === expectedContentType && obj.bytes.byteLength === expectedSizeBytes &&
      matchesImageSignature(obj.bytes, expectedContentType);
  }

  acceptUpload(
    token: string,
    contentType: string,
    bytes: Buffer,
  ): { ok: true } | { ok: false; reason: "NOT_FOUND" | "EXPIRED" | "CONTENT_TYPE" | "SIZE" } {
    const ticket = this.uploadTickets.get(token);
    if (!ticket) return { ok: false, reason: "NOT_FOUND" };
    if (ticket.expiresAt <= Date.now()) {
      this.uploadTickets.delete(token);
      return { ok: false, reason: "EXPIRED" };
    }
    if (ticket.contentType !== contentType) return { ok: false, reason: "CONTENT_TYPE" };
    if (ticket.sizeBytes !== bytes.byteLength) return { ok: false, reason: "SIZE" };

    this.objects.set(ticket.objectKey, { contentType, bytes: Buffer.from(bytes) });
    this.uploadTickets.delete(token);
    return { ok: true };
  }

  readDownload(token: string): { contentType: string; bytes: Buffer } | null {
    const ticket = this.downloadTickets.get(token);
    if (!ticket || ticket.expiresAt <= Date.now()) {
      this.downloadTickets.delete(token);
      return null;
    }
    const object = this.objects.get(ticket.objectKey);
    if (!object) return null;
    return { contentType: object.contentType, bytes: Buffer.from(object.bytes) };
  }
}

export function isMockStorageAdapter(adapter: StorageAdapter): adapter is MockStorageAdapter {
  return adapter instanceof MockStorageAdapter;
}

export class SupabaseStorageAdapter implements StorageAdapter {
  private readonly client: StorageClient;

  constructor(url: string, serviceKey: string, private readonly bucket: string) {
    const storageUrl = new URL("/storage/v1", url).href;
    const headers: Record<string, string> = { apikey: serviceKey };
    if (!serviceKey.startsWith("sb_secret_")) headers.Authorization = `Bearer ${serviceKey}`;
    this.client = new StorageClient(storageUrl, headers);
  }

  async generateUploadUrl(objectKey: string): Promise<SignedUpload> {
    const { data, error } = await this.client.from(this.bucket).createSignedUploadUrl(objectKey, { upsert: false });
    if (error) throw new Error("Receipt storage could not authorize the upload");
    return { uploadUrl: data.signedUrl, method: "PUT", objectKey, bodyEncoding: "multipart" };
  }

  async generateDownloadUrl(objectKey: string): Promise<string> {
    const { data, error } = await this.client.from(this.bucket).createSignedUrl(objectKey, 300);
    if (error) throw new Error("Receipt storage could not authorize the download");
    return data.signedUrl;
  }

  async removeReceiptBytes(objectKey: string): Promise<void> {
    const { error } = await this.client.from(this.bucket).upload(objectKey, REMOVED_RECEIPT_IMAGE, {
      contentType: "image/png",
      cacheControl: "0",
      upsert: true,
    });
    if (error) throw new Error("Receipt storage could not remove the object");
  }

  async verifyObjectMetadata(objectKey: string, contentType: string, sizeBytes: number): Promise<boolean> {
    const bucket = this.client.from(this.bucket);
    const { data: object, error } = await bucket.info(objectKey);
    if (error) return false;
    if (object.size !== sizeBytes || object.contentType !== contentType) return false;
    const { data: bytes, error: downloadError } = await bucket.download(objectKey);
    if (downloadError) return false;
    const prefix = Buffer.from(await bytes.slice(0, 12).arrayBuffer());
    return matchesImageSignature(prefix, contentType);
  }
}

export class GcsStorageAdapter implements StorageAdapter {
  private readonly storage: Storage;
  
  constructor(private readonly bucketName: string) {
    // Relies on Application Default Credentials (ADC)
    this.storage = new Storage();
  }

  async generateUploadUrl(objectKey: string, contentType: string, sizeBytes: number): Promise<SignedUpload> {
    const bucket = this.storage.bucket(this.bucketName);
    const file = bucket.file(objectKey);
    const headers = {
      "x-goog-content-length-range": `${sizeBytes},${sizeBytes}`,
      "x-goog-if-generation-match": "0",
    } as const;

    const [uploadUrl] = await file.getSignedUrl({
      version: 'v4',
      action: 'write',
      expires: Date.now() + 15 * 60 * 1000, // 15 minutes
      contentType,
      extensionHeaders: headers,
    });

    return {
      uploadUrl,
      method: "PUT",
      objectKey,
      headers,
    };
  }

  async generateDownloadUrl(objectKey: string): Promise<string> {
    const bucket = this.storage.bucket(this.bucketName);
    const file = bucket.file(objectKey);

    const [downloadUrl] = await file.getSignedUrl({
      version: 'v4',
      action: 'read',
      expires: Date.now() + 60 * 60 * 1000, // 1 hour
    });

    return downloadUrl;
  }

  async removeReceiptBytes(objectKey: string): Promise<void> {
    await this.storage.bucket(this.bucketName).file(objectKey).save(REMOVED_RECEIPT_IMAGE, {
      resumable: false,
      metadata: { contentType: "image/png", cacheControl: "private, no-store" },
    });
  }

  async verifyObjectMetadata(objectKey: string, expectedContentType: string, expectedSizeBytes: number): Promise<boolean> {
    const bucket = this.storage.bucket(this.bucketName);
    const file = bucket.file(objectKey);

    try {
      const [metadata] = await file.getMetadata();
      const actualSizeStr = metadata.size;
      const actualSize = actualSizeStr ? parseInt(String(actualSizeStr), 10) : 0;
      const actualType = metadata.contentType;
      
      if (actualSize !== expectedSizeBytes || actualType !== expectedContentType) return false;
      const [prefix] = await file.download({ start: 0, end: 11, validation: false });
      return matchesImageSignature(prefix, expectedContentType);
    } catch (error: any) {
      if (error.code === 404) return false;
      throw error;
    }
  }
}
