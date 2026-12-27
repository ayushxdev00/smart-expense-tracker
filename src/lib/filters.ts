import { endOfMonth, parseISO, startOfMonth, startOfYear, subDays, subMonths } from "date-fns";

import { ALL_CATEGORIES, getCategory, type TransactionType } from "./categories";
import { isValidISODate, toISODate, type DateRange } from "./format";

/** The transactions page keeps its filters in the address bar; this is their shape. */
export interface TxSearch {
  q?: string;
  type?: TransactionType;
  category?: string;
  from?: string;
  to?: string;
  page?: number;
}

export const MAX_QUERY_LENGTH = 80;

/** Reads filters from raw address-bar values, dropping anything that isn't valid. */
export function parseTxSearch(raw: Record<string, unknown>): TxSearch {
  const out: TxSearch = {};
  const q = raw["q"];
  if (typeof q === "string" && q.trim()) out.q = q.trim().slice(0, MAX_QUERY_LENGTH);
  else if (typeof q === "number" && Number.isFinite(q)) out.q = String(q);
  const type = raw["type"];
  if (type === "expense" || type === "income") out.type = type;
  const category = raw["category"];
  if (typeof category === "string" && ALL_CATEGORIES.some((c) => c.key === category)) {
    // A category only makes sense with its own type.
    if (!out.type || getCategory(category).type === out.type) out.category = category;
  }
  const from = raw["from"];
  if (isValidISODate(from)) out.from = from;
  const to = raw["to"];
  if (isValidISODate(to)) out.to = to;
  const page = Number(raw["page"]);
  if (Number.isInteger(page) && page > 1 && page <= 100_000) out.page = page;
  return out;
}

/** Applies a filter change: empty values clear a filter and any change returns to page 1. */
export function applyTxFilter(prev: TxSearch, patch: { [K in keyof TxSearch]?: TxSearch[K] | "" | undefined }): TxSearch {
  const merged: Record<string, unknown> = { ...prev, ...patch };
  delete merged["page"];
  for (const key of Object.keys(merged)) {
    if (merged[key] === undefined || merged[key] === "") delete merged[key];
  }
  return parseTxSearch(merged);
}

export function isInvalidRange(search: Pick<TxSearch, "from" | "to">): boolean {
  return Boolean(search.from && search.to && search.from > search.to);
}

export function activeFilterCount(search: TxSearch): number {
  return [search.q, search.type, search.category, search.from || search.to].filter(Boolean).length;
}

export const DATE_PRESETS = [
  { key: "this-month", label: "This month" },
  { key: "last-month", label: "Last month" },
  { key: "last-30", label: "Last 30 days" },
  { key: "this-year", label: "This year" },
] as const;
export type DatePresetKey = (typeof DATE_PRESETS)[number]["key"];

/** `today` is YYYY-MM-DD. Ranges are inclusive on both ends. */
export function datePresetRange(key: DatePresetKey, today: string): DateRange {
  const now = parseISO(today);
  switch (key) {
    case "this-month":
      return { from: toISODate(startOfMonth(now)), to: toISODate(endOfMonth(now)) };
    case "last-month": {
      const last = subMonths(now, 1);
      return { from: toISODate(startOfMonth(last)), to: toISODate(endOfMonth(last)) };
    }
    case "last-30":
      return { from: toISODate(subDays(now, 29)), to: today };
    case "this-year":
      return { from: toISODate(startOfYear(now)), to: today };
  }
}

export function matchingPreset(search: Pick<TxSearch, "from" | "to">, today: string): DatePresetKey | null {
  for (const preset of DATE_PRESETS) {
    const range = datePresetRange(preset.key, today);
    if (range.from === search.from && range.to === search.to) return preset.key;
  }
  return null;
}