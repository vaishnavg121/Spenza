"use client";

import { useQuery } from "@tanstack/react-query";
import { useReducedMotion } from "framer-motion";
import { Amount, LedgerArt } from "@/components/ui/ledger-art";
import { useState } from "react";
import { fetchAnalyticsApi } from "@/lib/api-analytics";
import { fetchGroups } from "@/lib/api-groups";
import { formatMinorUnitCurrency } from "@/lib/money";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend } from "recharts";
import { BarChart3, Wallet, CreditCard, PieChart } from "lucide-react";
import { Input } from "@/components/ui/input";

export default function AnalyticsPage() {
  const reduceMotion = useReducedMotion();
  const [groupId, setGroupId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const invalidRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const { data: groups } = useQuery({ queryKey: ["groups", false], queryFn: () => fetchGroups() });
  const requiresGroup = !groupId && new Set(groups?.map(({ currency }) => currency)).size > 1;
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["analytics", groupId, dateFrom, dateTo],
    queryFn: () => fetchAnalyticsApi({
      ...(groupId ? { groupId } : {}),
      ...(dateFrom ? { dateFrom: new Date(`${dateFrom}T00:00:00`).toISOString() } : {}),
      ...(dateTo ? { dateTo: new Date(`${dateTo}T23:59:59.999`).toISOString() } : {}),
    }),
    enabled: !invalidRange && !requiresGroup && (groups !== undefined || Boolean(groupId)),
  });
  const header = <><PageHeader title="Analytics" description="Your share of spending by group, category, and month." /><div className="workspace-panel grid gap-3 sm:grid-cols-3" aria-label="Filter spending">
    <label className="grid min-w-0 gap-1.5 text-sm font-bold">Group<select className="min-h-11 rounded-lg border border-input bg-card px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring" value={groupId} onChange={(event) => setGroupId(event.target.value)}><option value="">{requiresGroup ? "Choose a group" : "All groups"}</option>{groups?.map((group) => <option key={group.id} value={group.id}>{group.name} ({group.currency})</option>)}</select></label>
    <label className="grid min-w-0 gap-1.5 text-sm font-bold">From<Input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
    <label className="grid min-w-0 gap-1.5 text-sm font-bold">To<Input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
    {invalidRange ? <p className="text-sm text-destructive sm:col-span-3" role="alert">The start date must be on or before the end date.</p> : null}
  </div></>;

  if (invalidRange) return <div className="space-y-6">{header}</div>;
  if (requiresGroup) return <div className="space-y-6">{header}<EmptyState icon={BarChart3} title="Choose a group" description="Your groups use different currencies. Select a group to see its spending in its own currency." /></div>;

  if (isLoading) {
    return (
      <div className="space-y-6">
        {header}
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-6">{header}<EmptyState
        icon={BarChart3}
        title="Analytics unavailable"
        description="Could not load your spending insights right now."
        action={
          <button
            type="button"
            onClick={() => refetch()}
            className="min-h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Try again
          </button>
        }
      /></div>
    );
  }

  const monthlyChartData = data.monthlyTrends.map((trend) => ({
    ...trend,
    month: trend.month,
    Personal: Number(trend.personalSpendingMinor) / 100,
    GroupTotal: Number(trend.groupTotalMinor) / 100,
  }));

  return (
    <div className="space-y-6 sm:space-y-8">
      {header}

      <div className="analysis-totals grid gap-4 sm:grid-cols-3">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-extrabold">Personal spending · {data.currency}</CardTitle>
            <Wallet className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
              <Amount value={formatMinorUnitCurrency(data.personalSpendingMinor, data.currency)} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Your assigned expense allocations</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Contributed</CardTitle>
            <CreditCard className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 sm:text-3xl">
              {formatMinorUnitCurrency(data.totalContributedMinor, data.currency)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Upfront payments made by you</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm sm:col-span-3 lg:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Group Expenses Total</CardTitle>
            <PieChart className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
              {formatMinorUnitCurrency(data.totalGroupExpensesMinor, data.currency)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Expenses in the selected period</p>
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>Monthly Spending Trend</CardTitle>
            <CardDescription>Your share and total group spending in {data.currency}.</CardDescription>
        </CardHeader>
        <CardContent className="px-3 sm:px-5">
          <div className="mt-4 h-64 w-full min-w-0 sm:h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData}>
                <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="var(--muted-foreground)"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => formatMinorUnitCurrency(
                    String(Math.round(Number(value) * 100)),
                    data.currency,
                  )}
                />
                <Tooltip cursor={{ fill: "var(--muted)" }} contentStyle={{ borderRadius: "16px", boxShadow: "var(--lift)", padding: "12px 16px", border: "1px solid var(--border)", background: "var(--card)", color: "var(--foreground)" }} formatter={(_value, _name, item) => formatMinorUnitCurrency(item.dataKey === "Personal" ? item.payload.personalSpendingMinor : item.payload.groupTotalMinor, data.currency)} />
                <Legend iconType="circle" iconSize={10} wrapperStyle={{ fontSize: 13, paddingTop: 12 }} />
                <Bar dataKey="Personal" name="Your share" fill="var(--chart-1)" maxBarSize={54} radius={[10, 10, 2, 2]} isAnimationActive={reduceMotion === false} animationDuration={420} />
                <Bar dataKey="GroupTotal" name="Group total" fill="var(--chart-2)" maxBarSize={54} radius={[10, 10, 2, 2]} isAnimationActive={reduceMotion === false} animationDuration={420} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Category Distribution</CardTitle>
            <CardDescription>Personal spending grouped by category.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.categoryBreakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground">No category data available.</p>
            ) : (
              data.categoryBreakdown.map((cat) => (
                <div key={cat.categoryId || "uncategorized"} className="space-y-1">
                  <div className="flex items-center justify-between text-sm font-medium">
                    <span className="flex items-center gap-2"><LedgerArt name={cat.categoryName} />{cat.categoryName}</span>
                    <span>{formatMinorUnitCurrency(cat.totalMinor, data.currency)}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="category-fill h-full rounded-full bg-primary"
                      style={{ width: `${(cat.percentageBps / 100).toFixed(1)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Group Breakdown</CardTitle>
            <CardDescription>Your personal share across your active groups.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.groupBreakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active groups.</p>
            ) : (
              data.groupBreakdown.map((g) => (
                <div key={g.groupId} className="flex items-center gap-3 border-b pb-3 last:border-0 last:pb-0">
                  <LedgerArt name={g.groupName} group />
                  <div>
                    <p className="font-medium text-sm">{g.groupName}</p>
                    <p className="text-xs text-muted-foreground">
                      Total group volume: {formatMinorUnitCurrency(g.totalExpensesMinor, data.currency)}
                    </p>
                  </div>
                  <div className="ml-auto text-right font-bold text-sm text-foreground">
                    {formatMinorUnitCurrency(g.personalSpendingMinor, data.currency)}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
