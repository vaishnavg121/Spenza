"use client";

import { useState } from "react";
import Link from "next/link";
import { DEFAULT_CURRENCY, SUPPORTED_GROUP_CURRENCIES } from "@spenza/contracts/currency";
import { useQuery } from "@tanstack/react-query";
import { fetchExpenseSearchApi } from "@/lib/api-search";
import { formatMinorUnitCurrency, parseAmountToMinorUnit } from "@/lib/money";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Receipt } from "lucide-react";
import { format } from "date-fns";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [currency, setCurrency] = useState<string>(DEFAULT_CURRENCY);
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");

  const minAmountMinor = currency && minAmount ? parseAmountToMinorUnit(minAmount) : null;
  const maxAmountMinor = currency && maxAmount ? parseAmountToMinorUnit(maxAmount) : null;
  const invalidAmount = Boolean(currency && ((minAmount && minAmountMinor === null) || (maxAmount && maxAmountMinor === null)));
  const invertedRange = minAmountMinor !== null && maxAmountMinor !== null && BigInt(minAmountMinor) > BigInt(maxAmountMinor);

  const searchParams: Record<string, string> = {};
  if (query.trim()) searchParams.q = query.trim();
  if (currency) searchParams.currency = currency;
  if (minAmountMinor) searchParams.minAmountMinor = minAmountMinor;
  if (maxAmountMinor) searchParams.maxAmountMinor = maxAmountMinor;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["expense-search", searchParams],
    queryFn: () => fetchExpenseSearchApi(searchParams),
    enabled: !invalidAmount && !invertedRange,
  });

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Search Expenses"
        description="Filter and search expenses across all your authorized groups."
      />

      <div className="grid gap-4 rounded-xl border bg-card p-4 shadow-sm sm:grid-cols-3">
        <div className="relative sm:col-span-3">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search by title or description..."
            aria-label="Search expenses"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="search-currency" className="text-sm font-medium">Currency</label>
          <select id="search-currency" value={currency} onChange={(event) => { setCurrency(event.target.value); setMinAmount(""); setMaxAmount(""); }} className="min-h-11 rounded-lg border bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring">
            <option value="">All currencies</option>
            {SUPPORTED_GROUP_CURRENCIES.map((code) => <option key={code} value={code}>{code}</option>)}
          </select>
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="search-min" className="text-sm font-medium">Minimum amount</label>
          <Input id="search-min" inputMode="decimal" placeholder={currency ? formatMinorUnitCurrency("0", currency) : undefined} disabled={!currency} value={minAmount} onChange={(event) => setMinAmount(event.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="search-max" className="text-sm font-medium">Maximum amount</label>
          <Input id="search-max" inputMode="decimal" placeholder={currency ? formatMinorUnitCurrency("0", currency) : undefined} disabled={!currency} value={maxAmount} onChange={(event) => setMaxAmount(event.target.value)} />
        </div>
        {!currency ? <p className="text-sm text-muted-foreground sm:col-span-3">Choose a currency to filter by amount.</p> : null}
      </div>

      {invalidAmount || invertedRange ? (
        <p role="alert" className="text-sm text-destructive">{invalidAmount ? "Enter valid amounts with up to two decimal places." : "The minimum amount must be at most the maximum."}</p>
      ) : isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={Receipt}
          title="Search failed"
          description="Could not perform expense search. Please check your filter inputs."
          action={
            <button
              type="button"
              onClick={() => refetch()}
              className="min-h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
            >
              Try again
            </button>
          }
        />
      ) : data?.data.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No expenses found"
          description="Try adjusting your search query or price bounds."
        />
      ) : (
        <div className="space-y-3">
          {data?.data.map((expense) => (
            <div
              key={expense.id}
              className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
              <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-muted text-center leading-tight">
                  <span className="text-xs font-medium uppercase text-muted-foreground">
                    {format(new Date(expense.date), "MMM")}
                  </span>
                  <span className="text-lg font-bold">{format(new Date(expense.date), "dd")}</span>
                </div>
                <div className="min-w-0">
                  <Link href={`/dashboard/groups/${expense.groupId}`} className="block truncate rounded-sm font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring">{expense.title}</Link>
                  {expense.description && (
                    <p className="truncate text-xs text-muted-foreground">{expense.description}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t pt-3 sm:border-0 sm:pt-0">
                <span className="text-base font-bold tabular-nums text-foreground">
                  {formatMinorUnitCurrency(expense.totalMinor, expense.currency)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
