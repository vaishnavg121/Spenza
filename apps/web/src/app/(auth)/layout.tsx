import type { ReactNode } from "react";
import { CoinPair } from "@/components/marketing/table-art";
import { SpenzaBrand } from "@/components/layout/spenza-brand";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell">
      <aside className="auth-story hidden lg:flex">
        <SpenzaBrand className="text-[1.65rem]" />
        <div className="auth-story-content">
          <CoinPair className="auth-pals" />
          <p className="auth-story-title">Good company.<br /><span>Clear balances.</span></p>
          <p>One place for shared bills, from a quick coffee to the rent.</p>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-mobile-brand lg:hidden"><SpenzaBrand className="text-[1.55rem]" /></div>
        <div className="auth-form-area">{children}</div>
      </main>
    </div>
  );
}
