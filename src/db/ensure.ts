import { pool } from "./index";

// Self-bootstrapping schema so the app works on any fresh PostgreSQL database
// (mirrors src/db/schema.ts).
let ready: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!ready) {
    ready = pool
      .query(
        `
        create table if not exists expenses (
          id uuid primary key default gen_random_uuid(),
          amount numeric(20,4) not null,
          currency varchar(3) not null,
          amount_usd numeric(20,4) not null,
          category text not null,
          description text not null default '',
          merchant text not null default '',
          payment_method text not null default 'card',
          notes text not null default '',
          is_recurring boolean not null default false,
          date date not null,
          created_at timestamptz not null default now()
        );
        create index if not exists expenses_date_idx on expenses (date);
        create table if not exists budgets (
          category text primary key,
          amount numeric(20,4) not null,
          currency varchar(3) not null
        );
        create table if not exists settings (
          id integer primary key default 1,
          base_currency varchar(3) not null default 'USD',
          monthly_income numeric(20,4),
          income_currency varchar(3) not null default 'USD',
          savings_goal_pct integer not null default 20
        );
        `,
      )
      .then(() => undefined)
      .catch((e) => {
        ready = null;
        throw e;
      });
  }
  return ready;
}
