import { SignIn } from "@clerk/nextjs";
import { headers } from "next/headers";
import { spenzaAuthAppearance } from "@/components/auth/clerk-appearance";
import { safeAuthReturnPath } from "@/lib/auth-return";

export default async function AuthPage({ searchParams }: { searchParams: Promise<{ redirect_url?: string | string[] }> }) {
  const [{ redirect_url }, requestHeaders] = await Promise.all([searchParams, headers()]);
  const returnPath = safeAuthReturnPath(redirect_url, requestHeaders.get("host"));
  return (
    <SignIn
      appearance={spenzaAuthAppearance}
      fallback={<p className="auth-loading" role="status">Loading sign-in…</p>}
      routing="path"
      path="/login"
      fallbackRedirectUrl={returnPath ?? "/dashboard"}
      forceRedirectUrl={returnPath ?? (redirect_url === undefined ? undefined : "/dashboard")}
      signUpUrl={returnPath ? `/signup?redirect_url=${encodeURIComponent(returnPath)}` : "/signup"}
    />
  );
}
