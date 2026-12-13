import Link from "next/link";
import { ArrowRight, ReceiptText, Smartphone, Users, WalletCards } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IosInstallGuide } from "@/components/pwa/ios-install-guide";

const features = [
  { icon: Users, title: "Keep groups organized", copy: "Invite the people you share costs with and keep each group’s expenses together." },
  { icon: ReceiptText, title: "Split each expense", copy: "Choose who paid and split by equal amounts, exact amounts, percentages, or shares." },
  { icon: WalletCards, title: "Record repayments", copy: "See who owes whom and record repayments as your group settles up." },
];

export default function Home() {
  return (
    <div className="min-h-dvh">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
          <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-lg text-lg font-semibold tracking-tight focus-visible:ring-2 focus-visible:ring-ring">
            <span className="grid size-8 place-items-center rounded-lg bg-emerald-900 text-sm text-white" aria-hidden="true">S</span>
            Spenza
          </Link>
          <Button variant="outline" asChild><Link href="/login">Log in</Link></Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 md:px-8">
        <div className="grid items-center gap-10 py-12 md:grid-cols-[1.05fr_0.95fr] md:gap-14 md:py-20 lg:py-24">
          <div>
            <h1 className="max-w-xl text-4xl leading-[1.06] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              Split expenses with your group.
            </h1>
            <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground sm:text-lg">
              Split a dinner, a trip, or the monthly bills. Spenza tracks who paid, what each person owes, and which repayments are recorded.
            </p>
            <Button size="lg" className="mt-7 w-full bg-emerald-900 text-white hover:bg-emerald-800 sm:w-auto" asChild>
              <Link href="/signup">Create an account <ArrowRight className="size-4" aria-hidden="true" /></Link>
            </Button>
            <details className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
              <summary className="min-h-11 w-fit cursor-pointer rounded-sm py-2 focus-visible:ring-2 focus-visible:ring-ring">
                <Smartphone className="mx-1 inline size-4 align-text-bottom" aria-hidden="true" /> Install Spenza
              </summary>
              <IosInstallGuide />
              <p className="mt-2">On supported desktop and Android browsers, use the browser’s install option.</p>
            </details>
          </div>
          <figure className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm">
            <figcaption className="flex items-center justify-between gap-3 border-b bg-muted/40 px-5 py-3 text-xs text-muted-foreground">
              <span>Example group</span><span>USD</span>
            </figcaption>
            <div className="space-y-5 p-5 sm:p-6">
              <div>
                <p className="text-lg font-semibold">Weekend in Lisbon</p>
                <p className="text-sm text-muted-foreground">4 members</p>
              </div>
              <div className="rounded-xl bg-emerald-50 px-4 py-3 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100">
                <p className="text-sm">You’re owed</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">$42.50</p>
              </div>
              <ul className="divide-y" aria-label="Example expenses">
                <li className="flex items-center justify-between gap-3 py-3"><span>Saturday dinner</span><span className="shrink-0 font-medium tabular-nums">$84.00</span></li>
                <li className="flex items-center justify-between gap-3 pt-3"><span>Station ride</span><span className="shrink-0 font-medium tabular-nums">$18.00</span></li>
              </ul>
            </div>
          </figure>
        </div>
        <ul className="grid gap-6 border-t py-9 sm:grid-cols-3 md:gap-10 md:py-12" aria-label="Spenza features">
          {features.map(({ icon: Icon, title, copy }) => (
            <li key={title} className="flex items-start gap-3">
              <Icon className="mt-0.5 size-5 shrink-0 text-emerald-800 dark:text-emerald-300" aria-hidden="true" />
              <div><h2 className="font-semibold">{title}</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{copy}</p></div>
            </li>
          ))}
        </ul>
      </main>
      <footer className="border-t">
        <nav aria-label="About Spenza" className="mx-auto flex max-w-6xl flex-wrap gap-4 px-5 py-4 text-sm text-muted-foreground md:px-8">
          <Link href="/privacy" className="rounded-sm py-2 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring">Privacy</Link>
          <Link href="/terms" className="rounded-sm py-2 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring">Terms</Link>
          <a href="https://github.com/vaishnavg121/Spenza/issues" className="rounded-sm py-2 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring">Support</a>
        </nav>
      </footer>
    </div>
  );
}
