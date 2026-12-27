export type BudgetStatus = "ok" | "warning" | "over";

/** A budget warns once 80% of it is used and is over once spending passes the limit. */
export const BUDGET_WARNING_RATIO = 0.8;

export function budgetStatus(spent: number, limit: number): BudgetStatus {
  if (!(limit > 0)) return "ok";
  if (spent > limit) return "over";
  if (spent / limit >= BUDGET_WARNING_RATIO) return "warning";
  return "ok";
}

/** The overall monthly budget is the one set in settings, else the sum of category budgets. */
export function effectiveMonthlyBudget(
  overall: number | null,
  categoryBudgets: readonly number[],
): number | null {
  if (overall !== null && overall > 0) return overall;
  const sum = categoryBudgets.reduce((a, b) => a + b, 0);
  return sum > 0 ? sum : null;
}