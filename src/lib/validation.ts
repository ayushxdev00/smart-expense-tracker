import { z } from "zod";

import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, isCurrencyCode } from "./categories";
import { isValidISODate, toISODate } from "./format";

export const MAX_AMOUNT = 999_999_999.99;

const amountField = z
  .string()
  .trim()
  .min(1, "Enter an amount")
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), "Use digits only, with up to 2 decimals")
  .refine((v) => Number(v) > 0, "Amount must be more than zero")
  .refine((v) => Number(v) <= MAX_AMOUNT, "That amount is too large");

export const transactionSchema = z
  .object({
    type: z.enum(["expense", "income"]),
    amount: amountField,
    occurredOn: z
      .string()
      .refine(isValidISODate, "Pick a valid date")
      .refine((v) => v >= "2000-01-01", "Date is too far in the past")
      .refine((v) => {
        const limit = new Date();
        limit.setFullYear(limit.getFullYear() + 1);
        return v <= toISODate(limit);
      }, "Date is too far in the future"),
    description: z
      .string()
      .trim()
      .min(1, "Add a merchant or description")
      .max(120, "Keep it under 120 characters"),
    category: z.string().min(1, "Choose a category"),
    paymentMethod: z
      .string()
      .refine((v) => v === "" || PAYMENT_METHODS.some((m) => m.key === v), "Choose a payment method"),
    notes: z.string().trim().max(500, "Keep notes under 500 characters"),
  })
  .superRefine((value, ctx) => {
    const allowed = value.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (value.category && !allowed.some((c) => c.key === value.category)) {
      ctx.addIssue({ code: "custom", path: ["category"], message: "Choose a category" });
    }
  });

export type TransactionFormValues = z.infer<typeof transactionSchema>;

export const budgetSchema = z.object({
  category: z.string().refine((v) => EXPENSE_CATEGORIES.some((c) => c.key === v), "Choose a category"),
  amount: amountField,
});
export type BudgetFormValues = z.infer<typeof budgetSchema>;

/** An optional amount: empty means "not set". */
const optionalAmountField = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d+(\.\d{1,2})?$/.test(v), "Use digits only, with up to 2 decimals")
  .refine((v) => v === "" || Number(v) > 0, "Budget must be more than zero")
  .refine((v) => v === "" || Number(v) <= MAX_AMOUNT, "That amount is too large");

export const overallBudgetSchema = z.object({ monthlyBudget: optionalAmountField });
export type OverallBudgetFormValues = z.infer<typeof overallBudgetSchema>;

export const settingsSchema = z.object({
  // A plain predicate (not a type guard) keeps the form's input and output types identical.
  currency: z.string().refine((v): boolean => isCurrencyCode(v), "Choose a currency"),
  monthlyBudget: optionalAmountField,
});
export type SettingsFormValues = z.infer<typeof settingsSchema>;

export const credentialsSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
});

export const emailSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255),
});

export const newPasswordSchema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match" });