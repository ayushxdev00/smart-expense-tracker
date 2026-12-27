import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

import { DEFAULT_CURRENCY, isCurrencyCode, type CurrencyCode, type TransactionType } from "./categories";
import type { DateRange } from "./format";

export type Transaction = Tables<"transactions">;
export type Budget = Tables<"budgets">;

export interface Settings {
  currency: CurrencyCode;
  monthlyBudget: number | null;
}

export interface TransactionFilters {
  q?: string;
  type?: TransactionType;
  category?: string;
  from?: string;
  to?: string;
}

export const PAGE_SIZE = 25;
const EXPORT_BATCH = 500;
const TX_COLUMNS =
  "id, user_id, type, amount, occurred_on, description, category, payment_method, notes, is_demo, search_text, created_at, updated_at";

/** Turns any thrown value into a message that is safe to show. */
export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = String((error as { message: unknown }).message);
    if (/no longer exists/i.test(message)) return message;
    if (/failed to fetch|networkerror|load failed/i.test(message)) {
      return "You seem to be offline. Check your connection and try again.";
    }
    if (/row-level security|permission denied|jwt/i.test(message)) {
      return "Your session has expired. Please sign in again.";
    }
  }
  return fallback;
}

async function requireUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Your session has expired. jwt");
  return id;
}

// ------------------------------------------------------------------ reads

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: async (): Promise<Settings> => {
    const { data, error } = await supabase
      .from("user_settings")
      .select("currency, monthly_budget")
      .maybeSingle();
    if (error) throw error;
    const currency = data && isCurrencyCode(data.currency) ? data.currency : DEFAULT_CURRENCY;
    return { currency, monthlyBudget: data?.monthly_budget ?? null };
  },
  staleTime: 5 * 60_000,
});

export const budgetsQuery = queryOptions({
  queryKey: ["budgets"],
  queryFn: async (): Promise<Budget[]> => {
    const { data, error } = await supabase.from("budgets").select("*").order("category");
    if (error) throw error;
    return data;
  },
});

export interface CategoryTotal {
  type: TransactionType;
  category: string;
  total: number;
  count: number;
}

export const categoryTotalsQuery = (range: DateRange) =>
  queryOptions({
    queryKey: ["category-totals", range.from, range.to],
    queryFn: async (): Promise<CategoryTotal[]> => {
      const { data, error } = await supabase.rpc("category_totals", {
        p_from: range.from,
        p_to: range.to,
      });
      if (error) throw error;
      return data.map((row) => ({
        type: row.type === "income" ? "income" : "expense",
        category: row.category,
        total: Number(row.total),
        count: Number(row.tx_count),
      }));
    },
  });

export interface MonthTotal {
  month: string;
  income: number;
  expense: number;
}

export const monthlyTotalsQuery = (range: DateRange) =>
  queryOptions({
    queryKey: ["monthly-totals", range.from, range.to],
    queryFn: async (): Promise<MonthTotal[]> => {
      const { data, error } = await supabase.rpc("monthly_totals", {
        p_from: range.from,
        p_to: range.to,
      });
      if (error) throw error;
      return data.map((row) => ({
        month: row.month.slice(0, 7),
        income: Number(row.income),
        expense: Number(row.expense),
      }));
    },
  });

export const recentTransactionsQuery = queryOptions({
  queryKey: ["transactions", "recent"],
  queryFn: async (): Promise<Transaction[]> => {
    const { data, error } = await supabase
      .from("transactions")
      .select(TX_COLUMNS)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .limit(6);
    if (error) throw error;
    return data;
  },
});

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function filteredTransactions(filters: TransactionFilters) {
  let query = supabase.from("transactions").select(TX_COLUMNS, { count: "exact" });
  if (filters.type) query = query.eq("type", filters.type);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.from) query = query.gte("occurred_on", filters.from);
  if (filters.to) query = query.lte("occurred_on", filters.to);
  const q = filters.q?.trim().toLowerCase().slice(0, 80);
  if (q) query = query.like("search_text", `%${escapeLike(q)}%`);
  return query
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id");
}

export const transactionsQuery = (filters: TransactionFilters, page: number) =>
  queryOptions({
    queryKey: ["transactions", "list", filters, page],
    queryFn: async (): Promise<{ rows: Transaction[]; total: number }> => {
      const start = (page - 1) * PAGE_SIZE;
      const { data, error, count } = await filteredTransactions(filters).range(
        start,
        start + PAGE_SIZE - 1,
      );
      if (error) {
        // Asking for a page past the end is not a failure.
        if (error.code === "PGRST103") return { rows: [], total: 0 };
        throw error;
      }
      return { rows: data, total: count ?? data.length };
    },
    placeholderData: keepPreviousData,
  });

/** Reads every matching transaction, batch by batch, for the CSV export. */
export async function fetchAllTransactions(filters: TransactionFilters): Promise<Transaction[]> {
  const rows: Transaction[] = [];
  for (;;) {
    const { data, error } = await filteredTransactions(filters).range(
      rows.length,
      rows.length + EXPORT_BATCH - 1,
    );
    if (error) {
      if (error.code === "PGRST103") break;
      throw error;
    }
    rows.push(...data);
    if (data.length === 0) break;
  }
  return rows;
}

// ----------------------------------------------------------------- writes

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  occurredOn: string;
  description: string;
  category: string;
  paymentMethod: string | null;
  notes: string | null;
}

export async function saveTransaction(input: TransactionInput, id?: string): Promise<void> {
  const row = {
    type: input.type,
    amount: input.amount,
    occurred_on: input.occurredOn,
    description: input.description,
    category: input.category,
    payment_method: input.paymentMethod,
    notes: input.notes,
  };
  if (id) {
    const { data, error } = await supabase
      .from("transactions")
      .update({ ...row, is_demo: false })
      .eq("id", id)
      .select("id");
    if (error) throw error;
    if (data.length === 0) throw new Error("This transaction no longer exists.");
    return;
  }
  const { error } = await supabase.from("transactions").insert(row);
  if (error) throw error;
}

export async function deleteTransaction(id: string): Promise<void> {
  const { data, error } = await supabase.from("transactions").delete().eq("id", id).select("id");
  if (error) throw error;
  if (data.length === 0) throw new Error("This transaction no longer exists.");
}

export async function saveBudget(category: string, amount: number): Promise<void> {
  const user_id = await requireUserId();
  const { error } = await supabase
    .from("budgets")
    .upsert({ user_id, category, amount, is_demo: false }, { onConflict: "user_id,category" });
  if (error) throw error;
}

export async function deleteBudget(id: string): Promise<void> {
  const { error } = await supabase.from("budgets").delete().eq("id", id);
  if (error) throw error;
}

export async function saveSettings(settings: Settings): Promise<void> {
  const user_id = await requireUserId();
  const { error } = await supabase
    .from("user_settings")
    .upsert(
      { user_id, currency: settings.currency, monthly_budget: settings.monthlyBudget },
      { onConflict: "user_id" },
    );
  if (error) throw error;
}

/** Sets or clears only the overall monthly budget, leaving the currency as it is. */
export async function saveMonthlyBudget(monthlyBudget: number | null): Promise<void> {
  const user_id = await requireUserId();
  const { error } = await supabase
    .from("user_settings")
    .upsert({ user_id, monthly_budget: monthlyBudget }, { onConflict: "user_id" });
  if (error) throw error;
}

export async function loadDemoData(): Promise<number> {
  const { data, error } = await supabase.rpc("seed_demo_data");
  if (error) throw error;
  return data;
}

export async function removeDemoData(): Promise<void> {
  const tx = await supabase.from("transactions").delete().eq("is_demo", true);
  if (tx.error) throw tx.error;
  const budgets = await supabase.from("budgets").delete().eq("is_demo", true);
  if (budgets.error) throw budgets.error;
}

export const demoCountQuery = queryOptions({
  queryKey: ["transactions", "demo-count"],
  queryFn: async (): Promise<number> => {
    const { count, error } = await supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("is_demo", true);
    if (error) throw error;
    return count ?? 0;
  },
});