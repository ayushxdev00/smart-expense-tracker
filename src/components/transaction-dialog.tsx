import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useMoney } from "@/hooks/use-settings";
import { PAYMENT_METHODS, categoriesFor, type TransactionType } from "@/lib/categories";
import { todayISO } from "@/lib/format";
import {
  deleteTransaction,
  errorMessage,
  saveTransaction,
  type Transaction,
} from "@/lib/queries";
import { transactionSchema, type TransactionFormValues } from "@/lib/validation";

interface TransactionActions {
  add: (type?: TransactionType) => void;
  edit: (tx: Transaction) => void;
  remove: (tx: Transaction) => void;
}

const TransactionActionsContext = createContext<TransactionActions | null>(null);

export function useTransactionActions(): TransactionActions {
  const value = useContext(TransactionActionsContext);
  if (!value) throw new Error("useTransactionActions must be used inside TransactionDialogProvider");
  return value;
}

const NO_METHOD = "none";

function blankValues(type: TransactionType): TransactionFormValues {
  return {
    type,
    amount: "",
    occurredOn: todayISO(),
    description: "",
    category: "",
    paymentMethod: "",
    notes: "",
  };
}

function valuesFrom(tx: Transaction): TransactionFormValues {
  return {
    type: tx.type === "income" ? "income" : "expense",
    amount: String(Number(tx.amount)),
    occurredOn: tx.occurred_on,
    description: tx.description,
    category: tx.category,
    paymentMethod: tx.payment_method ?? "",
    notes: tx.notes ?? "",
  };
}

export function TransactionDialogProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { currency } = useMoney();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);

  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: blankValues("expense"),
  });
  const type = form.watch("type");

  const actions = useMemo<TransactionActions>(
    () => ({
      add: (initialType = "expense") => {
        setEditing(null);
        form.reset(blankValues(initialType));
        setOpen(true);
      },
      edit: (tx) => {
        setEditing(tx);
        form.reset(valuesFrom(tx));
        setOpen(true);
      },
      remove: (tx) => setDeleting(tx),
    }),
    [form],
  );

  const save = useMutation({
    mutationFn: (values: TransactionFormValues) =>
      saveTransaction(
        {
          type: values.type,
          amount: Number(values.amount),
          occurredOn: values.occurredOn,
          description: values.description.trim(),
          category: values.category,
          paymentMethod: values.paymentMethod || null,
          notes: values.notes.trim() || null,
        },
        editing?.id,
      ),
    onSuccess: async () => {
      toast.success(editing ? "Transaction updated" : "Transaction added");
      setOpen(false);
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(errorMessage(error, "We couldn't save that transaction.")),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteTransaction(id),
    onSuccess: async () => {
      toast.success("Transaction deleted");
      setDeleting(null);
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(errorMessage(error, "We couldn't delete that transaction.")),
  });

  const onTypeChange = useCallback(
    (next: string) => {
      if (next !== "expense" && next !== "income") return;
      form.setValue("type", next);
      form.setValue("category", "");
    },
    [form],
  );

  // A closed dialog should never keep stale validation messages.
  useEffect(() => {
    if (!open) form.clearErrors();
  }, [open, form]);

  return (
    <TransactionActionsContext.Provider value={actions}>
      {children}

      <Dialog open={open} onOpenChange={(next) => !save.isPending && setOpen(next)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl font-normal">
              {editing ? "Edit transaction" : "New transaction"}
            </DialogTitle>
            <DialogDescription>
              {editing ? "Update the details below." : "Record money going out or coming in."}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form
              noValidate
              onSubmit={form.handleSubmit((values) => save.mutate(values))}
              className="space-y-4"
            >
              <ToggleGroup
                type="single"
                value={type}
                onValueChange={onTypeChange}
                aria-label="Transaction type"
                className="grid w-full grid-cols-2 rounded-lg bg-muted p-1"
              >
                <ToggleGroupItem
                  value="expense"
                  className="h-8 rounded-md data-[state=on]:bg-card data-[state=on]:shadow-xs"
                >
                  Expense
                </ToggleGroupItem>
                <ToggleGroupItem
                  value="income"
                  className="h-8 rounded-md data-[state=on]:bg-card data-[state=on]:shadow-xs"
                >
                  Income
                </ToggleGroupItem>
              </ToggleGroup>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Amount ({currency})</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="0.00"
                          className="num"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="occurredOn"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date</FormLabel>
                      <FormControl>
                        <Input {...field} type="date" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{type === "income" ? "Source" : "Merchant or description"}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={120}
                        autoComplete="off"
                        placeholder={type === "income" ? "e.g. Monthly salary" : "e.g. BigBasket"}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a category" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {categoriesFor(type).map((c) => (
                            <SelectItem key={c.key} value={c.key}>
                              {c.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="paymentMethod"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {type === "income" ? "Received via" : "Payment method"}{" "}
                        <span className="font-normal text-muted-foreground">(optional)</span>
                      </FormLabel>
                      <Select
                        value={field.value || NO_METHOD}
                        onValueChange={(v) => field.onChange(v === NO_METHOD ? "" : v)}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={NO_METHOD}>Not specified</SelectItem>
                          {PAYMENT_METHODS.map((m) => (
                            <SelectItem key={m.key} value={m.key}>
                              {m.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Notes <span className="font-normal text-muted-foreground">(optional)</span>
                    </FormLabel>
                    <FormControl>
                      <Textarea {...field} rows={2} maxLength={500} className="resize-none" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  disabled={save.isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {save.isPending ? "Saving…" : editing ? "Save changes" : "Add transaction"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(next) => !next && !remove.isPending && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this transaction?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleting?.description}” will be removed permanently. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (deleting) remove.mutate(deleting.id);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {remove.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TransactionActionsContext.Provider>
  );
}