import { SignUp } from "@clerk/nextjs";
import { headers } from "next/headers";
import { safeAuthReturnPath } from "@/lib/auth-return";

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ redirect_url?: string | string[] }> }) {
  const [{ redirect_url }, requestHeaders] = await Promise.all([searchParams, headers()]);
  const returnPath = safeAuthReturnPath(redirect_url, requestHeaders.get("host"));
  return (
    <SignUp
      routing="path"
      path="/signup"
      fallbackRedirectUrl={returnPath ?? "/dashboard"}
      forceRedirectUrl={returnPath ?? (redirect_url === undefined ? undefined : "/dashboard")}
      signInUrl={returnPath ? `/login?redirect_url=${encodeURIComponent(returnPath)}` : "/login"}
    />
  );
}
