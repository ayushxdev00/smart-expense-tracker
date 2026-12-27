import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { credentialsSchema, emailSchema } from "@/lib/validation";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in · Pocketwise" },
      { name: "description", content: "Sign in to Pocketwise to track your spending, income and budgets." },
      { property: "og:title", content: "Sign in · Pocketwise" },
      { property: "og:description", content: "Sign in to Pocketwise to track your spending, income and budgets." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" style={{ width: 18, height: 18 }}>
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const { ready, user } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && user) void navigate({ to: "/dashboard", replace: true });
  }, [ready, user, navigate]);

  function switchMode(next: Mode) {
    setMode(next);
    setErrors({});
    setNotice(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setErrors({});
    setNotice(null);
    const parsed =
      mode === "forgot"
        ? emailSchema.safeParse({ email })
        : credentialsSchema.safeParse({ email, password });
    if (!parsed.success) {
      const next: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email" && !next.email) next.email = issue.message;
        if (issue.path[0] === "password" && !next.password) next.password = issue.message;
      }
      setErrors(next);
      return;
    }
    setBusy(true);
    try {
      const cleanEmail = parsed.data.email;
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setNotice("If that email has an account, a reset link is on its way.");
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (error) throw error;
        if (!data.session) setNotice("Check your inbox and confirm your email to finish signing up.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) throw error;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setErrors({
        form: /invalid login/i.test(message)
          ? "That email and password don't match."
          : /not confirmed/i.test(message)
            ? "Confirm your email first. Check your inbox for the link."
            : /already registered/i.test(message)
              ? "An account with this email already exists. Try signing in."
              : /fetch/i.test(message)
                ? "You seem to be offline. Check your connection and try again."
                : message || "Something went wrong. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function social(provider: "google" | "lovable") {
    try {
      if (provider === "google") {
        // Use this Supabase project's OAuth flow so the callback returns directly
        // to this deployed app, rather than relying on Lovable's hosted auth flow.
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: `${window.location.origin}/auth` },
        });
        if (error) throw error;
        return;
      }

      const result = await lovable.auth.signInWithOAuth("lovable", {
        redirect_uri: `${window.location.origin}/auth`,
      });
      if (result.error) throw result.error;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please try again.";
      toast.error(`We couldn't sign you in: ${message}`);
    }
  }

  const title = mode === "signin" ? "Welcome back" : mode === "signup" ? "Create your account" : "Reset your password";

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-ink p-12 text-ink-foreground lg:flex">
        <Logo />
        <div>
          <p className="font-display text-5xl leading-[1.05] tracking-tight">
            Know where every rupee went, before the month ends.
          </p>
          <p className="mt-5 max-w-md text-sm text-ink-muted">
            Budgets with early warnings, clear category breakdowns and month-by-month trends. Your data stays private to your account.
          </p>
        </div>
        <p className="text-xs text-ink-muted">Private by default · Export any time</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <Logo className="mb-8 lg:hidden" />
          <h1 className="font-display text-4xl leading-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {mode === "forgot"
              ? "Enter your email and we'll send you a link."
              : "Track spending, income and budgets in one place."}
          </p>

          {mode !== "forgot" ? (
            <div className="mt-6 grid gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 w-full gap-2.5 px-3"
                style={{ background: "#FFFFFF", borderColor: "#747775", color: "#1F1F1F" }}
                onClick={() => void social("google")}
              >
                <GoogleLogo />
                Continue with Google
              </Button>
              <Button type="button" variant="outline" className="h-10 w-full gap-2.5 px-3" onClick={() => void social("lovable")}>
                <LovableMark className="size-[18px]" />
                Continue with Lovable
              </Button>
              <div className="my-3 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" /> or with email <span className="h-px flex-1 bg-border" />
              </div>
            </div>
          ) : (
            <div className="mt-6" />
          )}

          <form noValidate onSubmit={(e) => void onSubmit(e)} className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                className="mt-1.5"
              />
              {errors.email ? (
                <p id="email-error" className="mt-1.5 text-sm text-destructive">{errors.email}</p>
              ) : null}
            </div>
            {mode !== "forgot" ? (
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  {mode === "signin" ? (
                    <button type="button" className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:underline" onClick={() => switchMode("forgot")}>
                      Forgot password?
                    </button>
                  ) : null}
                </div>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "password-error" : undefined}
                  className="mt-1.5"
                />
                {errors.password ? (
                  <p id="password-error" className="mt-1.5 text-sm text-destructive">{errors.password}</p>
                ) : null}
              </div>
            ) : null}

            {errors.form ? (
              <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-destructive">{errors.form}</p>
            ) : null}
            {notice ? (
              <p role="status" className="rounded-lg bg-success-soft px-3 py-2 text-sm text-success">{notice}</p>
            ) : null}

            <Button type="submit" className="h-10 w-full" disabled={busy}>
              {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signin" ? "New to Pocketwise? " : "Already have an account? "}
            <button
              type="button"
              className="cursor-pointer font-medium text-foreground underline-offset-4 hover:underline"
              onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
            >
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
