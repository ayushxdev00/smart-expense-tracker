import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Plus, Sparkles, Wallet } from "lucide-react";
import { toast } from "sonner";

import { BudgetBadge, BudgetMeter } from "@/components/budget-meter";
import { CategoryDonut, toSlices } from "@/components/charts/category-donut";
import { TrendChart, fillMonths } from "@/components/charts/trend-chart";
import {
  EmptyState,
  PageHeader,
  PagePending,
  Panel,
  PanelTitle,
  RouteError,
  RouteNotFound,
} from "@/components/page-states";
import { useTransactionActions } from "@/components/transaction-dialog";
import { TransactionRow } from "@/components/transaction-row";
import { Button } from "@/components/ui/button";
import { useMoney } from "@/hooks/use-settings";
import { budgetStatus, effectiveMonthlyBudget } from "@/lib/budget";
import { getCategory } from "@/lib/categories";
import { currentMonth, formatMonthLabel, monthRange, percent, shiftMonth } from "@/lib/format";
import {
  budgetsQuery,
  categoryTotalsQuery,
  errorMessage,
  loadDemoData,
  monthlyTotalsQuery,
  recentTransactionsQuery,
  settingsQuery,
} from "@/lib/queries";
import { cn } from "@/lib/utils";

const TREND_MONTHS = 6;

function ranges(month: string) {
  return {
    thisMonth: monthRange(month),
    trend: { from: monthRange(shiftMonth(month, -(TREND_MONTHS - 1))).from, to: monthRange(month).to },
  };
}

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard · Pocketwise" },
      { name: "description", content: "This month's spending, budget and recent transactions." },
      { property: "og:title", content: "Dashboard · Pocketwise" },
      { property: "og:description", content: "This month's spending, budget and recent transactions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context: { queryClient } }) => {
    const r = ranges(currentMonth());
    await Promise.all([
      queryClient.ensureQueryData(settingsQuery),
      queryClient.ensureQueryData(budgetsQuery),
      queryClient.ensureQueryData(categoryTotalsQuery(r.thisMonth)),
      queryClient.ensureQueryData(monthlyTotalsQuery(r.trend)),
      queryClient.ensureQueryData(recentTransactionsQuery),
    ]);
  },
  pendingComponent: PagePending,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Dashboard,
});

function Dashboard() {
  const month = currentMonth();
  const r = ranges(month);
  const { money } = useMoney();
  const { add, edit, remove } = useTransactionActions();
  const queryClient = useQueryClient();

  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { data: budgets } = useSuspenseQuery(budgetsQuery);
  const { data: totals } = useSuspenseQuery(categoryTotalsQuery(r.thisMonth));
  const { data: monthly } = useSuspenseQuery(monthlyTotalsQuery(r.trend));
  const { data: recent } = useSuspenseQuery(recentTransactionsQuery);

  const seed = useMutation({
    mutationFn: loadDemoData,
    onSuccess: async () => {
      toast.success("Sample data loaded");
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(errorMessage(error, "We couldn't load the sample data.")),
  });

  const expenses = totals.filter((t) => t.type === "expense");
  const spent = expenses.reduce((sum, t) => sum + t.total, 0);
  const income = totals.filter((t) => t.type === "income").reduce((sum, t) => sum + t.total, 0);
  const budget = effectiveMonthlyBudget(
    settings.monthlyBudget,
    budgets.map((b) => Number(b.amount)),
  );
  const remaining = budget === null ? null : budget - spent;
  const status = budget === null ? "ok" : budgetStatus(spent, budget);

  const trend = fillMonths(monthly, month, TREND_MONTHS);
  const lastMonthSpent = trend.at(-2)?.expense ?? 0;
  const change = lastMonthSpent > 0 ? ((spent - lastMonthSpent) / lastMonthSpent) * 100 : null;

  const spentByCategory = new Map(expenses.map((t) => [t.category, t.total]));
  const watchlist = budgets
    .map((b) => {
      const used = spentByCategory.get(b.category) ?? 0;
      const limit = Number(b.amount);
      return { ...b, used, limit, ratio: used / limit, status: budgetStatus(used, limit) };
    })
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, 4);

  const header = (
    <PageHeader
      eyebrow={formatMonthLabel(month)}
      title="Dashboard"
      actions={
        <Button onClick={() => add()} className="hidden lg:inline-flex">
          <Plus /> Add transaction
        </Button>
      }
    />
  );

  if (recent.length === 0) {
    return (
      <>
        {header}
        <Panel>
          <EmptyState
            icon={Wallet}
            title="Start with your first entry"
            description="Add an expense or some income and Pocketwise will build your month from there. Want a tour first? Load sample data and remove it whenever you like."
          >
            <Button onClick={() => add()}>
              <Plus /> Add transaction
            </Button>
            <Button variant="outline" onClick={() => seed.mutate()} disabled={seed.isPending}>
              <Sparkles /> {seed.isPending ? "Loading…" : "Load sample data"}
            </Button>
          </EmptyState>
        </Panel>
      </>
    );
  }

  return (
    <>
      {header}

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2" aria-labelledby="spent-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="spent-heading" className="eyebrow">
                Spent this month
              </h2>
              <p className="mt-2 font-display text-5xl leading-none tracking-tight sm:text-6xl" data-testid="spent-total">
                {money(spent)}
              </p>
            </div>
            {change !== null ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
                  change > 0 ? "bg-warning-soft text-warning" : "bg-success-soft text-success",
                )}
              >
                {change > 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                {Math.abs(Math.round(change))}% vs {formatMonthLabel(shiftMonth(month, -1), "MMM")}
              </span>
            ) : null}
          </div>

          {budget !== null && remaining !== null ? (
            <div className="mt-7">
              <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2">
                  <span className="text-muted-foreground">Monthly budget</span>
                  <BudgetBadge status={status} />
                </span>
                <span className="num text-muted-foreground">
                  {Math.round(percent(spent, budget))}% of {money(budget)}
                </span>
              </div>
              <BudgetMeter spent={spent} limit={budget} label="Monthly budget used" className="h-2.5" />
              <p className="mt-3 text-sm" data-testid="remaining-budget">
                {remaining >= 0 ? (
                  <>
                    <span className="num font-medium">{money(remaining)}</span>{" "}
                    <span className="text-muted-foreground">left to spend this month</span>
                  </>
                ) : (
                  <>
                    <span className="num font-medium text-destructive">{money(Math.abs(remaining))}</span>{" "}
                    <span className="text-muted-foreground">over your monthly budget</span>
                  </>
                )}
              </p>
            </div>
          ) : (
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-4">
              <p className="text-sm text-muted-foreground">
                Set a monthly budget to see how much you have left to spend.
              </p>
              <Button asChild variant="outline" size="sm">
                <Link to="/budgets">Set a budget</Link>
              </Button>
            </div>
          )}
        </Panel>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
          <Panel>
            <h2 className="eyebrow">Income</h2>
            <p className="num mt-2 text-2xl font-medium text-success">{money(income)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Received this month</p>
          </Panel>
          <Panel>
            <h2 className="eyebrow">Net</h2>
            <p className={cn("num mt-2 text-2xl font-medium", income - spent < 0 && "text-destructive")}>
              {income - spent < 0 ? "−" : ""}
              {money(Math.abs(income - spent))}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Income minus spending</p>
          </Panel>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3">
          <PanelTitle
            title="Where it went"
            hint="Spending by category this month"
            action={
              <Button asChild variant="ghost" size="sm">
                <Link to="/insights">
                  Insights <ArrowRight />
                </Link>
              </Button>
            }
          />
          {expenses.length > 0 ? (
            <CategoryDonut slices={toSlices(expenses)} centerLabel="Spent" />
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No spending recorded this month yet.
            </p>
          )}
        </Panel>

        <Panel className="lg:col-span-2">
          <PanelTitle
            title="Budget watchlist"
            hint="Categories closest to their limit"
            action={
              <Button asChild variant="ghost" size="sm">
                <Link to="/budgets">
                  All <ArrowRight />
                </Link>
              </Button>
            }
          />
          {watchlist.length > 0 ? (
            <ul className="space-y-4">
              {watchlist.map((b) => (
                <li key={b.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate">{getCategory(b.category).label}</span>
                      {b.status !== "ok" ? <BudgetBadge status={b.status} /> : null}
                    </span>
                    <span className="num shrink-0 text-xs text-muted-foreground">
                      {money(b.used)} / {money(b.limit)}
                    </span>
                  </div>
                  <BudgetMeter
                    spent={b.used}
                    limit={b.limit}
                    label={`${getCategory(b.category).label} budget used`}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No category budgets yet. Add one to get a warning before you overspend.
            </p>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3">
          <PanelTitle
            title="Recent transactions"
            action={
              <Button asChild variant="ghost" size="sm">
                <Link to="/transactions">
                  View all <ArrowRight />
                </Link>
              </Button>
            }
          />
          <ul className="divide-y">
            {recent.map((tx) => (
              <TransactionRow key={tx.id} tx={tx} onEdit={edit} onDelete={remove} />
            ))}
          </ul>
        </Panel>

        <Panel className="lg:col-span-2">
          <PanelTitle title="Last 6 months" hint="Total spent per month" />
          <TrendChart data={trend} showIncome={false} height={280} />
        </Panel>
      </div>
    </>
  );
}