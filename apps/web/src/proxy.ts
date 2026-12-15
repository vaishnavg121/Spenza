import { clerkMiddleware } from "@clerk/nextjs/server";

export default clerkMiddleware(async (auth, request) => {
  const path = request.nextUrl.pathname;
  if (path === "/dashboard" || path.startsWith("/dashboard/")) await auth.protect();
}, {
  signInUrl: "/login",
  signUpUrl: "/signup",
  frontendApiProxy: process.env.NEXT_PUBLIC_CLERK_PROXY_URL ? { enabled: true } : undefined,
});

export const config = {
    matcher: ["/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico)).*)", "/(api|trpc)(.*)", "/__clerk/:path*"],
};
