import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  output: process.env.VERCEL ? undefined : "standalone",
  turbopack: {
    root: path.resolve(__dirname, "../.."),
  },
  async headers() {
    const privateHeaders = [
      { key: "Cache-Control", value: "private, no-store" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ];
    return ["/join/:path*", "/login/:path*", "/signup/:path*"].map((source) => ({
      source,
      headers: privateHeaders,
    }));
  },
};

export default nextConfig;
