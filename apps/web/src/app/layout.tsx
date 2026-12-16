import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import "./story.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Providers } from "@/components/providers";
import { ClerkProvider } from "@clerk/nextjs";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#111827" },
    { media: "(prefers-color-scheme: dark)", color: "#111827" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: "Spenza",
  description: "Smart expense sharing and debt settlement for friends, households, and groups.",
  applicationName: "Spenza",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Spenza",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png?v=4", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png?v=4", sizes: "512x512", type: "image/png" },
      { url: "/icons/icon.svg?v=4", sizes: "any", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png?v=4", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="h-full min-h-full flex flex-col antialiased">
        <ClerkProvider
          signInUrl="/login"
          signUpUrl="/signup"
          signInFallbackRedirectUrl="/dashboard"
          signUpFallbackRedirectUrl="/dashboard"
          localization={{
            signIn: { start: { title: "Welcome back", subtitle: "Sign in to your Spenza account." } },
            signUp: { start: { title: "Create your account", subtitle: "Start sharing expenses with Spenza." } },
          }}
        >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          themes={["light", "dark", "oled"]}
          enableSystem
        >
          <Providers>
            {children}
          </Providers>
        </ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
