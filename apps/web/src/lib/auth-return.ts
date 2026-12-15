export function safeAuthReturnPath(value: string | string[] | undefined, requestHost?: string | null): string | undefined {
  if (typeof value !== "string" || /[\\\s\p{Cc}]/u.test(value) || value.startsWith("//")) return undefined;

  let destination: URL;
  const relative = value.startsWith("/");
  try {
    destination = relative ? new URL(value, "https://spenza.invalid") : new URL(value);
  } catch {
    return undefined;
  }

  if (!relative && (!requestHost || destination.host !== requestHost.toLowerCase())) return undefined;
  if (!/^https?:$/.test(destination.protocol) || destination.username || destination.password) return undefined;

  const { pathname, search, hash } = destination;
  if (/^\/join\/[A-Za-z0-9._~-]+$/.test(pathname)) return pathname;
  if (/^\/dashboard(?:\/[A-Za-z0-9_-]+)*\/?$/.test(pathname)) return pathname + search + hash;
  return undefined;
}
