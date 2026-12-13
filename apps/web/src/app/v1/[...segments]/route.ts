import type { NextRequest } from "next/server";

type Context = { params: Promise<{ segments: string[] }> };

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
  for (const name of ["accept", "authorization", "content-type", "idempotency-key"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer();
  try {
    const response = await fetch(upstream, {
      method: request.method, headers, body, cache: "no-store", redirect: "manual",
    });
    if (response.status >= 300 && response.status < 400) return new Response(null, { status: 502 });

    const outgoingHeaders = new Headers({ "cache-control": "private, no-store" });
    const contentType = response.headers.get("content-type");
    if (contentType) outgoingHeaders.set("content-type", contentType);
    return new Response(response.body, { status: response.status, headers: outgoingHeaders });
  } catch {
    return new Response(null, { status: 502 });
  }
}

export const GET = forwardPreviewRequest;
export const HEAD = forwardPreviewRequest;
export const POST = forwardPreviewRequest;
export const PUT = forwardPreviewRequest;
export const PATCH = forwardPreviewRequest;
export const DELETE = forwardPreviewRequest;
