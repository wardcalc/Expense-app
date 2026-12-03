"use client";

import { ArrowDownRight, ArrowUpRight, ChevronRight, Flame, Gauge, PiggyBank, TrendingUp, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { categoryOf } from "@/lib/categories";
import { formatCompact, formatDay, formatMoney, monthLabel } from "@/lib/format";
import type { ExpenseDTO, Summary } from "@/lib/types";
import { Bars, Donut } from "./charts";
import { InsightCard } from "./InsightsView";

export function ExpenseRow({
  e,
  base,
  onClick,
}: {
  e: ExpenseDTO;
  base: string;
  onClick?: () => void;
}) {
  const c = categoryOf(e.category);
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-white/[0.05]"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg" style={{ background: `${c.color}22` }}>
        {c.emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-100">
          {e.description || e.merchant || c.label}
        </span>
        <span className="block truncate text-xs text-slate-500">
          {c.label}
          {e.merchant && e.description ? ` · ${e.merchant}` : ""} · {e.paymentMethod}
          {e.isRecurring ? " · 🔁" : ""}
        </span>
      </span>
      <span className="text-right">
        <span className="block text-sm font-semibold text-white">{formatMoney(e.amount, e.currency)}</span>
        {e.currency !== base && (
          <span className="block text-xs text-slate-500">≈ {formatMoney(e.amountBase, base)}</span>
        )}
      </span>
    </button>
  );
}

function Kpi({
  icon,
  label,
  value,
  sub,
  tone = "slate",
}: {
  icon: ReactNode;
  label: string;
  value: string;
  sub: ReactNode;
  tone?: "slate" | "emerald" | "rose" | "indigo";
}) {
  const tones = {
    slate: "from-slate-400/20 text-slate-300",
    emerald: "from-emerald-400/25 text-emerald-300",
    rose: "from-rose-400/25 text-rose-300",
    indigo: "from-indigo-400/25 text-indigo-300",
  };
  return (
    <div className="glass fade-up relative overflow-hidden p-5">
      <div className={`absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gradient-to-br ${tones[tone].split(" ")[0]} to-transparent blur-xl`} />
      <div className={`mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider ${tones[tone].split(" ")[1]}`}>
        {icon}
        {label}
      </div>
      <div className="text-2xl font-bold tracking-tight text-white sm:text-[1.7rem]">{value}</div>
      <div className="mt-1 text-xs text-slate-400">{sub}</div>
    </div>
  );
}

export default function Dashboard({
  summary,
  onAdd,
  onDemo,
  onEdit,
  goto,
}: {
  summary: Summary;
  onAdd: () => void;
  onDemo: () => void;
  onEdit: (e: ExpenseDTO) => void;
  goto: (tab: "expenses" | "insights" | "budgets" | "settings") => void;
}) {
  const { base, totals, byCategory, daily, trend, insights } = summary;
  const fmt = (n: number) => formatMoney(n, base, { maximumFractionDigits: n >= 1000 ? 0 : 2 });
  const delta = totals.prevSpentToDate > 0 ? ((totals.spent - totals.prevSpentToDate) / totals.prevSpentToDate) * 100 : null;
  const slices = byCategory
    .filter((c) => c.amount > 0)
    .map((c) => ({ label: categoryOf(c.category).label, value: c.amount, color: categoryOf(c.category).color }));
  const income = summary.settings.income;

  if (totals.count === 0) {
    return (
      <div className="glass fade-up mx-auto mt-6 max-w-xl p-10 text-center">
        <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-3xl">💸</div>
        <h2 className="text-xl font-semibold text-white">No expenses in {monthLabel(summary.month)}</h2>
        <p className="mt-2 text-sm text-slate-400">
          Add an expense in any of 160+ currencies. Finora will convert everything to {base}, chart your habits and tell you where to save.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <button className="btn btn-primary" onClick={onAdd}>Add your first expense</button>
          <button className="btn btn-ghost" onClick={onDemo}>✨ Try with sample data</button>
        </div>
      </div>
    );
  }

  const fourth =
    summary.settings.income && insights.savingsRate !== null
      ? {
          icon: <PiggyBank size={14} />,
          label: "Savings rate",
          value: `${Math.round(insights.savingsRate)}%`,
          sub: `Goal ${summary.settings.savingsGoalPct}% · income ${formatCompact(income ?? 0, base)}`,
          tone: (insights.savingsRate >= summary.settings.savingsGoalPct ? "emerald" : "rose") as "emerald" | "rose",
        }
      : totals.budgetTotal > 0
        ? {
            icon: <Gauge size={14} />,
            label: "Budget used",
            value: `${Math.round((totals.budgetSpent / totals.budgetTotal) * 100)}%`,
            sub: `${fmt(totals.budgetSpent)} of ${fmt(totals.budgetTotal)}`,
            tone: (totals.budgetSpent > totals.budgetTotal ? "rose" : "emerald") as "emerald" | "rose",
          }
        : {
            icon: <Flame size={14} />,
            label: "Top category",
            value: byCategory[0] ? categoryOf(byCategory[0].category).label : "—",
            sub: byCategory[0] ? fmt(byCategory[0].amount) : "",
            tone: "indigo" as const,
          };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Kpi
          icon={<Wallet size={14} />}
          label="Total spent"
          value={fmt(totals.spent)}
          tone="emerald"
          sub={
            delta === null ? (
              `${totals.count} transactions`
            ) : (
              <span className={`inline-flex items-center gap-1 ${delta > 0 ? "text-rose-300" : "text-emerald-300"}`}>
                {delta > 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                {Math.abs(Math.round(delta))}% vs. last month{totals.isCurrent ? " (same days)" : ""}
              </span>
            )
          }
        />
        <Kpi icon={<TrendingUp size={14} />} label="Daily average" value={fmt(totals.dailyAvg)} sub={`${totals.count} transactions`} tone="indigo" />
        <Kpi
          icon={<Gauge size={14} />}
          label={totals.isCurrent ? "Projected month-end" : "Last month"}
          value={fmt(totals.isCurrent ? totals.projected : totals.prevSpent)}
          sub={totals.isCurrent ? `${totals.daysInMonth - totals.day} days left` : "for comparison"}
        />
        <Kpi {...fourth} />
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <section className="glass fade-up p-5 lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold text-slate-200">Where your money goes</h3>
          <Donut data={slices} centerTop="Total" centerBottom={formatCompact(totals.spent, base)} />
          <ul className="mt-5 space-y-2.5">
            {byCategory
              .filter((c) => c.amount > 0)
              .slice(0, 6)
              .map((c) => {
                const cat = categoryOf(c.category);
                return (
                  <li key={c.category} className="flex items-center gap-3 text-sm">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: cat.color }} />
                    <span className="flex-1 truncate text-slate-300">{cat.emoji} {cat.label}</span>
                    <span className="text-xs text-slate-500">{Math.round((c.amount / totals.spent) * 100)}%</span>
                    <span className="w-24 text-right font-medium text-white">{fmt(c.amount)}</span>
                  </li>
                );
              })}
          </ul>
        </section>

        <div className="space-y-5 lg:col-span-3">
          <section className="glass fade-up p-5">
            <div className="mb-4 flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-slate-200">Daily spending</h3>
              <span className="text-xs text-slate-500">{monthLabel(summary.month)}</span>
            </div>
            <Bars
              height={150}
              items={daily.map((d, i) => ({
                label: String(i + 1),
                value: d.amount,
                tooltip: `${formatDay(d.date)} — ${fmt(d.amount)}`,
                showLabel: (i + 1) % 5 === 1 || i + 1 === daily.length,
                active: totals.isCurrent && i + 1 === totals.day,
              }))}
            />
          </section>
          <section className="glass fade-up p-5">
            <div className="mb-4 flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-slate-200">6-month trend</h3>
              <span className="text-xs text-slate-500">in {base}</span>
            </div>
            <Bars
              height={110}
              color="#818cf8"
              activeColor="#34d399"
              items={trend.map((t) => ({
                label: monthLabel(t.month, true),
                value: t.amount,
                tooltip: `${monthLabel(t.month)} — ${fmt(t.amount)}`,
                active: t.month === summary.month,
              }))}
            />
          </section>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <section className="glass fade-up p-5 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">✨ Smart suggestions</h3>
            <button onClick={() => goto("insights")} className="flex items-center gap-1 text-xs text-emerald-300 hover:underline">
              See all {insights.items.length} <ChevronRight size={14} />
            </button>
          </div>
          {insights.potentialSavings > 0 && (
            <p className="mb-3 rounded-xl bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">
              You could free up roughly <b className="text-white">{fmt(insights.potentialSavings)}</b> per month by acting on these.
            </p>
          )}
          <div className="space-y-3">
            {insights.items.slice(0, 3).map((i) => (
              <InsightCard key={i.id} insight={i} base={base} compact />
            ))}
          </div>
        </section>
        <section className="glass fade-up p-5 lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">Recent</h3>
            <button onClick={() => goto("expenses")} className="flex items-center gap-1 text-xs text-emerald-300 hover:underline">
              All expenses <ChevronRight size={14} />
            </button>
          </div>
          <div>
            {summary.recent.map((e) => (
              <ExpenseRow key={e.id} e={e} base={base} onClick={() => onEdit(e)} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
