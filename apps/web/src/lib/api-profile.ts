import { apiFetch } from "./api-client";
import type { Profile, UpdateProfileInput } from "@spenza/contracts";

export async function fetchProfileApi(): Promise<Profile> {
  return apiFetch<Profile>("/v1/me");
}

export async function updateProfileApi(input: UpdateProfileInput): Promise<Profile> {
  return apiFetch<Profile>("/v1/me", { method: "PATCH", body: JSON.stringify(input) });
}
