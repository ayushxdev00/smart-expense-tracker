import { getCategory, paymentMethodLabel } from "./categories";

/**
 * Quotes a cell when needed and neutralises spreadsheet formulas.
 * A cell whose first visible character is = + - @ (or that starts with a tab or
 * carriage return) is prefixed with an apostrophe so Excel and Sheets show it as text.
 */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  let text = value;
  if (/^[\t\r]/.test(text) || /^\s*[=+\-@]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text) || /^\s|\s$/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(
  headers: readonly string[],
  rows: readonly (readonly (string | number | null | undefined)[])[],
): string {
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) lines.push(row.map(csvCell).join(","));
  // The byte-order mark makes Excel read the file as UTF-8.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export interface CsvTransaction {
  occurred_on: string;
  type: string;
  description: string;
  category: string;
  payment_method: string | null;
  amount: number | string;
  notes: string | null;
}

export const TRANSACTION_CSV_HEADERS = [
  "Date",
  "Type",
  "Description",
  "Category",
  "Payment method",
  "Amount",
  "Notes",
] as const;

export function transactionsToCsv(rows: readonly CsvTransaction[]): string {
  return toCsv(
    TRANSACTION_CSV_HEADERS,
    rows.map((tx) => [
      tx.occurred_on,
      tx.type === "income" ? "Income" : "Expense",
      tx.description,
      getCategory(tx.category).label,
      paymentMethodLabel(tx.payment_method),
      Number(tx.amount).toFixed(2),
      tx.notes ?? "",
    ]),
  );
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}