import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Download, Plus, ReceiptText, Search, SearchX, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  EmptyState,
  PageHeader,
  PagePending,
  Panel,
  RouteError,
  RouteNotFound,
} from "@/components/page-states";
import { useTransactionActions } from "@/components/transaction-dialog";
import { TransactionRow } from "@/components/transaction-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ALL_CATEGORIES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  getCategory,
  paymentMethodLabel,
  type TransactionType,
} from "@/lib/categories";
import { downloadBlob, toCsv } from "@/lib/csv";
import { isValidISODate, todayISO } from "@/lib/format";
import {
  PAGE_SIZE,
  errorMessage,
  fetchAllTransactions,
  settingsQuery,
  transactionsQuery,
  type TransactionFilters,
} from "@/lib/queries";

interface TxSearch {
  q?: string;
  type?: TransactionType;
  category?: string;
  from?: string;
  to?: string;
  page?: number;
}

const ALL = "all";

export const Route = createFileRoute("/_authenticated/transactions")({
  validateSearch: (s: Record<string, unknown>): TxSearch => {
    const out: TxSearch = {};
    const q = s["q"];
    if (typeof q === "string" && q.trim()) out.q = q.slice(0, 80);
    else if (typeof q === "number") out.q = String(q);
    const type = s["type"];
    if (type === "expense" || type === "income") out.type = type;
    const category = s["category"];
    if (typeof category === "string" && ALL_CATEGORIES.some((c) => c.key === category)) {
      out.category = category;
    }
    const from = s["from"];
    if (isValidISODate(from)) out.from = from;
    const to = s["to"];
    if (isValidISODate(to)) out.to = to;
    const page = Number(s["page"]);
    if (Number.isInteger(page) && page > 1) out.page = page;
    return out;
  },
  head: () => ({
    meta: [
      { title: "Transactions · Pocketwise" },
      { name: "description", content: "Search, filter and export every expense and income entry." },
      { property: "og:title", content: "Transactions · Pocketwise" },
      { property: "og:description", content: "Search, filter and export every expense and income entry." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(settingsQuery),
  pendingComponent: PagePending,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Transactions,
});

function Transactions() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { add, edit, remove } = useTransactionActions();
  const [exporting, setExporting] = useState(false);

  const page = search.page ?? 1;
  const filters: TransactionFilters = {
    ...(search.q ? { q: search.q } : {}),
    ...(search.type ? { type: search.type } : {}),
    ...(search.category ? { category: search.category } : {}),
    ...(search.from ? { from: search.from } : {}),
    ...(search.to ? { to: search.to } : {}),
  };
  const hasFilters = Object.keys(filters).length > 0;
  const invalidRange = Boolean(search.from && search.to && search.from > search.to);

  const { data, isPending, isError, error, isPlaceholderData, refetch } = useQuery({
    ...transactionsQuery(filters, page),
    enabled: !invalidRange,
  });

  // The search box updates the address after a short pause so typing stays smooth.
  const [text, setText] = useState(search.q ?? "");
  useEffect(() => setText(search.q ?? ""), [search.q]);
  useEffect(() => {
    const next = text.trim();
    if (next === (search.q ?? "")) return;
    const timer = setTimeout(() => {
      void navigate({
        to: ".",
        replace: true,
        search: (prev) => {
          const { q: _q, page: _page, ...rest } = prev;
          return next ? { ...rest, q: next } : rest;
        },
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [text, search.q, navigate]);

  function setFilter(patch: Partial<TxSearch>) {
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next: TxSearch = { ...prev, ...patch };
        delete next.page;
        (Object.keys(next) as (keyof TxSearch)[]).forEach((key) => {
          if (next[key] === undefined || next[key] === "") delete next[key];
        });
        // A category only makes sense with its own type.
        if (next.type && next.category && getCategory(next.category).type !== next.type) {
          delete next.category;
        }
        return next;
      },
    });
  }

  function goToPage(next: number) {
    void navigate({
      to: ".",
      search: (prev) => {
        const { page: _page, ...rest } = prev;
        return next > 1 ? { ...rest, page: next } : rest;
      },
    });
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const rows = await fetchAllTransactions(filters);
      if (rows.length === 0) {
        toast.info("There's nothing to export for these filters.");
        return;
      }
      const csv = toCsv(
        ["Date", "Type", "Description", "Category", "Payment method", "Amount", "Notes"],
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
      downloadBlob(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
        `pocketwise-transactions-${todayISO()}.csv`,
      );
      toast.success(`Exported ${rows.length} ${rows.length === 1 ? "transaction" : "transactions"}`);
    } catch (err) {
      toast.error(errorMessage(err, "The export failed. Nothing was downloaded."));
    } finally {
      setExporting(false);
    }
  }

  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rows = data?.rows ?? [];
  const categoryGroups =
    search.type === "income"
      ? [{ label: "Income", items: INCOME_CATEGORIES }]
      : search.type === "expense"
        ? [{ label: "Expenses", items: EXPENSE_CATEGORIES }]
        : [
            { label: "Expenses", items: EXPENSE_CATEGORIES },
            { label: "Income", items: INCOME_CATEGORIES },
          ];

  return (
    <>
      <PageHeader
        eyebrow="History"
        title="Transactions"
        description="Every expense and income entry, newest first."
        actions={
          <>
            <Button variant="outline" onClick={() => void exportCsv()} disabled={exporting}>
              <Download /> {exporting ? "Exporting…" : "Export CSV"}
            </Button>
            <Button onClick={() => add()} className="hidden lg:inline-flex">
              <Plus /> Add transaction
            </Button>
          </>
        }
      />

      <Panel className="mb-4">
        <form
          role="search"
          onSubmit={(e) => e.preventDefault()}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]"
        >
          <div className="sm:col-span-2 lg:col-span-1">
            <Label htmlFor="tx-search" className="mb-1.5 block text-xs text-muted-foreground">
              Search
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="tx-search"
                type="search"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Merchant, description or note"
                maxLength={80}
                className="pl-9"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="tx-type" className="mb-1.5 block text-xs text-muted-foreground">
              Type
            </Label>
            <Select
              value={search.type ?? ALL}
              onValueChange={(v) =>
                setFilter({ type: v === "expense" || v === "income" ? v : undefined } as Partial<TxSearch>)
              }
            >
              <SelectTrigger id="tx-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All types</SelectItem>
                <SelectItem value="expense">Expenses</SelectItem>
                <SelectItem value="income">Income</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="tx-category" className="mb-1.5 block text-xs text-muted-foreground">
              Category
            </Label>
            <Select
              value={search.category ?? ALL}
              onValueChange={(v) => setFilter({ category: v === ALL ? undefined : v } as Partial<TxSearch>)}
            >
              <SelectTrigger id="tx-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All categories</SelectItem>
                {categoryGroups.map((group) => (
                  <SelectGroup key={group.label}>
                    <SelectLabel>{group.label}</SelectLabel>
                    {group.items.map((c) => (
                      <SelectItem key={c.key} value={c.key}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="tx-from" className="mb-1.5 block text-xs text-muted-foreground">
              From
            </Label>
            <Input
              id="tx-from"
              type="date"
              value={search.from ?? ""}
              max={search.to}
              onChange={(e) => setFilter({ from: e.target.value } as Partial<TxSearch>)}
            />
          </div>
          <div>
            <Label htmlFor="tx-to" className="mb-1.5 block text-xs text-muted-foreground">
              To
            </Label>
            <Input
              id="tx-to"
              type="date"
              value={search.to ?? ""}
              min={search.from}
              aria-invalid={invalidRange}
              aria-describedby={invalidRange ? "tx-range-error" : undefined}
              onChange={(e) => setFilter({ to: e.target.value } as Partial<TxSearch>)}
            />
          </div>
        </form>
        {invalidRange ? (
          <p id="tx-range-error" role="alert" className="mt-3 text-sm text-destructive">
            The “From” date must be on or before the “To” date.
          </p>
        ) : null}
        {hasFilters ? (
          <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3">
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {invalidRange ? "Fix the date range to see results." : isPending ? "Searching…" : `${total} ${total === 1 ? "result" : "results"}`}
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setText("");
                void navigate({ to: ".", replace: true, search: {} });
              }}
            >
              <X /> Clear filters
            </Button>
          </div>
        ) : null}
      </Panel>

      <Panel className="py-2 sm:py-3">
        {invalidRange ? (
          <EmptyState
            icon={SearchX}
            title="Check the date range"
            description="The start date is after the end date, so there's nothing to show."
          />
        ) : isPending ? (
          <ul role="status" aria-label="Loading transactions" className="divide-y">
            {Array.from({ length: 8 }, (_, i) => (
              <li key={i} className="flex items-center gap-4 py-3">
                <Skeleton className="size-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3 w-56" />
                </div>
                <Skeleton className="h-4 w-20" />
              </li>
            ))}
          </ul>
        ) : isError ? (
          <EmptyState
            icon={SearchX}
            title="We couldn't load your transactions"
            description={errorMessage(error)}
          >
            <Button onClick={() => void refetch()}>Try again</Button>
          </EmptyState>
        ) : rows.length === 0 ? (
          hasFilters ? (
            <EmptyState
              icon={SearchX}
              title="No matches"
              description="Nothing fits these filters. Try a wider date range or clear them."
            />
          ) : (
            <EmptyState
              icon={ReceiptText}
              title="No transactions yet"
              description="Record your first expense or income and it will appear here."
            >
              <Button onClick={() => add()}>
                <Plus /> Add transaction
              </Button>
            </EmptyState>
          )
        ) : (
          <ul className={isPlaceholderData ? "divide-y opacity-60 transition-opacity" : "divide-y"}>
            {rows.map((tx) => (
              <TransactionRow key={tx.id} tx={tx} onEdit={edit} onDelete={remove} />
            ))}
          </ul>
        )}
      </Panel>

      {!invalidRange && total > PAGE_SIZE ? (
        <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Page {Math.min(page, pageCount)} of {pageCount}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => goToPage(page - 1)}>
              <ChevronLeft /> Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pageCount}
              onClick={() => goToPage(page + 1)}
            >
              Next <ChevronRight />
            </Button>
          </div>
        </nav>
      ) : null}
    </>
  );
}