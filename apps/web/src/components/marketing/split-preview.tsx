"use client";

import { CoinPair, Pizza } from "./table-art";
import { useId, useState } from "react";
import { ArrowDownLeft, ArrowRight, Check, CircleDollarSign, Receipt, Users } from "lucide-react";

const steps = [
  { key: "expense", label: "Expense", icon: Receipt },
  { key: "split", label: "Split", icon: Users },
  { key: "settle", label: "Settle", icon: CircleDollarSign },
] as const;

const members = [
  { initial: "M", name: "Maya", role: "Paid $84.00", tone: "lilac" },
  { initial: "J", name: "Jules", role: "Owes Maya", tone: "lime" },
  { initial: "N", name: "Noah", role: "Owes Maya", tone: "peach" },
] as const;

export function SplitPreview() {
  const [step, setStep] = useState<(typeof steps)[number]["key"]>("split");
  const [repaid, setRepaid] = useState<string[]>([]);
  const balance = (members.length - 1 - repaid.length) * 28;
  const previewId = useId();

  return (
    <figure className="split-preview min-w-0" aria-labelledby={previewId}>
      <figcaption id={previewId} className="sr-only">Example workspace</figcaption>
      <div className="table-orbit" aria-hidden="true" />
      <div className="preview-window">
        <div className="preview-toolbar"><span>Example workspace</span><span>USD</span></div>
        <div className="preview-body">
          <div className="flex min-w-0 items-center gap-3">
            <span className="preview-group-icon grid size-11 shrink-0 place-items-center"><Receipt className="size-5" aria-hidden="true" /></span>
            <div className="min-w-0"><p className="text-xs text-muted-foreground">Friday dinners</p><p className="truncate text-[1.16rem] font-extrabold tracking-tight">Dinner at Mercado</p></div>
            <div className="ml-auto shrink-0 text-right"><p className="text-xs text-muted-foreground">Total</p><p className="text-[1.35rem] font-extrabold tabular-nums">$84.00</p></div>
          </div>
          <div data-selected={step} className="preview-tabs" role="group" aria-label="Explore the example expense">
            {steps.map(({ key, label, icon: Icon }) => <button key={key} aria-pressed={step === key} onClick={() => setStep(key)} type="button"><Icon className="size-3.5" aria-hidden="true" />{label}</button>)}
          </div>
          <div key={step} className="preview-ledger" aria-live="polite">
            {step === "expense" && (
              <div className="min-h-40 px-4 py-3.5">
                <p className="text-xs font-semibold text-muted-foreground">Friday, 12 December</p>
                <div className="mt-4 grid gap-3">
                  <div className="flex items-center justify-between"><span>Category</span><span className="font-bold">Food &amp; drink</span></div>
                  <div className="flex items-center justify-between"><span>Paid by</span><span className="font-bold">Maya</span></div>
                  <div className="flex items-center justify-between"><span>People sharing</span><span className="font-bold">3 people</span></div>
                </div>
              </div>
            )}
            {step === "split" && members.map(({ initial, name, role, tone }) => (
              <div key={name} className="preview-person">
                <span className={`preview-avatar preview-avatar--${tone}`}>{initial}</span>
                <div className="min-w-0"><p className="font-bold">{name}</p><p className="text-[0.71rem] text-muted-foreground">{repaid.includes(name) ? "Repaid Maya" : role}</p></div>
                <span className="ml-auto font-extrabold tabular-nums">$28.00</span>
              </div>
            ))}
            {step === "settle" && (
              <div className="min-h-40 px-4 py-3.5">
                <p className="mb-1 text-xs font-semibold text-muted-foreground">{balance ? "Suggested repayments" : "All settled"}</p>
                {members.slice(1).map(({ name }) => {
                  const paid = repaid.includes(name);
                  return (
                    <button type="button" key={name} aria-label={`Record ${name}’s example repayment`}
                      aria-pressed={paid} className="example-repayment"
                      onClick={() => setRepaid((previous) => previous.includes(name)
                        ? previous.filter((person) => person !== name)
                        : [...previous, name])}>
                      <span className="example-tick">{paid && <Check aria-hidden="true" className="size-4" />}</span>
                      {name}<ArrowRight className="size-3 text-muted-foreground" aria-hidden="true" />Maya
                      <span className="ml-auto font-extrabold tabular-nums">$28.00</span>
                    </button>
                  );
                })}
                <p className="mt-1 text-xs text-muted-foreground">Tap to record or undo in this example.</p>
              </div>
            )}
          </div>
        </div>
      </div>
      <Pizza />
      <CoinPair className="receipt-pals" />
      <div className="preview-balance" aria-live="polite" aria-atomic="true">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-black/10"><ArrowDownLeft className="size-4" aria-hidden="true" /></span>
        <span><span className="block text-[0.68rem] font-bold">{balance ? "Maya is owed" : "All settled"}</span><span key={balance} className="amount-roll text-[1.3rem] leading-tight font-extrabold tabular-nums">${balance}.00</span></span>
      </div>
    </figure>
  );
}
