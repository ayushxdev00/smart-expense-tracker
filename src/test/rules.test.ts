import { describe, expect, it } from "vitest";

import { budgetStatus, effectiveMonthlyBudget } from "@/lib/budget";
import { csvCell } from "@/lib/csv";
import { formatCurrency } from "@/lib/format";
import { transactionSchema } from "@/lib/validation";

describe("budget warnings", () => {
  it("warns at 80% and is over only past the limit", () => {
    expect(budgetStatus(799, 1000)).toBe("ok");
    expect(budgetStatus(800, 1000)).toBe("warning");
    expect(budgetStatus(1000, 1000)).toBe("warning");
    expect(budgetStatus(1001, 1000)).toBe("over");
  });
  it("falls back to the sum of category budgets", () => {
    expect(effectiveMonthlyBudget(null, [5000, 7000])).toBe(12000);
    expect(effectiveMonthlyBudget(60000, [5000])).toBe(60000);
    expect(effectiveMonthlyBudget(null, [])).toBeNull();
  });
});

describe("currency", () => {
  it("formats rupees by default with Indian grouping", () => {
    expect(formatCurrency(125000)).toBe("₹1,25,000");
    expect(formatCurrency(1499.5)).toBe("₹1,499.50");
    expect(formatCurrency(1200, "USD")).toBe("$1,200");
  });
});

describe("csv export", () => {
  it("quotes commas and defuses formulas", () => {
    expect(csvCell('Rent, "flat"')).toBe('"Rent, ""flat"""');
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
  });
});

describe("transaction validation", () => {
  const base = { type: "expense", amount: "250", occurredOn: "2026-12-01", description: "Uber", category: "transport", paymentMethod: "upi", notes: "" };
  it("accepts a valid expense", () => {
    expect(transactionSchema.safeParse(base).success).toBe(true);
  });
  it("rejects zero, bad amounts and a category of the wrong type", () => {
    expect(transactionSchema.safeParse({ ...base, amount: "0" }).success).toBe(false);
    expect(transactionSchema.safeParse({ ...base, amount: "12.345" }).success).toBe(false);
    expect(transactionSchema.safeParse({ ...base, category: "salary" }).success).toBe(false);
    expect(transactionSchema.safeParse({ ...base, description: "  " }).success).toBe(false);
  });
});