import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms | Spenza" };

export default function TermsPage() {
  return (
    <main className="policy-page mx-auto max-w-2xl space-y-6 px-5 py-12 leading-7 sm:px-8">
      <Link href="/" className="font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">Back to Spenza</Link>
      <h1 className="text-3xl font-semibold tracking-tight">Terms</h1>
      <p>Spenza helps you track shared expenses and record repayments. Your group arranges and completes payments separately. Confirm the amount, currency, and recipient before paying.</p>
      <h2 className="text-lg font-semibold">Using shared groups</h2>
      <p>Only record expenses and share attachments you have permission to share. Review any changes you make to shared financial records. Group members can see revisions, voids, and reversals in the group history where authorized.</p>
      <h2 className="text-lg font-semibold">Getting help</h2>
      <p>Report application problems through the <a className="underline underline-offset-4" href="https://github.com/vaishnavg121/Spenza/issues">Spenza support tracker</a>. Keep private financial details and account information out of public reports.</p>
    </main>
  );
}
