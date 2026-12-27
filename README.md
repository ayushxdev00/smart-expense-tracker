# Smart Expense Tracker

A full-stack personal finance dashboard for recording expenses, categorizing spending, and reviewing monthly trends.

## Features
- Add and delete expenses with amount, category, date, and notes
- Filter transactions by month and category
- Monthly totals, transaction count, and category breakdown
- Responsive React dashboard with a visual spending chart
- REST API with validation and SQLite persistence
- Automated API tests using Node's built-in test runner

## Stack
- Frontend: React, TypeScript, Vite, Lucide
- Backend: Node.js, Express, SQLite (`better-sqlite3`), Zod
- Tests: `node:test` and `node:assert`

## Requirements
- Node.js 20.19+ or 22.12+
- npm

## Run locally
```bash
npm install
npm run dev
```
Open the Vite URL shown in the terminal (normally http://localhost:5173). The API runs on http://localhost:4000.

## Test the API
```bash
npm test
```

## Production build
```bash
npm run build
npm start --workspace server
```
For production, build and serve the client from a static host and configure `VITE_API_URL` to point to the API.

## API
- `GET /api/expenses?month=YYYY-MM&category=Food`
- `POST /api/expenses` — JSON body with title, amount, category, date, and optional notes
- `DELETE /api/expenses/:id`
- `GET /api/summary?month=YYYY-MM`
- `GET /api/health`

## Project structure
- `client/` — React application
- `server/` — Express API, SQLite database, and tests

The database is created automatically at `server/data/expenses.sqlite`. This is a learning project, not a bank-connected financial product. Do not store sensitive account credentials or payment-card details.
