import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Target, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { BudgetBadge, BudgetMeter } from "@/components/budget-meter";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMoney } from "@/hooks/use-settings";
import { budgetStatus, effectiveMonthlyBudget } from "@/lib/budget";
import { EXPENSE_CATEGORIES, getCategory } from "@/lib/categories";
import { currentMonth, formatMonthLabel, monthRange, percent } from "@/lib/format";
import {
  budgetsQuery,
  categoryTotalsQuery,
  deleteBudget,
  errorMessage,
  saveBudget,
  settingsQuery,
  type Budget,
} from "@/lib/queries";
import { budgetSchema, type BudgetFormValues } from "@/lib/validation";

export const Route = createFileRoute("/_authenticated/budgets")({
  head: () => ({
    meta: [
      { title: "Budgets · Pocketwise" },
      { name: "description", content: "Monthly limits for each spending category, with early warnings." },
      { property: "og:title", content: "Budgets · Pocketwise" },
      { property: "og:description", content: "Monthly limits for each spending category, with early warnings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context: { queryClient } }) => {
    await Promise.all([
      queryClient.ensureQueryData(settingsQuery),
      queryClient.ensureQueryData(budgetsQuery),
      queryClient.ensureQueryData(categoryTotalsQuery(monthRange(currentMonth()))),
    ]);
  },
  pendingComponent: PagePending,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Budgets,
});

function Budgets() {
  const month = currentMonth();
  const { money, currency } = useMoney();
  const queryClient = useQueryClient();
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { data: budgets } = useSuspenseQuery(budgetsQuery);
  const { data: totals } = useSuspenseQuery(categoryTotalsQuery(monthRange(month)));

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const form = useForm<BudgetFormValues>({
    resolver: zodResolver(budgetSchema),
    defaultValues: { category: "", amount: "" },
  });

  const expenses = totals.filter((t) => t.type === "expense");
  const spentBy = new Map(expenses.map((t) => [t.category, t.total]));
  const totalSpent = expenses.reduce((sum, t) => sum + t.total, 0);
  const overall = effectiveMonthlyBudget(
    settings.monthlyBudget,
    budgets.map((b) => Number(b.amount)),
  );
  const budgeted = new Set(budgets.map((b) => b.category));
  const available = EXPENSE_CATEGORIES.filter((c) => !budgeted.has(c.key));
  const unbudgetedSpend = EXPENSE_CATEGORIES.filter(
    (c) => !budgeted.has(c.key) && (spentBy.get(c.key) ?? 0) > 0,
  );

  const rows = budgets
    .map((b) => {
      const limit = Number(b.amount);
      const used = spentBy.get(b.category) ?? 0;
      return { budget: b, limit, used, status: budgetStatus(used, limit) };
    })
    .sort((a, b) => b.used / b.limit - a.used / a.limit);
  const needAttention = rows.filter((r) => r.status !== "ok").length;

  function openNew(category = "") {
    setEditing(null);
    form.reset({ category, amount: "" });
    setOpen(true);
  }
  function openEdit(budget: Budget) {
    setEditing(budget);
    form.reset({ category: budget.category, amount: String(Number(budget.amount)) });
    setOpen(true);
  }

  const save = useMutation({
    mutationFn: (values: BudgetFormValues) => saveBudget(values.category, Number(values.amount)),
    onSuccess: async () => {
      toast.success(editing ? "Budget updated" : "Budget added");
      setOpen(false);
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(errorMessage(error, "We couldn't save that budget.")),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteBudget(id),
    onSuccess: async () => {
      toast.success("Budget removed");
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(errorMessage(error, "We couldn't remove that budget.")),
  });

  return (
    <>
      <PageHeader
        eyebrow={formatMonthLabel(month)}
        title="Budgets"
        description="Set a monthly limit per category. You'll see a warning at 80% and an alert once you go over."
        actions={
          <Button onClick={() => openNew()} disabled={available.length === 0}>
            <Plus /> Add budget
          </Button>
        }
      />

      <Panel className="mb-4">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div>
            <h2 className="eyebrow">Overall this month</h2>
            {overall !== null ? (
              <>
                <p className="mt-2 font-display text-4xl leading-none sm:text-5xl">
                  {money(totalSpent)}{" "}
                  <span className="text-2xl text-muted-foreground sm:text-3xl">of {money(overall)}</span>
                </p>
                <BudgetMeter
                  spent={totalSpent}
                  limit={overall}
                  label="Overall monthly budget used"
                  className="mt-5 h-2.5"
                />
                <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <BudgetBadge status={budgetStatus(totalSpent, overall)} />
                  <span>
                    {Math.round(percent(totalSpent, overall))}% used ·{" "}
                    {settings.monthlyBudget !== null
                      ? "based on the overall budget in your settings"
                      : "the sum of your category budgets"}
                  </span>
                </p>
              </>
            ) : (
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                No monthly budget yet. Add category budgets below, or set one overall figure in settings.
              </p>
            )}
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/settings">{settings.monthlyBudget !== null ? "Change overall budget" : "Set overall budget"}</Link>
          </Button>
        </div>
      </Panel>

      <Panel>
        <PanelTitle
          title="Category budgets"
          hint={
            rows.length === 0
              ? "None set yet"
              : needAttention > 0
                ? `${needAttention} ${needAttention === 1 ? "category needs" : "categories need"} attention`
                : "Everything is on track"
          }
        />
        {rows.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No category budgets yet"
            description="Pick a category such as groceries or transport and give it a monthly limit."
          >
            <Button onClick={() => openNew()}>
              <Plus /> Add budget
            </Button>
          </EmptyState>
        ) : (
          <ul className="divide-y">
            {rows.map(({ budget, limit, used, status }) => {
              const category = getCategory(budget.category);
              const Icon = category.icon;
              const left = limit - used;
              return (
                <li key={budget.id} className="py-4" data-status={status}>
                  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-muted" aria-hidden="true">
                      <Icon className="size-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        <span className="truncate">{category.label}</span>
                        <BudgetBadge status={status} />
                      </p>
                      <p className="num mt-0.5 text-xs text-muted-foreground">
                        {money(used)} of {money(limit)} ·{" "}
                        {left >= 0 ? `${money(left)} left` : `${money(Math.abs(left))} over`}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Edit ${category.label} budget`}
                        onClick={() => openEdit(budget)}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${category.label} budget`}
                        disabled={remove.isPending}
                        onClick={() => remove.mutate(budget.id)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                  <BudgetMeter
                    spent={used}
                    limit={limit}
                    label={`${category.label} budget used`}
                    className="mt-3"
                  />
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {unbudgetedSpend.length > 0 ? (
        <Panel className="mt-4">
          <PanelTitle title="Spending without a budget" hint="Categories you've spent in this month that have no limit" />
          <ul className="divide-y">
            {unbudgetedSpend.map((c) => (
              <li key={c.key} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0 truncate">{c.label}</span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="num text-muted-foreground">{money(spentBy.get(c.key) ?? 0)}</span>
                  <Button variant="outline" size="sm" onClick={() => openNew(c.key)}>
                    Set budget
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      <Dialog open={open} onOpenChange={(next) => !save.isPending && setOpen(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl font-normal">
              {editing ? "Edit budget" : "New budget"}
            </DialogTitle>
            <DialogDescription>The limit applies to every calendar month.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="space-y-4">
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange} disabled={editing !== null}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Choose a category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(editing ? EXPENSE_CATEGORIES : available).map((c) => (
                          <SelectItem key={c.key} value={c.key}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Monthly limit ({currency})</FormLabel>
                    <FormControl>
                      <Input {...field} inputMode="decimal" autoComplete="off" placeholder="0" className="num" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter className="gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={save.isPending}>
                  Cancel
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {save.isPending ? "Saving…" : "Save budget"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}