import type { NextRequest } from "next/server";

type Context = { params: Promise<{ segments: string[] }> };

const MAX_BODY_BYTES = 1024 * 1024;
const RESPONSE_HEADERS = [
  "x-request-id", "retry-after", "ratelimit", "ratelimit-policy", "ratelimit-limit",
  "ratelimit-remaining", "ratelimit-reset",
];

async function readBody(request: NextRequest): Promise<ArrayBuffer | null | undefined> {
  if (!request.body || request.method === "GET" || request.method === "HEAD") return undefined;
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return null;

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body.buffer;
}

function responseHeaders() {
  return new Headers({ "cache-control": "private, no-store", "x-content-type-options": "nosniff" });
}

async function forwardPreviewRequest(request: NextRequest, { params }: Context): Promise<Response> {
  const origin = process.env.SPENZA_PREVIEW_API_ORIGIN;
  const automationSecret = process.env.SPENZA_PREVIEW_API_AUTOMATION_SECRET;
  if (process.env.VERCEL_ENV !== "preview" || !origin || !automationSecret) {
    return new Response(null, { status: 404 });
  }

  if (!URL.canParse(origin)) return new Response(null, { status: 503 });
  const upstream = new URL(origin);
  if (upstream.protocol !== "https:" || !upstream.hostname.endsWith(".vercel.app") ||
      upstream.username || upstream.password || upstream.port || upstream.pathname !== "/" || upstream.search || upstream.hash) {
    return new Response(null, { status: 503 });
  }

  const { segments } = await params;
  if (!segments.every(segment => /^[a-zA-Z0-9._~-]+$/.test(segment) && segment !== "." && segment !== "..")) {
    return new Response(null, { status: 400 });
  }
  upstream.pathname = "/v1/" + segments.map(encodeURIComponent).join("/");
  for (const [name, value] of request.nextUrl.searchParams) {
    if (name !== "x-vercel-protection-bypass" && name !== "x-vercel-set-bypass-cookie") {
      upstream.searchParams.append(name, value);
    }
  }

  const headers = new Headers({ "x-vercel-protection-bypass": automationSecret });
  for (const name of ["accept", "authorization", "content-type", "idempotency-key", "x-request-id"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  let body;
  try {
    body = await readBody(request);
  } catch {
    return Response.json({ error: { code: "INVALID_REQUEST", message: "Could not read the request body" } }, {
      status: 400, headers: responseHeaders(),
    });
  }
  if (body === null) {
    return Response.json({ error: { code: "PAYLOAD_TOO_LARGE", message: "The request body exceeds 1 MiB" } }, {
      status: 413, headers: responseHeaders(),
    });
  }

  try {
    const response = await fetch(upstream, {
      method: request.method, headers, body, cache: "no-store", redirect: "manual",
    });
    if (response.status >= 300 && response.status < 400) return new Response(null, { status: 502, headers: responseHeaders() });

    const outgoingHeaders = responseHeaders();
    for (const name of RESPONSE_HEADERS) {
      const value = response.headers.get(name);
      if (value) outgoingHeaders.set(name, value);
    }
    const contentType = response.headers.get("content-type");
    if (request.method === "HEAD" || response.status === 204 || response.status === 205) {
      return new Response(null, { status: response.status, headers: outgoingHeaders });
    }
    if (contentType?.split(";")[0].trim().toLowerCase() !== "application/json") {
      await response.body?.cancel();
      return new Response(null, { status: 502, headers: outgoingHeaders });
    }
    outgoingHeaders.set("content-type", "application/json");
    return new Response(response.body, { status: response.status, headers: outgoingHeaders });
  } catch {
    return new Response(null, { status: 502, headers: responseHeaders() });
  }
}

export const GET = forwardPreviewRequest;
export const HEAD = forwardPreviewRequest;
export const POST = forwardPreviewRequest;
export const PUT = forwardPreviewRequest;
export const PATCH = forwardPreviewRequest;
export const DELETE = forwardPreviewRequest;
