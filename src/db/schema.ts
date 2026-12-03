import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    amount: numeric("amount", { precision: 20, scale: 4 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),
    // Canonical snapshot in USD, taken with the exchange rate on the day of entry.
    amountUsd: numeric("amount_usd", { precision: 20, scale: 4 }).notNull(),
    category: text("category").notNull(),
    description: text("description").notNull().default(""),
    merchant: text("merchant").notNull().default(""),
    paymentMethod: text("payment_method").notNull().default("card"),
    notes: text("notes").notNull().default(""),
    isRecurring: boolean("is_recurring").notNull().default(false),
    date: date("date", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("expenses_date_idx").on(t.date)],
);

export const budgets = pgTable("budgets", {
  category: text("category").primaryKey(),
  amount: numeric("amount", { precision: 20, scale: 4 }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
});

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  baseCurrency: varchar("base_currency", { length: 3 }).notNull().default("USD"),
  monthlyIncome: numeric("monthly_income", { precision: 20, scale: 4 }),
  incomeCurrency: varchar("income_currency", { length: 3 }).notNull().default("USD"),
  savingsGoalPct: integer("savings_goal_pct").notNull().default(20),
});
