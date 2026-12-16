import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy | Spenza" };

export default function PrivacyPage() {
  return (
    <main className="policy-page mx-auto max-w-2xl space-y-6 px-5 py-12 leading-7 sm:px-8">
      <Link href="/" className="font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">Back to Spenza</Link>
      <h1 className="text-3xl font-semibold tracking-tight">Privacy</h1>
      <p>Spenza uses your account details to sign you in and connect your profile to the groups you join. Clerk manages sign-in and verification. Vercel hosts the application. Spenza stores application records in PostgreSQL and receipt images in private object storage.</p>
      <h2 className="text-lg font-semibold">What groups can see</h2>
      <p>Members with access to a group can see its shared expenses, allocations, repayments, activity, and attachments, subject to their permissions. Your group may also see your profile details. Share invitations only with the people you intend to invite.</p>
      <h2 className="text-lg font-semibold">Browser storage and notifications</h2>
      <p>Spenza stores your appearance preference in the browser and may cache public assets for installation and offline messaging. If you enable browser notifications, Spenza stores the subscription details needed to send them.</p>
      <h2 className="text-lg font-semibold">Questions about your data</h2>
      <p>Use the <a className="underline underline-offset-4" href="https://github.com/vaishnavg121/Spenza/issues">Spenza support tracker</a> to ask for a private contact method. The tracker is public. Keep account details, receipts, and invite links out of issues.</p>
    </main>
  );
}
