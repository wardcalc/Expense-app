# Finora — multi-currency expense tracker with smart savings advice

Track daily expenses in **160+ world currencies**, organise them in 17 categories, set budgets and get
a personalised **money-health score** with concrete suggestions on what to cut and how.

## Features
- Add / edit / delete expenses in any ISO-4217 currency, with live conversion to your home currency
- Live exchange rates (open.er-api.com) with an offline fallback table; the rate at entry time is stored with each expense
- Dashboard: KPIs, category donut, daily spending, 6-month trend, month-over-month comparison, month-end projection
- Insights engine: budget overruns, category benchmarks, 50/30/20 rule, spikes vs. your average, coffee/dining/impulse patterns,
  subscription audit, duplicate detection, weekend overspend, FX-fee exposure, savings-rate goal, estimated monthly savings
- Budgets per category with one-click suggestions from your history
- CSV / JSON export, CSV / JSON import (bank statements), installable PWA, sample data, keyboard shortcut `N`

## Run it locally
Requirements: Node.js 20+ and PostgreSQL 14+.

```bash
# 1. start a database (or use your own)
docker compose up -d

# 2. configure
cp .env.example .env

# 3. install & run
npm install
npm run build
npm start        # http://localhost:3000
```

Tables are created automatically on first request — no migration step needed.
For development use `npm run dev`.

## Stack
Next.js (App Router) · TypeScript · Tailwind CSS · PostgreSQL · Drizzle ORM · Zod

> Single-user app: there is no login. Run it privately, or put it behind your own auth / reverse proxy before exposing it publicly.
