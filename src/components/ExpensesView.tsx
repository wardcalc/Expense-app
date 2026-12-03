"use client";

import { Download, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import { api } from "@/lib/client";
import { formatDay, formatMoney, monthLabel } from "@/lib/format";
import type { ExpenseDTO } from "@/lib/types";
import { ExpenseRow } from "./Dashboard";

export default function ExpensesView({
  month,
  version,
  onEdit,
  onChanged,
  notify,
}: {
  month: string;
  version: number;
  onEdit: (e: ExpenseDTO) => void;
  onChanged: () => void;
  notify: (m: string) => void;
}) {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState("");
  const [scope, setScope] = useState<"month" | "all">("month");
  const [data, setData] = useState<{ items: ExpenseDTO[]; base: string; total: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let off = false;
    const p = new URLSearchParams();
    if (scope === "month") p.set("month", month);
    if (debounced) p.set("q", debounced);
    if (category) p.set("category", category);
    api<{ items: ExpenseDTO[]; base: string; total: number }>(`/api/expenses?${p}`)
      .then((d) => {
        if (!off) {
          setData(d);
          setLoading(false);
        }
      })
      .catch(() => !off && setLoading(false));
    return () => {
      off = true;
    };
  }, [month, scope, debounced, category, version]);

  const groups = useMemo(() => {
    const map = new Map<string, ExpenseDTO[]>();
    for (const e of data?.items ?? []) {
      if (!map.has(e.date)) map.set(e.date, []);
      map.get(e.date)!.push(e);
    }
    return [...map.entries()];
  }, [data]);

  async function remove(e: ExpenseDTO) {
    if (!window.confirm(`Delete “${e.description || e.merchant || "this expense"}”?`)) return;
    try {
      await api(`/api/expenses/${e.id}`, { method: "DELETE" });
      notify("Expense deleted");
      onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const base = data?.base ?? "USD";

  return (
    <div className="space-y-4">
      <div className="glass fade-up flex flex-col gap-3 p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input !pl-9" placeholder="Search description, merchant, currency…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input md:w-52" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>
          ))}
        </select>
        <div className="flex rounded-xl border border-white/10 p-1 text-sm">
          {(["month", "all"] as const).map((s) => (
            <button key={s} onClick={() => setScope(s)} className={`rounded-lg px-3 py-1.5 font-medium transition ${scope === s ? "bg-white/15 text-white" : "text-slate-400 hover:text-white"}`}>
              {s === "month" ? monthLabel(month, true) : "All time"}
            </button>
          ))}
        </div>
        <a href="/api/export?format=csv" className="btn btn-ghost" download>
          <Download size={16} /> CSV
        </a>
      </div>

      {data && (
        <p className="px-1 text-sm text-slate-400">
          {data.items.length} {data.items.length === 1 ? "expense" : "expenses"} ·{" "}
          <span className="font-semibold text-white">{formatMoney(data.total, base)}</span> total
        </p>
      )}

      {loading && !data ? (
        <div className="skeleton h-64" />
      ) : groups.length === 0 ? (
        <div className="glass p-12 text-center text-slate-400">No expenses match. Try another filter or add a new one.</div>
      ) : (
        groups.map(([date, list]) => (
          <section key={date} className="glass fade-up p-3 sm:p-4">
            <div className="mb-1 flex items-center justify-between px-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>{formatDay(date)}</span>
              <span>{formatMoney(list.reduce((s, e) => s + e.amountBase, 0), base)}</span>
            </div>
            {list.map((e) => (
              <div key={e.id} className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <ExpenseRow e={e} base={base} onClick={() => onEdit(e)} />
                </div>
                <button onClick={() => void remove(e)} className="rounded-lg p-2 text-slate-600 transition hover:bg-rose-500/10 hover:text-rose-300" aria-label="Delete expense">
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </section>
        ))
      )}
    </div>
  );
}
