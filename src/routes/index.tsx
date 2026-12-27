import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, ChartPie, ShieldCheck, Target } from "lucide-react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pocketwise · A calm, private expense tracker" },
      { name: "description", content: "Track expenses and income, set monthly budgets per category and see where your money goes." },
      { property: "og:title", content: "Pocketwise · A calm, private expense tracker" },
      { property: "og:description", content: "Track expenses and income, set monthly budgets per category and see where your money goes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  { icon: Target, title: "Budgets that warn early", text: "Set a monthly limit per category and get a heads-up at 80%, before you overspend." },
  { icon: ChartPie, title: "Clear breakdowns", text: "See which categories take the most, and how each month compares with the last." },
  { icon: ShieldCheck, title: "Private to you", text: "Your entries are tied to your account. Export everything to CSV whenever you like." },
];

function Index() {
  const { user } = useAuth();
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <Button asChild variant="outline" size="sm">
          {user ? <Link to="/dashboard">Open dashboard</Link> : <Link to="/auth">Sign in</Link>}
        </Button>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-20 pt-12 sm:px-6 sm:pt-24">
        <p className="eyebrow mb-4">Personal expense tracker</p>
        <h1 className="max-w-3xl font-display text-5xl leading-[1.02] tracking-tight sm:text-7xl">
          Know where every rupee went, before the month ends.
        </h1>
        <p className="mt-6 max-w-xl text-base text-muted-foreground">
          Pocketwise keeps your spending, income and budgets in one quiet place, with rupees by default and other currencies a setting away.
        </p>
        <Button asChild size="lg" className="mt-8 h-11">
          {user ? (
            <Link to="/dashboard">Open dashboard <ArrowRight /></Link>
          ) : (
            <Link to="/auth">Get started <ArrowRight /></Link>
          )}
        </Button>
        <ul className="mt-16 grid gap-4 sm:mt-24 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-2xl border bg-card p-6 shadow-card">
              <span className="mb-4 grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
                <Icon className="size-[18px]" aria-hidden="true" />
              </span>
              <h2 className="text-sm font-semibold">{title}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}