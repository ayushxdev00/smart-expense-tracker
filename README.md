# Pocketwise — Smart Expense Tracker

Pocketwise is a personal finance tracker built with React, TypeScript, TanStack Start, Tailwind CSS, shadcn/ui, Supabase and Recharts.

## Features
- Monthly dashboard for spending, income, net cash flow and budget progress.
- Add, edit and delete expense and income transactions.
- Category, payment method, notes, search and date filters.
- Monthly category budgets with 80% warnings and over-budget states.
- Category breakdowns, monthly trends and CSV export with formula neutralisation.
- INR default currency and configurable formatting (no automatic conversion).
- Optional sample data, authentication and user-scoped Row Level Security.

## Stack
React 19, TypeScript, TanStack Start/Router, React Query, Tailwind CSS 4, shadcn/ui, Supabase Auth/Postgres/RLS, Recharts, Zod, React Hook Form and Bun.

## Local development
1. Install the current stable Bun release.
2. Run `bun install --frozen-lockfile`.
3. Copy `.env.example` to `.env` and supply your Supabase values.
4. Run `bun run dev`.
5. Run checks with `bun run typecheck`, `bun run test`, `bun run lint` and `bun run build`.

## Environment
The app reads `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and server-side `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY`. Drizzle migration config also reads `LOVABLE_DB_MIGRATION_URL`. That privileged URL must stay server-side and must never be exposed as a `VITE_*` variable or committed. Never commit a real `.env` file.

## Database and privacy
SQL migrations live in `drizzle/migrations/`. They create transactions, budgets, user settings, aggregate functions and an opt-in sample-data seeder. Tables use Row Level Security policies scoped to `auth.uid()`; aggregate and seeding functions use invoker security. Configure authentication providers and redirect URLs in your Supabase project before using the app.

## Project layout
- `src/routes/` — landing, auth, dashboard, transactions, budgets, insights and settings.
- `src/components/` — app shell, forms, transaction rows, budget meters and charts.
- `src/lib/` — calculations, validation, formatting, filters, CSV and queries.
- `src/integrations/supabase/` — client and generated database types.
- `drizzle/migrations/` — database migrations.
- `src/test/` — tests.

## Verification status
A GitHub Actions workflow is configured to run typechecking, unit tests, lint and a production build on pushes and pull requests to `main`. These checks have not yet been confirmed green. The app has not yet received a successful production build or browser end-to-end verification in this handoff. Authentication, database CRUD, budgets, CSV export, responsive behavior and database policies still need a full integration pass with a configured Supabase project.

This is a work in progress, not production-ready financial software. Review calculations and database security before relying on it for financial records.

No license has been added yet.
