import type { FriendContact, IncomingFriendRequest, OutgoingFriendRequest } from "@spenza/contracts";
import { apiFetch } from "./api-client";

export function getFriends() {
  return apiFetch<FriendContact[]>("/v1/friends");
}

export function getPendingRequests() {
  return apiFetch<IncomingFriendRequest[]>("/v1/friend-requests/incoming");
}

export function getOutgoingRequests() {
  return apiFetch<OutgoingFriendRequest[]>("/v1/friend-requests/outgoing");
}

export function sendFriendRequest(email: string) {
  return apiFetch<{ friendshipId: string }>("/v1/friend-requests", { method: "POST", body: JSON.stringify({ email }) });
}

export function acceptFriendRequest(id: string) {
  return apiFetch<void>(`/v1/friend-requests/${encodeURIComponent(id)}/accept`, { method: "POST" });
}

export function declineFriendRequest(id: string) {
  return apiFetch<void>(`/v1/friend-requests/${encodeURIComponent(id)}/decline`, { method: "POST" });
}
