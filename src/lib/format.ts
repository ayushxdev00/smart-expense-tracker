import { endOfMonth, format, getDaysInMonth, parseISO, startOfMonth, subMonths } from "date-fns";

import { CURRENCIES, DEFAULT_CURRENCY, type CurrencyCode } from "./categories";

function localeFor(currency: CurrencyCode): string {
  return CURRENCIES.find((c) => c.code === currency)?.locale ?? "en-IN";
}

/** Whole amounts show no decimals; anything else shows exactly two. */
export function formatCurrency(
  amount: number,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  options: { compact?: boolean } = {},
): string {
  const value = Number.isFinite(amount) ? amount : 0;
  if (options.compact) {
    return new Intl.NumberFormat(localeFor(currency), {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  }
  const whole = Number.isInteger(Math.round(value * 100) / 100);
  return new Intl.NumberFormat(localeFor(currency), {
    style: "currency",
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(value);
}

/** Calendar dates travel as YYYY-MM-DD strings so time zones never shift them. */
export function toISODate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function todayISO(): string {
  return toISODate(new Date());
}

export interface DateRange {
  from: string;
  to: string;
}

/** `month` is YYYY-MM. */
export function monthRange(month: string): DateRange {
  const first = parseISO(`${month}-01`);
  return { from: toISODate(startOfMonth(first)), to: toISODate(endOfMonth(first)) };
}

export function currentMonth(): string {
  return format(new Date(), "yyyy-MM");
}

export function shiftMonth(month: string, delta: number): string {
  return format(subMonths(parseISO(`${month}-01`), -delta), "yyyy-MM");
}

export function isValidMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function isValidISODate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = parseISO(value);
  return !Number.isNaN(parsed.getTime()) && toISODate(parsed) === value;
}

export function formatMonthLabel(month: string, pattern = "MMMM yyyy"): string {
  return format(parseISO(`${month.slice(0, 7)}-01`), pattern);
}

export function formatDate(iso: string, pattern = "d MMM yyyy"): string {
  return format(parseISO(iso), pattern);
}

export function percent(part: number, whole: number): number {
  if (!(whole > 0)) return 0;
  return (part / whole) * 100;
}

export function daysInMonth(month: string): number {
  return getDaysInMonth(parseISO(`${month}-01`));
}

/** Signed money text: a real minus sign for negatives, never "-₹" or "₹-". */
export function formatSigned(
  amount: number,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  options: { plus?: boolean } = {},
): string {
  const text = formatCurrency(Math.abs(amount), currency);
  if (amount < 0) return `−${text}`;
  return options.plus && amount > 0 ? `+${text}` : text;
}