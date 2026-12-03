import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { budgets, expenses, settings } from "@/db/schema";
import { CATEGORIES, CATEGORY_MAP } from "./categories";
import { convert } from "./currencies";
import { daysInMonth, shiftMonth } from "./format";
import { generateInsights, type InsightTx } from "./insights";
import { getRates } from "./rates";
import type { ExpenseDTO, SettingsDTO } from "./types";

type ExpenseRow = typeof expenses.$inferSelect;

export async function getSettings(): Promise<SettingsDTO> {
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing();
  const [row] = await db.select().from(settings).where(eq(settings.id, 1));
  return {
    baseCurrency: row.baseCurrency,
    monthlyIncome: row.monthlyIncome === null ? null : Number(row.monthlyIncome),
    incomeCurrency: row.incomeCurrency,
    savingsGoalPct: row.savingsGoalPct,
  };
}

export function toDTO(row: ExpenseRow, baseRate: number): ExpenseDTO {
  return {
    id: row.id,
    amount: Number(row.amount),
    currency: row.currency,
    amountBase: Number(row.amountUsd) * baseRate,
    category: row.category,
    description: row.description,
    merchant: row.merchant,
    paymentMethod: row.paymentMethod,
    notes: row.notes,
    isRecurring: row.isRecurring,
    date: row.date,
  };
}

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

export async function buildSummary(month: string, today: string) {
  const { rates, source, updatedAt } = await getRates();
  const cfg = await getSettings();
  const base = cfg.baseCurrency;
  const baseRate = rates[base] ?? 1;

  const dim = daysInMonth(month);
  const isCurrent = month === today.slice(0, 7);
  const day = isCurrent ? Number(today.slice(8, 10)) : dim;
  const months6 = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));

  const rows = await db
    .select()
    .from(expenses)
    .where(and(gte(expenses.date, `${months6[0]}-01`), lte(expenses.date, `${month}-${String(dim).padStart(2, "0")}`)))
    .orderBy(desc(expenses.date), desc(expenses.createdAt));
  const dtos = rows.map((r) => toDTO(r, baseRate));

  const byMonth = new Map<string, ExpenseDTO[]>();
  for (const e of dtos) {
    const k = e.date.slice(0, 7);
    if (!byMonth.has(k)) byMonth.set(k, []);
    byMonth.get(k)!.push(e);
  }
  const catTotals = (list: ExpenseDTO[]) => {
    const out: Record<string, number> = {};
    for (const e of list) out[e.category] = (out[e.category] ?? 0) + e.amountBase;
    return out;
  };

  const cur = byMonth.get(month) ?? [];
  const spent = sum(cur.map((e) => e.amountBase));
  const prevMonth = shiftMonth(month, -1);
  const prevList = byMonth.get(prevMonth) ?? [];
  const prevSpent = sum(prevList.map((e) => e.amountBase));
  const prevSpentToDate = isCurrent
    ? sum(prevList.filter((e) => Number(e.date.slice(8, 10)) <= day).map((e) => e.amountBase))
    : prevSpent;

  const budgetRows = await db.select().from(budgets);
  const budgetMap: Record<string, number> = {};
  for (const b of budgetRows) budgetMap[b.category] = convert(Number(b.amount), b.currency, base, rates);

  const curCats = catTotals(cur);
  const prevCats = catTotals(prevList);
  const byCategory = CATEGORIES.map((c) => ({
    category: c.id,
    amount: curCats[c.id] ?? 0,
    count: cur.filter((e) => e.category === c.id).length,
    prevAmount: prevCats[c.id] ?? 0,
    budget: budgetMap[c.id] ?? null,
  }))
    .filter((c) => c.amount > 0 || c.budget !== null || c.prevAmount > 0)
    .sort((a, b) => b.amount - a.amount);

  const daily = Array.from({ length: dim }, (_, i) => {
    const d = `${month}-${String(i + 1).padStart(2, "0")}`;
    return { date: d, amount: sum(cur.filter((e) => e.date === d).map((e) => e.amountBase)) };
  });

  const trend = months6.map((mo) => ({
    month: mo,
    amount: sum((byMonth.get(mo) ?? []).map((e) => e.amountBase)),
  }));

  const income =
    cfg.monthlyIncome !== null ? convert(cfg.monthlyIncome, cfg.incomeCurrency, base, rates) : null;

  const insightTxs: InsightTx[] = cur.map((e) => ({
    amount: e.amountBase,
    currency: e.currency,
    category: e.category,
    date: e.date,
    merchant: e.merchant,
    description: e.description,
    isRecurring: e.isRecurring,
  }));
  const insights = generateInsights({
    base,
    txs: insightTxs,
    prev: [1, 2, 3].map((i) => {
      const mo = shiftMonth(month, -i);
      const list = byMonth.get(mo) ?? [];
      return { month: mo, total: sum(list.map((e) => e.amountBase)), byCategory: catTotals(list) };
    }),
    budgets: budgetMap,
    income,
    savingsGoalPct: cfg.savingsGoalPct,
    isCurrent,
    day,
    daysInMonth: dim,
    firstWeekday: new Date(`${month}-01T00:00:00Z`).getUTCDay(),
  });

  const needs = sum(cur.filter((e) => CATEGORY_MAP[e.category]?.group === "needs").map((e) => e.amountBase));

  return {
    month,
    base,
    settings: { ...cfg, income },
    rates: { source, updatedAt },
    totals: {
      spent,
      prevSpent,
      prevSpentToDate,
      count: cur.length,
      dailyAvg: day > 0 ? spent / day : 0,
      projected: isCurrent && day >= 3 ? (spent / day) * dim : spent,
      isCurrent,
      day,
      daysInMonth: dim,
      needs,
      wants: spent - needs,
      budgetTotal: sum(Object.values(budgetMap)),
      budgetSpent: sum(Object.keys(budgetMap).map((k) => curCats[k] ?? 0)),
    },
    byCategory,
    daily,
    trend,
    insights,
    recent: cur.slice(0, 6),
  };
}

export async function listExpenses(opts: {
  month?: string;
  q?: string;
  category?: string;
  limit?: number;
}): Promise<{ items: ExpenseDTO[]; base: string; total: number }> {
  const { rates } = await getRates();
  const cfg = await getSettings();
  const baseRate = rates[cfg.baseCurrency] ?? 1;
  const conds = [];
  if (opts.month) {
    conds.push(gte(expenses.date, `${opts.month}-01`));
    conds.push(lte(expenses.date, `${opts.month}-${String(daysInMonth(opts.month)).padStart(2, "0")}`));
  }
  if (opts.category) conds.push(eq(expenses.category, opts.category));
  const rows = await db
    .select()
    .from(expenses)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(expenses.date), desc(expenses.createdAt))
    .limit(Math.min(opts.limit ?? 500, 5000));
  let items = rows.map((r) => toDTO(r, baseRate));
  const q = opts.q?.trim().toLowerCase();
  if (q) {
    items = items.filter((e) =>
      `${e.description} ${e.merchant} ${e.notes} ${e.currency} ${CATEGORY_MAP[e.category]?.label ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }
  return { items, base: cfg.baseCurrency, total: sum(items.map((e) => e.amountBase)) };
}

export async function allExpensesAsc() {
  return db.select().from(expenses).orderBy(asc(expenses.date), asc(expenses.createdAt));
}
