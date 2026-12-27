import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMoney } from "@/hooks/use-settings";
import { getCategory, paymentMethodLabel } from "@/lib/categories";
import { formatDate } from "@/lib/format";
import type { Transaction } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** Column template shared by the table header and its rows from the md breakpoint up. */
export const TABLE_COLUMNS =
  "md:grid-cols-[auto_minmax(0,2.2fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_6.5rem_8.5rem_2rem]";

export function TransactionTableHeader() {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "eyebrow hidden items-center gap-4 border-b px-2 pb-3 md:grid",
        TABLE_COLUMNS,
      )}
    >
      <span className="size-10" />
      <span>Description</span>
      <span>Category</span>
      <span>Paid with</span>
      <span>Date</span>
      <span className="text-right">Amount</span>
      <span />
    </div>
  );
}

export function TransactionRow({
  tx,
  onEdit,
  onDelete,
  layout = "list",
}: {
  tx: Transaction;
  onEdit?: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
  /** "table" spreads the details into columns on wider screens. */
  layout?: "list" | "table";
}) {
  const { money } = useMoney();
  const category = getCategory(tx.category);
  const Icon = category.icon;
  const income = tx.type === "income";
  const table = layout === "table";
  const method = paymentMethodLabel(tx.payment_method);
  const meta = [category.label, method, formatDate(tx.occurred_on, "d MMM")].filter(Boolean).join(" · ");
  const amount = `${income ? "+" : "−"}${money(Number(tx.amount))}`;

  return (
    <li
      className={cn(
        "group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-muted/60 sm:gap-4",
        table && TABLE_COLUMNS,
      )}
    >
      <span
        className="grid size-10 shrink-0 place-items-center rounded-xl"
        style={{ background: `color-mix(in oklab, ${category.color} 14%, var(--card))`, color: category.color }}
        aria-hidden="true"
      >
        <Icon className="size-[18px]" />
      </span>
      <div className="min-w-0">
        <p className="flex min-w-0 items-center gap-2 text-sm font-medium">
          <span className="truncate">{tx.description}</span>
          {tx.is_demo ? (
            <span className="shrink-0 rounded-full border px-1.5 py-px text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Sample
            </span>
          ) : null}
        </p>
        <p className={cn("truncate text-xs text-muted-foreground", table && "md:hidden")}>{meta}</p>
        {tx.notes ? <p className="mt-0.5 truncate text-xs text-muted-foreground/80">{tx.notes}</p> : null}
      </div>
      {table ? (
        <>
          <span className="hidden min-w-0 truncate text-sm text-muted-foreground md:block">{category.label}</span>
          <span className="hidden min-w-0 truncate text-sm text-muted-foreground md:block">{method || "—"}</span>
          <span className="num hidden text-xs text-muted-foreground md:block">
            {formatDate(tx.occurred_on, "d MMM yyyy")}
          </span>
        </>
      ) : null}
      <span
        className={cn(
          "num text-right text-sm font-medium",
          income && "text-success",
          table ? "col-start-3 md:col-start-auto" : "",
          (onEdit || onDelete) && !table && "hidden",
        )}
      >
        {amount}
      </span>
      {onEdit || onDelete ? (
        <div className={cn("flex items-center justify-end gap-1", table && "hidden md:flex")}>
          {!table ? (
            <span className={cn("num text-sm font-medium", income && "text-success")}>{amount}</span>
          ) : null}
          <RowMenu tx={tx} onEdit={onEdit} onDelete={onDelete} />
        </div>
      ) : null}
      {table && (onEdit || onDelete) ? (
        // On phones the menu sits under the amount, in the same column.
        <div className="col-span-3 -mt-2 flex justify-end md:hidden">
          <RowMenu tx={tx} onEdit={onEdit} onDelete={onDelete} compact />
        </div>
      ) : null}
    </li>
  );
}

function RowMenu({
  tx,
  onEdit,
  onDelete,
  compact = false,
}: {
  tx: Transaction;
  onEdit: ((tx: Transaction) => void) | undefined;
  onDelete: ((tx: Transaction) => void) | undefined;
  compact?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={compact ? "xs" : "icon-sm"}
          aria-label={`Actions for ${tx.description}`}
          className="text-muted-foreground"
        >
          <MoreHorizontal />
          {compact ? <span>Edit or delete</span> : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {onEdit ? (
          <DropdownMenuItem onSelect={() => onEdit(tx)}>
            <Pencil /> Edit
          </DropdownMenuItem>
        ) : null}
        {onDelete ? (
          <DropdownMenuItem onSelect={() => onDelete(tx)} className="text-destructive focus:text-destructive">
            <Trash2 /> Delete
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}