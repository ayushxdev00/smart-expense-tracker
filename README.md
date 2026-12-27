# Pocketwise — Smart Expense Tracker

Pocketwise is a personal finance tracker built with React, TypeScript, TanStack Start, Tailwind CSS, shadcn/ui, Supabase and Recharts.

## Features

- Personal dashboard with monthly spending, income, net cash flow, budget progress and recent activity.
- Add, edit and delete expense and income transactions.
- Categorised transactions with optional payment method and notes.
- Search, date, category and transaction-type filters.
- Monthly category budgets with 80% warning and over-budget states.
- Category breakdowns and monthly income-versus-expense trends.
- CSV export with spreadsheet-formula neutralisation.
- Currency preferences (INR by default; changing currency changes formatting, not stored amounts).
- Optional sample data that users can load and remove.
- Email/password and OAuth sign-in flows supported by the configured Lovable/Supabase auth integration.
- Row-level security policies scope private data to the signed-in user.

## Stack

- React 19 + TypeScript
- TanStack Start / Router and React Query
- Tailwind CSS 4 + shadcn/ui + Radix UI
- Supabase Auth, Postgres and Row Level Security
- Recharts, date-fns, Zod, React Hook Form
- Bun (lockfile: `bun.lock`)

## Local development

1. Install Bun.
2. Install dependencies: `bun install`.
3. Configure the Supabase environment values described below.
4. Start the development server: `bun run dev`.
5. Run tests: `bun run test`.
6. Run lint: `bun run lint`.
7. Create a production build: `bun run build`.

## Environment

The Supabase client reads:

- `VITE_SUPABASE_URL` — public Supabase project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY` — publishable/anon client key.
- `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` — server runtime equivalents where required.

The Drizzle migration configuration also reads `LOVABLE_DB_MIGRATION_URL`. This is a privileged database connection string and must remain server-side; never expose it as a `VITE_*` variable or commit its value.

Create a local `.env` file with values from your Supabase/Lovable project. No secrets or local `.env` file are included in Git.

## Database and privacy

SQL migrations are in `drizzle/migrations/`:

- `0000_create_pocketwise_schema.sql` creates user settings, transactions, budgets, aggregate functions and the opt-in demo-data seeder.
- `0001_revoke_anon_table_access.sql` revokes anonymous/public table privileges.

The tables enable Row Level Security. Policies restrict reads and writes to rows whose `user_id` matches `auth.uid()`. Aggregate and demo-data functions use invoker security and are granted to authenticated users. Apply migrations only to the intended Supabase project and verify its auth providers and redirect URLs before production use.

## Project structure

- `src/routes/` — landing, authentication, dashboard, transactions, budgets, insights and settings routes.
- `src/components/` — shared application shell, forms, transaction rows, budget meters and charts.
- `src/lib/` — validation, formatting, calculations, filters, CSV and data queries.
- `src/integrations/supabase/` — generated Supabase client and database types.
- `drizzle/migrations/` — database schema and access-control migrations.
- `src/test/` — unit and route tests.

## Current project status

This repository contains a source snapshot exported from Lovable. The latest Lovable build session stopped because the workspace ran out of credits. A TypeScript error in `src/routes/_authenticated/settings.tsx` was still reported, and the last attempted typecheck output did not establish a clean build. Some UI/logic improvements are present in shared components and helper modules but have not yet been fully wired into all page routes. Browser end-to-end verification is still outstanding.

Treat this as a work in progress, not a production-ready financial application. Before deploying, resolve all type/build errors, run tests and lint, complete browser testing (especially authentication, transaction CRUD, budgets, CSV export and mobile layouts), and review Supabase security settings and OAuth redirect URLs.

## License

No license has been added yet. Add one before distributing or reusing the project publicly.
