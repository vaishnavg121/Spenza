"use client";

import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createUploadRequestApi,
  finalizeUploadApi,
  getReceiptUrlApi,
  listExpenseReceiptsApi,
  removeReceiptApi,
  uploadReceiptBinaryApi,
} from "@/lib/api-receipts";
import { Button } from "@/components/ui/button";
import { useOffline } from "@/components/pwa/offline-banner";
import { toast } from "sonner";
import { ImageIcon, Loader2, Paperclip } from "lucide-react";

interface ReceiptManagerProps {
  groupId: string;
  expenseId: string;
  currentUserId: string;
  canAttach: boolean;
}

const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;
const ALLOWED_RECEIPT_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function ReceiptManager({ groupId, expenseId, currentUserId, canAttach }: ReceiptManagerProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [confirmRemoval, setConfirmRemoval] = useState<string | null>(null);
  const isOffline = useOffline();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const receiptQueryKey = ["receipts", groupId, expenseId] as const;

  const { data: receipts = [], isLoading, isError, refetch } = useQuery({
    queryKey: receiptQueryKey,
    queryFn: () => listExpenseReceiptsApi(groupId, expenseId),
  });

  async function openReceipt(receiptId: string) {
    const viewer = window.open("about:blank", "_blank");
    if (viewer) viewer.opener = null;
    setOpeningId(receiptId);
    try {
      const { url } = await getReceiptUrlApi(groupId, receiptId);
      if (viewer && !viewer.closed) viewer.location.replace(url);
      else window.location.assign(url);
    } catch (error) {
      viewer?.close();
      toast.error(error instanceof Error ? error.message : "Could not open the receipt");
    } finally {
      setOpeningId(null);
    }
  }

  async function removeReceipt(receiptId: string) {
    setRemovingId(receiptId);
    try {
      await removeReceiptApi(groupId, receiptId);
      await queryClient.invalidateQueries({ queryKey: receiptQueryKey });
      setConfirmRemoval(null);
      toast.success("Receipt removed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove the receipt");
    } finally {
      setRemovingId(null);
    }
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_RECEIPT_TYPES.has(file.type)) {
      toast.error("Choose a JPEG, PNG, or WebP image");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      toast.error("Receipt images must be 10 MB or smaller");
      event.target.value = "";
      return;
    }

    setIsUploading(true);
    try {
      const uploadRequest = await createUploadRequestApi(groupId, {
        expenseId,
        contentType: file.type,
        sizeBytes: file.size,
      });
      await uploadReceiptBinaryApi(uploadRequest, file);
      await finalizeUploadApi(groupId, uploadRequest.id);
      await queryClient.invalidateQueries({ queryKey: receiptQueryKey });
      await queryClient.invalidateQueries({ queryKey: ["expenses", groupId] });
      toast.success("Receipt attached");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to attach receipt");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {canAttach && (
        <>
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
          />
          <Button
            variant="outline"
            size="sm"
            className="min-h-11 border border-dashed border-input text-sm text-primary"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading || isOffline}
          >
            {isUploading ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Paperclip className="mr-2 h-3 w-3" />}
            {receipts.length > 0 ? "Add another receipt" : "Add Receipt"}
          </Button>
        </>
      )}

      {isLoading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Loading receipts" /> : null}
      {isError ? <Button variant="ghost" size="sm" onClick={() => void refetch()}>Retry receipts</Button> : null}
      {!canAttach && !isLoading && !isError && receipts.length === 0 ? <p className="text-sm text-muted-foreground">No receipts attached</p> : null}
      {receipts.map((receipt, index) => (
        <div key={receipt.id} className="flex flex-wrap items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="min-h-11 bg-accent text-sm text-accent-foreground"
          onClick={() => void openReceipt(receipt.id)}
          disabled={isOffline || openingId !== null}
        >
          {openingId === receipt.id ? <Loader2 className="mr-2 size-3 animate-spin" /> : <ImageIcon className="mr-2 size-3" />}
          Receipt {index + 1}
        </Button>
        {receipt.uploaderId === currentUserId && (confirmRemoval === receipt.id ? (
          <div role="group" aria-label={`Confirm removal of receipt ${index + 1}`} className="flex gap-1">
            <Button type="button" variant="outline" size="sm" disabled={removingId !== null} onClick={() => setConfirmRemoval(null)}>Cancel</Button>
            <Button type="button" variant="destructive" size="sm" disabled={isOffline || removingId !== null} onClick={() => void removeReceipt(receipt.id)}>
              {removingId === receipt.id ? "Removing…" : "Confirm removal"}
            </Button>
          </div>
        ) : <Button type="button" variant="ghost" size="sm" disabled={isOffline || removingId !== null} onClick={() => setConfirmRemoval(receipt.id)} aria-label={`Remove receipt ${index + 1}`}>Remove</Button>)}
        </div>
      ))}
    </div>
  );
}
