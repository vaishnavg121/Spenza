"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Toaster } from "@/components/ui/sonner";
import { PwaManager } from "@/components/pwa/pwa-manager";

export function Providers({ children }: { children: React.ReactNode }) {
  const { isLoaded, sessionId } = useAuth();

  return (
    <SessionQueryProvider key={isLoaded ? sessionId ?? "signed-out" : "loading"}>
      {children}
    </SessionQueryProvider>
  );
}

function SessionQueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
          },
          mutations: {
            networkMode: "always",
            retry: false,
          },
        },
      })
  );

  useEffect(() => () => queryClient.clear(), [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <PwaManager />
      {children}
      <Toaster richColors closeButton />
    </QueryClientProvider>
  );
}
