import {
  Banknote,
  BookOpen,
  Briefcase,
  Bus,
  Clapperboard,
  Gift,
  HeartPulse,
  Home,
  Laptop,
  type LucideIcon,
  Plane,
  Plug,
  Repeat,
  ShoppingBag,
  ShoppingBasket,
  Shapes,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";

export type TransactionType = "expense" | "income";

export interface Category {
  key: string;
  label: string;
  type: TransactionType;
  icon: LucideIcon;
  /** CSS custom property holding this category's chart colour. */
  color: string;
}

// Keys must match the CHECK constraints on public.transactions and public.budgets.
export const EXPENSE_CATEGORIES: Category[] = [
  { key: "food", label: "Food & dining", type: "expense", icon: UtensilsCrossed, color: "var(--chart-2)" },
  { key: "groceries", label: "Groceries", type: "expense", icon: ShoppingBasket, color: "var(--chart-5)" },
  { key: "transport", label: "Transport", type: "expense", icon: Bus, color: "var(--chart-4)" },
  { key: "housing", label: "Housing", type: "expense", icon: Home, color: "var(--chart-1)" },
  { key: "utilities", label: "Utilities", type: "expense", icon: Plug, color: "var(--chart-8)" },
  { key: "shopping", label: "Shopping", type: "expense", icon: ShoppingBag, color: "var(--chart-3)" },
  { key: "health", label: "Health", type: "expense", icon: HeartPulse, color: "var(--chart-9)" },
  { key: "entertainment", label: "Entertainment", type: "expense", icon: Clapperboard, color: "var(--chart-6)" },
  { key: "travel", label: "Travel", type: "expense", icon: Plane, color: "var(--chart-10)" },
  { key: "education", label: "Education", type: "expense", icon: BookOpen, color: "var(--chart-11)" },
  { key: "subscriptions", label: "Subscriptions", type: "expense", icon: Repeat, color: "var(--chart-7)" },
  { key: "other", label: "Other", type: "expense", icon: Shapes, color: "var(--chart-12)" },
];

export const INCOME_CATEGORIES: Category[] = [
  { key: "salary", label: "Salary", type: "income", icon: Briefcase, color: "var(--chart-1)" },
  { key: "freelance", label: "Freelance", type: "income", icon: Laptop, color: "var(--chart-5)" },
  { key: "investments", label: "Investments", type: "income", icon: TrendingUp, color: "var(--chart-8)" },
  { key: "gifts", label: "Gifts", type: "income", icon: Gift, color: "var(--chart-2)" },
  { key: "other_income", label: "Other income", type: "income", icon: Banknote, color: "var(--chart-12)" },
];

export const ALL_CATEGORIES: Category[] = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

const FALLBACK: Category = {
  key: "unknown",
  label: "Uncategorised",
  type: "expense",
  icon: Wallet,
  color: "var(--chart-12)",
};

export function getCategory(key: string): Category {
  return ALL_CATEGORIES.find((c) => c.key === key) ?? FALLBACK;
}

export function categoriesFor(type: TransactionType): Category[] {
  return type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export const PAYMENT_METHODS = [
  { key: "upi", label: "UPI" },
  { key: "card", label: "Card" },
  { key: "cash", label: "Cash" },
  { key: "net_banking", label: "Net banking" },
  { key: "wallet", label: "Wallet" },
  { key: "other", label: "Other" },
] as const;

export function paymentMethodLabel(key: string | null): string {
  if (!key) return "";
  return PAYMENT_METHODS.find((m) => m.key === key)?.label ?? "";
}

export const CURRENCIES = [
  { code: "INR", label: "Indian rupee", locale: "en-IN" },
  { code: "USD", label: "US dollar", locale: "en-US" },
  { code: "EUR", label: "Euro", locale: "en-IE" },
  { code: "GBP", label: "British pound", locale: "en-GB" },
  { code: "AED", label: "UAE dirham", locale: "en-AE" },
  { code: "SGD", label: "Singapore dollar", locale: "en-SG" },
  { code: "AUD", label: "Australian dollar", locale: "en-AU" },
  { code: "CAD", label: "Canadian dollar", locale: "en-CA" },
  { code: "JPY", label: "Japanese yen", locale: "en-US" },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];
export const DEFAULT_CURRENCY: CurrencyCode = "INR";

export function isCurrencyCode(value: string): value is CurrencyCode {
  return CURRENCIES.some((c) => c.code === value);
}