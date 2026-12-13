import { apiBaseUrl, apiFetch } from "./api-client";
import type { CreateUploadRequestInput, UploadRequestResponse, ReceiptResponse } from "@spenza/contracts";

function resolveStorageUrl(url: string): string {
  return new URL(url, apiBaseUrl()).toString();
}

export async function createUploadRequestApi(groupId: string, data: CreateUploadRequestInput): Promise<UploadRequestResponse> {
  return apiFetch<UploadRequestResponse>(`/v1/groups/${groupId}/receipts/upload-requests`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function finalizeUploadApi(groupId: string, receiptId: string): Promise<ReceiptResponse> {
  return apiFetch<ReceiptResponse>(`/v1/groups/${groupId}/receipts/${receiptId}/finalize`, {
    method: "POST",
  });
}

export async function uploadReceiptBinaryApi(request: UploadRequestResponse, file: File): Promise<void> {
  const isMultipart = request.bodyEncoding === "multipart";
  let body: File | FormData = file;
  if (isMultipart) {
    body = new FormData();
    body.append("cacheControl", "0");
    body.append("", file);
  }

  const response = await fetch(resolveStorageUrl(request.uploadUrl), {
    method: request.method,
    body,
    headers: isMultipart ? request.headers : { "Content-Type": file.type, ...request.headers },
  });
  if (!response.ok) {
    throw new Error("Receipt storage upload failed");
  }
}

export async function listExpenseReceiptsApi(groupId: string, expenseId: string): Promise<ReceiptResponse[]> {
  return apiFetch<ReceiptResponse[]>(`/v1/groups/${groupId}/expenses/${expenseId}/receipts`);
}

export async function getReceiptUrlApi(groupId: string, receiptId: string): Promise<{ url: string }> {
  const result = await apiFetch<{ url: string }>(`/v1/groups/${groupId}/receipts/${receiptId}/url`);
  return { url: resolveStorageUrl(result.url) };
}

export async function removeReceiptApi(groupId: string, receiptId: string): Promise<void> {
  await apiFetch<void>(`/v1/groups/${encodeURIComponent(groupId)}/receipts/${encodeURIComponent(receiptId)}`, { method: "DELETE" });
}
