import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ChartPie, ChevronLeft, ChevronRight } from "lucide-react";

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
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useMoney } from "@/hooks/use-settings";
import { getCategory } from "@/lib/categories";
import {
  currentMonth,
  formatMonthLabel,
  isValidMonth,
  monthRange,
  percent,
  shiftMonth,
} from "@/lib/format";
import { categoryTotalsQuery, monthlyTotalsQuery, settingsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

interface InsightsSearch {
  month?: string;
  span?: 6 | 12;
}

function trendRange(span: number) {
  const end = currentMonth();
  return { from: monthRange(shiftMonth(end, -(span - 1))).from, to: monthRange(end).to };
}

export const Route = createFileRoute("/_authenticated/insights")({
  validateSearch: (s: Record<string, unknown>): InsightsSearch => {
    const out: InsightsSearch = {};
    const month = s["month"];
    if (isValidMonth(month) && month <= currentMonth() && month >= "2000-01") out.month = month;
    if (Number(s["span"]) === 12) out.span = 12;
    return out;
  },
  loaderDeps: ({ search }) => ({ month: search.month, span: search.span }),
  head: () => ({
    meta: [
      { title: "Insights · Pocketwise" },
      { name: "description", content: "Category breakdown and monthly trends for your spending and income." },
      { property: "og:title", content: "Insights · Pocketwise" },
      { property: "og:description", content: "Category breakdown and monthly trends for your spending and income." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context: { queryClient }, deps }) => {
    await Promise.all([
      queryClient.ensureQueryData(settingsQuery),
      queryClient.ensureQueryData(categoryTotalsQuery(monthRange(deps.month ?? currentMonth()))),
      queryClient.ensureQueryData(monthlyTotalsQuery(trendRange(deps.span ?? 6))),
    ]);
  },
  pendingComponent: PagePending,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Insights,
});

function Insights() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { money } = useMoney();
  const month = search.month ?? currentMonth();
  const span = search.span ?? 6;
  const isCurrent = month === currentMonth();

  const { data: totals } = useSuspenseQuery(categoryTotalsQuery(monthRange(month)));
  const { data: monthly } = useSuspenseQuery(monthlyTotalsQuery(trendRange(span)));

  const expenses = totals.filter((t) => t.type === "expense");
  const incomes = totals.filter((t) => t.type === "income");
  const spent = expenses.reduce((sum, t) => sum + t.total, 0);
  const income = incomes.reduce((sum, t) => sum + t.total, 0);
  const trend = fillMonths(monthly, currentMonth(), span);
  const active = trend.filter((m) => m.expense > 0);
  const average = active.length > 0 ? active.reduce((s, m) => s + m.expense, 0) / active.length : 0;
  const highest = active.reduce<(typeof trend)[number] | null>(
    (best, m) => (best === null || m.expense > best.expense ? m : best),
    null,
  );
  const hasAnything = trend.some((m) => m.expense > 0 || m.income > 0) || totals.length > 0;

  function setMonth(next: string) {
    void navigate({
      to: ".",
      search: (prev) => {
        const { month: _m, ...rest } = prev;
        return next === currentMonth() ? rest : { ...rest, month: next };
      },
    });
  }

  return (
    <>
      <PageHeader
        eyebrow="Analysis"
        title="Insights"
        description="See which categories take the most and how your months compare."
      />

      {!hasAnything ? (
        <Panel>
          <EmptyState
            icon={ChartPie}
            title="Nothing to chart yet"
            description="Once you add a few transactions, your category breakdown and monthly trends will show up here."
          />
        </Panel>
      ) : (
        <>
          <Panel>
            <PanelTitle
              title="Category breakdown"
              hint={formatMonthLabel(month)}
              action={
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon-sm"
                    aria-label="Previous month"
                    onClick={() => setMonth(shiftMonth(month, -1))}
                  >
                    <ChevronLeft />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    aria-label="Next month"
                    disabled={isCurrent}
                    onClick={() => setMonth(shiftMonth(month, 1))}
                  >
                    <ChevronRight />
                  </Button>
                </div>
              }
            />
            {expenses.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                No spending recorded in {formatMonthLabel(month)}.
              </p>
            ) : (
              <div className="grid gap-8 lg:grid-cols-2">
                <CategoryDonut slices={toSlices(expenses)} centerLabel="Spent" />
                <div>
                  <h3 className="eyebrow mb-3">All categories</h3>
                  <ul className="space-y-3">
                    {expenses.map((t) => {
                      const c = getCategory(t.category);
                      const share = percent(t.total, spent);
                      return (
                        <li key={t.category}>
                          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                            <span className="min-w-0 truncate">
                              {c.label}{" "}
                              <span className="text-xs text-muted-foreground">
                                · {t.count} {t.count === 1 ? "entry" : "entries"}
                              </span>
                            </span>
                            <span className="num shrink-0">{money(t.total)}</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${share}%`, background: c.color }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            )}
            <dl className="mt-6 grid grid-cols-3 gap-4 border-t pt-5">
              {[
                { label: "Spent", value: money(spent), tone: "" },
                { label: "Income", value: money(income), tone: "text-success" },
                {
                  label: "Net",
                  value: `${income - spent < 0 ? "−" : ""}${money(Math.abs(income - spent))}`,
                  tone: income - spent < 0 ? "text-destructive" : "",
                },
              ].map((item) => (
                <div key={item.label} className="min-w-0">
                  <dt className="eyebrow">{item.label}</dt>
                  <dd className={cn("num mt-1 truncate text-base font-medium sm:text-lg", item.tone)}>
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel className="mt-4">
            <PanelTitle
              title="Monthly trends"
              hint="Income and spending per month"
              action={
                <ToggleGroup
                  type="single"
                  size="sm"
                  value={String(span)}
                  aria-label="Number of months"
                  onValueChange={(v) => {
                    if (v !== "6" && v !== "12") return;
                    void navigate({
                      to: ".",
                      search: (prev) => {
                        const { span: _s, ...rest } = prev;
                        return v === "12" ? { ...rest, span: 12 as const } : rest;
                      },
                    });
                  }}
                  className="rounded-lg bg-muted p-0.5"
                >
                  <ToggleGroupItem value="6" className="h-7 px-2.5 text-xs data-[state=on]:bg-card">
                    6 months
                  </ToggleGroupItem>
                  <ToggleGroupItem value="12" className="h-7 px-2.5 text-xs data-[state=on]:bg-card">
                    12 months
                  </ToggleGroupItem>
                </ToggleGroup>
              }
            />
            <div className="mb-3 flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ background: "var(--chart-5)" }} /> Income
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ background: "var(--chart-1)" }} /> Spent
              </span>
            </div>
            <TrendChart data={trend} height={300} />
            <dl className="mt-6 grid grid-cols-2 gap-4 border-t pt-5">
              <div>
                <dt className="eyebrow">Average monthly spend</dt>
                <dd className="num mt-1 text-lg font-medium">{money(Math.round(average))}</dd>
              </div>
              <div>
                <dt className="eyebrow">Highest month</dt>
                <dd className="num mt-1 text-lg font-medium">
                  {highest ? `${money(highest.expense)} · ${formatMonthLabel(highest.month, "MMM yyyy")}` : "—"}
                </dd>
              </div>
            </dl>
          </Panel>
        </>
      )}
    </>
  );
}