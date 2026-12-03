"use client";

import { Wand2 } from "lucide-react";
import { useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import { api } from "@/lib/client";
import { currencySymbol } from "@/lib/currencies";
import { formatMoney } from "@/lib/format";
import type { Summary } from "@/lib/types";

export default function BudgetsView({
  summary,
  onChanged,
  notify,
}: {
  summary: Summary;
  onChanged: () => void;
  notify: (m: string) => void;
}) {
  const { base, byCategory, totals } = summary;
  const [busy, setBusy] = useState(false);
  const data = new Map(byCategory.map((c) => [c.category, c]));
  const fmt = (n: number) => formatMoney(n, base, { maximumFractionDigits: 0 });

  async function save(items: { category: string; amount: number }[], message: string) {
    setBusy(true);
    try {
      await api("/api/budgets", { method: "PUT", body: JSON.stringify({ items }) });
      notify(message);
      onChanged();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save budget");
    } finally {
      setBusy(false);
    }
  }

  function suggest() {
    const items = CATEGORIES.map((c) => {
      const d = data.get(c.id);
      const ref = d ? (d.prevAmount > 0 ? Math.max(d.prevAmount, d.amount * 0.9) : d.amount) : 0;
      const raw = ref * 0.9;
      const step = raw >= 10000 ? 500 : raw >= 1000 ? 50 : raw >= 100 ? 10 : 1;
      return { category: c.id, amount: raw > 0 ? Math.max(step, Math.round(raw / step) * step) : 0 };
    }).filter((i) => i.amount > 0);
    if (!items.length) return notify("Add some expenses first so budgets can be suggested");
    void save(items, `Created ${items.length} budgets (10% below your history)`);
  }

  const used = totals.budgetTotal > 0 ? (totals.budgetSpent / totals.budgetTotal) * 100 : 0;

  return (
    <div className="space-y-5">
      <section className="glass fade-up flex flex-col gap-4 p-6 md:flex-row md:items-center">
        <div className="flex-1">
          <h2 className="text-lg font-semibold text-white">Monthly budgets</h2>
          <p className="mt-1 text-sm text-slate-400">
            Limits are in {base}. {totals.budgetTotal > 0 ? `${fmt(totals.budgetSpent)} of ${fmt(totals.budgetTotal)} used (${Math.round(used)}%).` : "No budgets yet."}
          </p>
          {totals.budgetTotal > 0 && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
              <div className={`h-full rounded-full ${used > 100 ? "bg-rose-400" : used > 85 ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: `${Math.min(used, 100)}%` }} />
            </div>
          )}
        </div>
        <button className="btn btn-primary" disabled={busy} onClick={suggest}>
          <Wand2 size={16} /> Suggest from my history
        </button>
      </section>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {CATEGORIES.map((c) => {
          const d = data.get(c.id);
          const spent = d?.amount ?? 0;
          const limit = d?.budget ?? 0;
          const ratio = limit > 0 ? (spent / limit) * 100 : 0;
          return (
            <div key={c.id} className="glass fade-up p-4">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl text-lg" style={{ background: `${c.color}22` }}>{c.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-white">{c.label}</div>
                  <div className="text-xs text-slate-500">Spent {fmt(spent)} · typical ≤ {c.benchmark}% of income</div>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">{currencySymbol(base)}</span>
                  <input
                    key={`${c.id}-${Math.round(limit)}`}
                    type="number"
                    min="0"
                    step="any"
                    className="input !py-2 !pl-8 text-sm"
                    placeholder="No limit"
                    defaultValue={limit > 0 ? Math.round(limit) : ""}
                    disabled={busy}
                    onBlur={(e) => {
                      const v = Number(e.target.value || 0);
                      if (Math.round(v) !== Math.round(limit)) void save([{ category: c.id, amount: v }], v > 0 ? `${c.label} budget saved` : `${c.label} budget removed`);
                    }}
                    onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                  />
                </div>
                {limit > 0 && (
                  <span className={`w-14 text-right text-xs font-semibold ${ratio > 100 ? "text-rose-300" : ratio > 85 ? "text-amber-300" : "text-emerald-300"}`}>
                    {Math.round(ratio)}%
                  </span>
                )}
              </div>
              {limit > 0 && (
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full rounded-full transition-all ${ratio > 100 ? "bg-rose-400" : ratio > 85 ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: `${Math.min(ratio, 100)}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
