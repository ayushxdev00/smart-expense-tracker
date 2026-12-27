import { budgetStatus, type BudgetStatus } from "./budget";
import { getCategory } from "./categories";
import { daysInMonth, shiftMonth } from "./format";

/** Money is summed in floating point, so every total is rounded back to paise/cents. */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface TotalRow {
  type: "expense" | "income";
  category: string;
  total: number;
}

export interface Summary {
  spent: number;
  income: number;
  /** Income minus spending; negative when more went out than came in. */
  net: number;
  /** Share of income kept, 0–100; null when there is no income to compare against. */
  savingsRate: number | null;
}

export function summarize(totals: readonly TotalRow[]): Summary {
  let spent = 0;
  let income = 0;
  for (const row of totals) {
    if (row.type === "income") income += row.total;
    else spent += row.total;
  }
  spent = roundMoney(spent);
  income = roundMoney(income);
  const net = roundMoney(income - spent);
  return { spent, income, net, savingsRate: income > 0 ? (net / income) * 100 : null };
}

/** Percentage change against the previous period; null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (!(previous > 0)) return null;
  return ((current - previous) / previous) * 100;
}

export interface Pace {
  daysInMonth: number;
  /** Days of the month that have started, today included. 0 for a future month. */
  daysElapsed: number;
  /** Days still to come, today included. 0 for a past month. */
  daysLeft: number;
  dailyAverage: number;
}

/** `month` is YYYY-MM and `today` is YYYY-MM-DD. */
export function monthPace(spent: number, month: string, today: string): Pace {
  const total = daysInMonth(month);
  const todayMonth = today.slice(0, 7);
  let elapsed: number;
  if (month < todayMonth) elapsed = total;
  else if (month > todayMonth) elapsed = 0;
  else elapsed = Math.min(total, Math.max(1, Number(today.slice(8, 10))));
  const daysLeft = month === todayMonth ? total - elapsed + 1 : 0;
  return {
    daysInMonth: total,
    daysElapsed: elapsed,
    daysLeft,
    dailyAverage: elapsed > 0 ? roundMoney(spent / elapsed) : 0,
  };
}

/** What can still be spent each remaining day without passing the budget. Never negative. */
export function safeToSpendPerDay(remaining: number, daysLeft: number): number {
  if (!(remaining > 0) || !(daysLeft > 0)) return 0;
  return roundMoney(remaining / daysLeft);
}

export interface BudgetRow<T> {
  budget: T;
  limit: number;
  used: number;
  left: number;
  ratio: number;
  status: BudgetStatus;
}

/** Pairs each budget with this month's spending, most-used first. */
export function budgetRows<T extends { category: string; amount: number | string }>(
  budgets: readonly T[],
  totals: readonly TotalRow[],
): BudgetRow<T>[] {
  const spentBy = new Map<string, number>();
  for (const row of totals) {
    if (row.type === "expense") spentBy.set(row.category, (spentBy.get(row.category) ?? 0) + row.total);
  }
  return budgets
    .map((budget) => {
      const limit = Number(budget.amount);
      const used = roundMoney(spentBy.get(budget.category) ?? 0);
      return {
        budget,
        limit,
        used,
        left: roundMoney(limit - used),
        ratio: limit > 0 ? used / limit : 0,
        status: budgetStatus(used, limit),
      };
    })
    .sort((a, b) => b.ratio - a.ratio || a.budget.category.localeCompare(b.budget.category));
}

export interface Slice {
  key: string;
  label: string;
  value: number;
  color: string;
}

/** Keeps the largest categories and folds the rest into one slice. */
export function toSlices(totals: readonly { category: string; total: number }[], keep = 5): Slice[] {
  const sorted = totals.filter((t) => t.total > 0).sort((a, b) => b.total - a.total);
  const head = sorted.slice(0, keep).map((t) => {
    const c = getCategory(t.category);
    return { key: c.key, label: c.label, value: t.total, color: c.color };
  });
  const rest = roundMoney(sorted.slice(keep).reduce((sum, t) => sum + t.total, 0));
  if (rest > 0) head.push({ key: "rest", label: "Everything else", value: rest, color: "var(--chart-12)" });
  return head;
}

export interface MonthPoint {
  month: string;
  income: number;
  expense: number;
}

/** Fills months with no activity so the axis never skips. `endMonth` is YYYY-MM. */
export function fillMonths(data: readonly MonthPoint[], endMonth: string, months: number): MonthPoint[] {
  const byMonth = new Map(data.map((d) => [d.month, d]));
  const out: MonthPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const month = shiftMonth(endMonth, -i);
    out.push(byMonth.get(month) ?? { month, income: 0, expense: 0 });
  }
  return out;
}

/** Average and peak across months that had any spending. */
export function trendStats(trend: readonly MonthPoint[]): { average: number; highest: MonthPoint | null } {
  const active = trend.filter((m) => m.expense > 0);
  if (active.length === 0) return { average: 0, highest: null };
  const sum = active.reduce((s, m) => s + m.expense, 0);
  const highest = active.reduce((best, m) => (m.expense > best.expense ? m : best));
  return { average: roundMoney(sum / active.length), highest };
}

export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}