import type { ReactNode } from "react";
import { ArrowDownLeft, ArrowRight, Check } from "lucide-react";
import { SpenzaBrand } from "@/components/layout/spenza-brand";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell">
      <aside className="auth-story hidden lg:flex">
        <SpenzaBrand className="text-[1.65rem]" />
        <div className="auth-story-content">
          <p className="auth-story-title">Good company.<br /><span>Clear balances.</span></p>
          <p>Keep the dinner bill, the weekend away, and the household budget in their own shared groups.</p>
          <div className="auth-story-ledger" aria-hidden="true">
            <div className="flex items-center gap-3"><span className="auth-story-incoming"><ArrowDownLeft className="size-5" /></span><div><p>Weekend in Porto</p><span>Example balance</span></div><strong className="ml-auto">€56.00</strong></div>
            <div className="auth-story-payment"><Check className="size-4" /><span>Jules</span><ArrowRight className="size-3" /><span>Maya</span><strong className="ml-auto">€28.00</strong></div>
          </div>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-mobile-brand lg:hidden"><SpenzaBrand className="text-[1.55rem]" /></div>
        <div className="auth-form-area">{children}</div>
      </main>
    </div>
  );
}
