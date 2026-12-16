"use client";

import { DEFAULT_CURRENCY } from "@spenza/contracts/currency";
import { useState } from "react";
import { CoinPair } from "@/components/marketing/table-art";
import { Amount, LedgerArt } from "@/components/ui/ledger-art";
import { fetchProfileApi } from "@/lib/api-profile";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, HandCoins, Plus, Receipt, WalletCards } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fetchDashboardApi } from "@/lib/api-dashboard";
import { fetchGroups } from "@/lib/api-groups";
import { formatMinorUnitCurrency } from "@/lib/money";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { ActivityItem, DashboardCurrencySummary } from "@spenza/contracts";

const ZERO = BigInt(0);

function BalanceOverview({ summary }: { summary: DashboardCurrencySummary }) {
  const { currency, netBalanceMinor, totalOwedMinor, totalOwingMinor } = summary;
  const net = BigInt(netBalanceMinor);
  const sign = net < ZERO ? "−" : net > ZERO ? "+" : "";
  return (
    <article className="balance-overview" aria-label={`${currency} balances`}>
      <div className="balance-position">
        <div className="flex items-center justify-between gap-2"><h2>Net balance</h2><span className="balance-currency">{currency}</span></div>
        <strong><Amount value={sign + formatMinorUnitCurrency(String(net < ZERO ? -net : net), currency)} /></strong>
        <CoinPair className="wallet-art" />
        <p>{net === ZERO ? "You’re balanced" : net > ZERO ? "Net amount coming in" : "Net amount to repay"}</p>
      </div>
      <div className="balance-movements">
        <div><span><ArrowDownLeft className="size-4" aria-hidden="true" />Others owe you</span><strong>{formatMinorUnitCurrency(totalOwedMinor, currency)}</strong></div>
        <div><span><ArrowUpRight className="size-4" aria-hidden="true" />You owe others</span><strong>{formatMinorUnitCurrency(totalOwingMinor, currency)}</strong></div>
      </div>
    </article>
  );
}

function SpendingChart({ summary }: { summary: DashboardCurrencySummary }) {
  const peak = summary.spendingChart.reduce((maximum, month) => {
    const value = BigInt(month.spendingMinor);
    return value > maximum ? value : maximum;
  }, ZERO);
  return (
    <section className="workspace-panel">
      <div className="workspace-panel-heading"><h2>Spending over time</h2><span>{summary.currency}</span></div>
      <ol className="spending-bars" aria-label={`Six months of spending in ${summary.currency}`}>
        {summary.spendingChart.map(({ month, spendingMinor }) => {
          const value = BigInt(spendingMinor);
          const height = peak && value ? Math.max(3, Number(value * BigInt(100) / peak)) : 0;
          const amount = formatMinorUnitCurrency(spendingMinor, summary.currency);
          return <li key={month} tabIndex={0} aria-label={`${month}, ${amount}`} title={`${month} · ${amount}`}><span className="spending-bar-track"><i style={{ height: `${height}%` }} /></span><span>{month}</span><span className="bar-tip">{amount}</span></li>;
        })}
      </ol>
    </section>
  );
}

const actions: Record<string, string> = {
  EXPENSE_ADDED: "Added an expense", EXPENSE_UPDATED: "Updated an expense", EXPENSE_DELETED: "Voided an expense",
  SETTLEMENT_MADE: "Recorded a payment", SETTLEMENT_REVERSED: "Reversed a payment", GROUP_CREATED: "Created a group", USER_JOINED: "Joined a group",
};

function activityTitle(activity: ActivityItem) {
  const action = actions[activity.action] ?? "Updated the group";
  const title = activity.details?.title;
  return typeof title === "string" ? `${action} · ${title}` : action;
}

export default function DashboardPage() {
  const [currency, setCurrency] = useState<string>(DEFAULT_CURRENCY);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: fetchProfileApi });
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["dashboard-data"], queryFn: fetchDashboardApi });
  const { data: groups } = useQuery({ queryKey: ["groups", false], queryFn: () => fetchGroups() });

  if (isLoading) return <div className="space-y-5" aria-label="Loading dashboard" aria-busy="true"><Skeleton className="h-10 w-40" /><Skeleton className="h-60 w-full rounded-2xl" /><Skeleton className="h-64 w-full rounded-2xl" /></div>;
  if (isError || !data) return <EmptyState icon={Receipt} title="Dashboard unavailable" description="Your dashboard could not be loaded." action={<Button onClick={() => refetch()}>Try again</Button>} />;

  const summary = data.currencySummaries.find((item) => item.currency === currency) ?? data.currencySummaries[0];
  return (
    <div className="money-home space-y-6 sm:space-y-8">
      <PageHeader title="Dashboard" description={profile?.name ? `Welcome, ${profile.name}.` : undefined} action={groups?.length ? <DropdownMenu>
        <DropdownMenuTrigger className={buttonVariants({ className: "quick-expense" })}><Plus className="size-4" aria-hidden="true" />Add expense</DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-72 w-[min(17rem,calc(100vw-2rem))] overflow-auto">
          {groups.map((group) => <DropdownMenuItem key={group.id} render={<Link href={`/dashboard/groups/${group.id}?add=expense`} />}><span className="truncate">{group.name}</span><span className="ml-auto text-xs text-muted-foreground">{group.currency}</span></DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu> : <Button asChild><Link href="/dashboard/groups"><WalletCards className="size-4" aria-hidden="true" />Open groups</Link></Button>} />
      {summary ? (
        <div className="wallet-layout">
          <div className="wallet-body">
            {data.currencySummaries.length > 1 && (
              <div className="currency-switch" role="group" aria-label="Balance currency">
                {data.currencySummaries.map((item) => (
                  <button key={item.currency} aria-pressed={summary.currency === item.currency}
                    onClick={() => setCurrency(item.currency)}>{item.currency}</button>
                ))}
              </div>
            )}
            <BalanceOverview summary={summary} />
          </div>
          <SpendingChart key={summary.currency} summary={summary} />
        </div>
      ) : (
        <section className="first-group">
          <CoinPair className="w-44" />
          <div><h2 className="text-3xl font-bold">Your first shared tab</h2>
            <p className="mt-2">Create or join a group to start splitting expenses.</p></div>
        </section>
      )}

      <div className="home-journal">
        <section className="workspace-panel">
          <div className="workspace-panel-heading"><h2>Recent expenses</h2><Link href="/dashboard/search">Find expenses <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
          {data.recentExpenses.length ? <ul className="divide-y">{data.recentExpenses.map((expense) => <li key={expense.id} className="workspace-row">
            <LedgerArt name={expense.categoryName || expense.title} />
            <Link href={`/dashboard/groups/${expense.groupId}`} className="workspace-row-text hover:underline focus-visible:ring-2 focus-visible:ring-ring"><strong>{expense.title}</strong><span>{formatDistanceToNow(new Date(expense.date), { addSuffix: true })}</span></Link>
            <strong className="text-right tabular-nums">{formatMinorUnitCurrency(expense.totalMinor, expense.currency)}</strong>
          </li>)}</ul> : <p className="workspace-panel-empty">No expenses to show yet.</p>}
        </section>
        <section className="workspace-panel">
          <div className="workspace-panel-heading"><h2>Your groups</h2><Link href="/dashboard/groups">View all <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
          {groups?.length ? <ul className="divide-y">{groups.slice(0, 4).map((group) => <li key={group.id}><Link href={`/dashboard/groups/${group.id}`} className="workspace-row rounded-lg hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"><LedgerArt name={group.name} group /><span className="workspace-row-text"><strong>{group.name}</strong><span>{group.members.length} {group.members.length === 1 ? "member" : "members"}</span></span><span className="text-xs text-muted-foreground">{group.currency}</span><ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /></Link></li>)}</ul> : <p className="workspace-panel-empty">{groups ? "No active groups yet." : "Group list is available on the Groups page."}</p>}
        </section>

        <section className="workspace-panel">
          <div className="workspace-panel-heading"><h2>Recent payments</h2></div>
          {data.recentSettlements.length ? <ul className="divide-y">{data.recentSettlements.map((payment) => <li key={payment.id} className="workspace-row"><span className="workspace-row-icon"><HandCoins className="size-4" aria-hidden="true" /></span><span className="workspace-row-text"><strong>{payment.kind === "REVERSAL" ? "Reversed payment" : "Payment recorded"}</strong><span>{formatDistanceToNow(new Date(payment.date), { addSuffix: true })}</span></span><strong className="text-right tabular-nums">{formatMinorUnitCurrency(payment.amountMinor, payment.currency)}</strong></li>)}</ul> : <p className="workspace-panel-empty">No repayments recorded yet.</p>}
        </section>
        <section className="workspace-panel">
          <div className="workspace-panel-heading"><h2>Recent activity</h2><Link href="/dashboard/activity">View activity <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
          {data.recentActivities.length ? <ul className="divide-y">{data.recentActivities.slice(0, 5).map((item) => <li key={item.id} className="workspace-row"><span className="workspace-row-icon group-identity" aria-hidden="true">{item.user?.name.slice(0, 2).toUpperCase() ?? "S"}</span><span className="workspace-row-text"><strong>{activityTitle(item)}</strong><span>{item.user?.name ?? "A member"}{item.group?.name ? ` · ${item.group.name}` : ""}</span></span><time className="text-right text-xs text-muted-foreground" dateTime={item.createdAt}>{formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}</time></li>)}</ul> : <p className="workspace-panel-empty">Your group activity will appear here.</p>}
        </section>
      </div>
    </div>
  );
}
