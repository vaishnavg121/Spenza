import { WifiOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 text-center">
      <div className="mx-auto max-w-md space-y-6">
        <div className="mx-auto empty-stamp">
          <WifiOff className="size-7" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            You&apos;re Currently Offline
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Spenza requires an active internet connection to access current balances, group activity, and submit financial changes or settlements.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-4 text-left text-xs text-muted-foreground shadow-sm">
          <p className="font-semibold text-foreground mb-1">Your changes</p>
          <p>
            Expenses and settlements entered offline are unsaved. Reconnect before submitting them.
          </p>
        </div>

        <div className="pt-2">
          <Button
            asChild
            size="lg"
            className="w-full sm:w-auto min-h-[44px] px-8 font-bold"
          >
            <a href="">
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
              Retry Connection
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}
