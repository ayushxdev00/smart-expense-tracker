import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Sparkles, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { PageHeader, PagePending, Panel, PanelTitle, RouteError, RouteNotFound } from "@/components/page-states";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CURRENCIES, isCurrencyCode } from "@/lib/categories";
import {
  demoCountQuery,
  errorMessage,
  loadDemoData,
  removeDemoData,
  saveSettings,
  settingsQuery,
} from "@/lib/queries";
import { settingsSchema, type SettingsFormValues } from "@/lib/validation";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings · Pocketwise" },
      { name: "description", content: "Choose your currency, overall monthly budget and manage sample data." },
      { property: "og:title", content: "Settings · Pocketwise" },
      { property: "og:description", content: "Choose your currency, overall monthly budget and manage sample data." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(settingsQuery),
  pendingComponent: PagePending,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: SettingsPage,
});

function SettingsPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { data: demoCount } = useQuery(demoCountQuery);

  const form = useForm<SettingsFormValues, unknown, SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      currency: settings.currency,
      monthlyBudget: settings.monthlyBudget === null ? "" : String(settings.monthlyBudget),
    },
  });

  const save = useMutation({
    mutationFn: (values: SettingsFormValues) => {
      if (!isCurrencyCode(values.currency)) throw new Error("Choose a currency");
      return saveSettings({
        currency: values.currency,
        monthlyBudget: values.monthlyBudget === "" ? null : Number(values.monthlyBudget),
      });
    },
    onSuccess: async () => {
      toast.success("Settings saved");
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(errorMessage(error, "We couldn't save your settings.")),
  });

  const seed = useMutation({
    mutationFn: loadDemoData,
    onSuccess: async (count) => {
      toast.success(count > 0 ? "Sample data loaded" : "Sample data is already loaded");
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(errorMessage(error, "We couldn't load the sample data.")),
  });
  const clear = useMutation({
    mutationFn: removeDemoData,
    onSuccess: async () => {
      toast.success("Sample data removed");
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(errorMessage(error, "We couldn't remove the sample data.")),
  });

  return (
    <>
      <PageHeader eyebrow="Account" title="Settings" />

      <Panel className="max-w-2xl">
        <PanelTitle title="Preferences" hint="Applies everywhere amounts are shown" />
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="space-y-5">
            <FormField
              control={form.control}
              name="currency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Currency</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="sm:max-w-xs">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {CURRENCIES.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          {c.code} · {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Changing this only changes the symbol and number format. Amounts are not converted.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="monthlyBudget"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Overall monthly budget <span className="font-normal text-muted-foreground">(optional)</span>
                  </FormLabel>
                  <FormControl>
                    <Input {...field} inputMode="decimal" autoComplete="off" placeholder="e.g. 60000" className="num sm:max-w-xs" />
                  </FormControl>
                  <FormDescription>
                    Leave empty to use the sum of your category budgets instead.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save settings"}
            </Button>
          </form>
        </Form>
      </Panel>

      <Panel className="mt-4 max-w-2xl">
        <PanelTitle
          title="Sample data"
          hint={
            demoCount === undefined
              ? "Six months of example entries and budgets"
              : demoCount > 0
                ? `${demoCount} sample entries are in your account`
                : "Six months of example entries and budgets, in rupees"
          }
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => seed.mutate()} disabled={seed.isPending || (demoCount ?? 0) > 0}>
            <Sparkles /> {seed.isPending ? "Loading…" : "Load sample data"}
          </Button>
          <Button variant="outline" onClick={() => clear.mutate()} disabled={clear.isPending || demoCount === 0}>
            <Trash2 /> {clear.isPending ? "Removing…" : "Remove sample data"}
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Removing sample data never touches entries you added or edited yourself.
        </p>
      </Panel>

      <Panel className="mt-4 max-w-2xl">
        <PanelTitle title="Account" />
        <p className="text-sm">
          Signed in as <span className="font-medium">{user.email}</span>
        </p>
      </Panel>
    </>
  );
}