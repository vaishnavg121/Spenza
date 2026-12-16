import Link from "next/link";
import { ArrowRight, ArrowUpRight, HandCoins, ReceiptText, Smartphone, Users } from "lucide-react";
import { SpenzaBrand } from "@/components/layout/spenza-brand";
import { SplitPreview } from "@/components/marketing/split-preview";
import { IosInstallGuide } from "@/components/pwa/ios-install-guide";

const features = [
  { icon: Users, title: "A place for each group", copy: "Keep rent, weekend trips, and the regular dinner crew in their own ledgers." },
  { icon: ReceiptText, title: "A split that fits the bill", copy: "Split equally, enter exact amounts, use percentages or shares, and record more than one payer." },
  { icon: HandCoins, title: "A clear way to settle", copy: "See who owes whom, then record a repayment once it’s made." },
];

export default function Home() {
  return (
    <div className="marketing-page min-h-dvh">
      <header className="marketing-header">
        <nav aria-label="Main" className="marketing-width flex min-h-[4.6rem] items-center justify-between gap-2 py-2 sm:gap-5">
          <SpenzaBrand className="text-[1.55rem]" />
          <a href="#how-it-works" className="marketing-nav-link ml-auto hidden sm:inline-flex">How it works</a>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <Link href="/login" className="marketing-nav-link">Log in</Link>
            <Link href="/signup" className="marketing-cta marketing-cta--header">Get started<ArrowUpRight className="hidden size-3.5 sm:block" aria-hidden="true" /></Link>
          </div>
        </nav>
      </header>

      <main>
        <section className="marketing-hero">
          <div className="marketing-width marketing-hero-grid">
            <div className="min-w-0">
              <h1>Split the bill.<br /> <span>Keep the fun.<svg viewBox="0 0 440 24" aria-hidden="true"><path d="M6 18Q166 -1 434 12Q227 7 75 22" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /></svg></span></h1>
              <p className="marketing-intro">From Friday dinners to weekends away, see who paid, split each expense and keep track of who owes what.</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 sm:mt-9">
                <Link href="/signup" className="marketing-cta">Create an account<ArrowRight className="size-[1.05rem]" aria-hidden="true" /></Link>
                <a href="#how-it-works" className="marketing-nav-link">See how it works</a>
              </div>
            </div>
            <SplitPreview />
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="feature-heading" className="marketing-width marketing-features scroll-mt-4">
          <h2 id="feature-heading">One tab for the whole table.</h2>
          <ul className="marketing-feature-grid">
            {features.map(({ icon: Icon, title, copy }) => (
              <li key={title}>
                <div className="marketing-feature-icon"><Icon className="size-5" aria-hidden="true" /></div>
                <h3>{title}</h3><p>{copy}</p>
              </li>
            ))}
          </ul>
          <details className="marketing-install group">
            <summary className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg py-2 font-bold focus-visible:ring-2 focus-visible:ring-ring"><Smartphone className="size-[1.125rem]" aria-hidden="true" />Install Spenza</summary>
            <div className="pb-4 pl-8 text-sm text-muted-foreground"><IosInstallGuide /><p className="mt-2">On supported desktop and Android browsers, select Install in your browser.</p></div>
          </details>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="marketing-width flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-5">
          <SpenzaBrand className="text-xl" />
          <nav aria-label="About Spenza" className="flex flex-wrap gap-x-5 text-sm text-muted-foreground">
            <Link href="/privacy" className="marketing-nav-link">Privacy</Link>
            <Link href="/terms" className="marketing-nav-link">Terms</Link>
            <a href="https://github.com/vaishnavg121/Spenza/issues" className="marketing-nav-link">Support</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
