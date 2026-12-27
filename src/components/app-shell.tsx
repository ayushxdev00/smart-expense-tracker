import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  ChartPie,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  Target,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { LogoMark } from "@/components/logo";
import { TransactionDialogProvider, useTransactionActions } from "@/components/transaction-dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type NavTo = "/dashboard" | "/transactions" | "/budgets" | "/insights" | "/settings";
const NAV: { to: NavTo; label: string; icon: LucideIcon }[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/budgets", label: "Budgets", icon: Target },
  { to: "/insights", label: "Insights", icon: ChartPie },
  { to: "/settings", label: "Settings", icon: Settings },
];

function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) toast.error("We couldn't sign you out. Please try again.");
    await navigate({ to: "/auth", replace: true });
  };
}

function Sidebar({ email }: { email: string }) {
  const { add } = useTransactionActions();
  const signOut = useSignOut();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-ink px-4 py-6 text-ink-foreground lg:flex">
      <Link to="/dashboard" className="mb-8 flex items-center gap-2.5 px-2">
        <LogoMark className="rounded-[10px] ring-1 ring-ink-border" />
        <span className="font-display text-2xl leading-none">Pocketwise</span>
      </Link>

      <Button
        onClick={() => add()}
        className="mb-6 h-10 justify-start gap-2 bg-ink-foreground text-ink shadow-none hover:bg-ink-foreground/90"
      >
        <Plus /> Add transaction
      </Button>

      <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
        {NAV.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink-muted transition-colors hover:bg-ink-border/60 hover:text-ink-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ink-muted"
            activeProps={{ className: "bg-ink-border text-ink-foreground font-medium" }}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>

      <div className="border-t border-ink-border pt-4">
        <p className="truncate px-2 text-xs text-ink-muted" title={email}>
          {email}
        </p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-2 flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink-muted transition-colors hover:bg-ink-border/60 hover:text-ink-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ink-muted"
        >
          <LogOut className="size-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </aside>
  );
}

function MobileBars() {
  const { add } = useTransactionActions();
  const signOut = useSignOut();
  const [left, right] = [NAV.slice(0, 2), NAV.slice(2, 4)];
  const item =
    "flex flex-col items-center justify-center gap-1 text-[11px] text-muted-foreground transition-colors focus-visible:outline-hidden focus-visible:text-foreground";
  const active = { className: "text-foreground font-medium" };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/90 px-4 backdrop-blur-md lg:hidden">
        <Link to="/dashboard" className="flex items-center gap-2">
          <LogoMark className="size-7" />
          <span className="font-display text-xl leading-none">Pocketwise</span>
        </Link>
        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" size="icon" aria-label="Settings">
            <Link to="/settings">
              <Settings />
            </Link>
          </Button>
          <Button variant="ghost" size="icon" aria-label="Sign out" onClick={() => void signOut()}>
            <LogOut />
          </Button>
        </div>
      </header>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {left.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className={item} activeProps={active}>
            <Icon className="size-5" aria-hidden="true" />
            {label}
          </Link>
        ))}
        <div className="grid place-items-center">
          <button
            type="button"
            onClick={() => add()}
            aria-label="Add transaction"
            className="-mt-6 grid size-14 cursor-pointer place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-background transition-transform active:scale-95 focus-visible:outline-hidden focus-visible:ring-ring"
          >
            <Plus className="size-6" aria-hidden="true" />
          </button>
        </div>
        {right.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className={item} activeProps={active}>
            <Icon className="size-5" aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}

export function AppShell({ email, children }: { email: string; children: ReactNode }) {
  return (
    <TransactionDialogProvider>
      <div className="min-h-dvh bg-background">
        <Sidebar email={email} />
        <MobileBars />
        <main className="lg:pl-64">
          <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
            {children}
          </div>
        </main>
      </div>
    </TransactionDialogProvider>
  );
}