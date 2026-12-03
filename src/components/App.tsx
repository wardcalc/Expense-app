"use client";

import {
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  PiggyBank,
  Plus,
  Receipt,
  Settings as SettingsIcon,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { monthLabel, shiftMonth, todayISO } from "@/lib/format";
import type { ExpenseDTO, RatesInfo, Summary } from "@/lib/types";
import BudgetsView from "./BudgetsView";
import Dashboard from "./Dashboard";
import ExpenseForm from "./ExpenseForm";
import ExpensesView from "./ExpensesView";
import InsightsView from "./InsightsView";
import SettingsView from "./SettingsView";

type Tab = "dashboard" | "expenses" | "insights" | "budgets" | "settings";

const TABS: { id: Tab; label: string; icon: typeof Receipt }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "expenses", label: "Expenses", icon: Receipt },
  { id: "insights", label: "Insights", icon: Sparkles },
  { id: "budgets", label: "Budgets", icon: PiggyBank },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

export default function App() {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [month, setMonth] = useState(() => todayISO().slice(0, 7));
  const [summary, setSummary] = useState<Summary | null>(null);
  const [rates, setRates] = useState<RatesInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<{ expense: ExpenseDTO | null } | null>(null);
  const [version, setVersion] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const notify = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    let off = false;
    api<Summary>(`/api/summary?month=${month}&today=${todayISO()}`)
      .then((s) => {
        if (off) return;
        setSummary(s);
        setError(null);
      })
      .catch((e: Error) => !off && setError(e.message));
    return () => {
      off = true;
    };
  }, [month, version]);

  const loadRates = useCallback(async (force = false) => {
    try {
      setRates(await api<RatesInfo>(`/api/rates${force ? "?refresh=1" : ""}`));
    } catch {}
  }, []);

  useEffect(() => {
    void loadRates();
  }, [loadRates]);

  // Keyboard shortcut: N = new expense
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        setForm((f) => f ?? { expense: null });
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const isCurrentMonth = month === todayISO().slice(0, 7);
  const base = summary?.base ?? "USD";

  return (
    <div className="min-h-screen">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/[0.07] bg-black/20 p-5 backdrop-blur-xl md:flex">
        <div className="mb-8 flex items-center gap-3 px-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" width={38} height={38} className="rounded-xl" />
          <div>
            <div className="text-lg font-bold leading-none gradient-text">Finora</div>
            <div className="mt-1 text-[0.65rem] uppercase tracking-widest text-slate-500">Money, mastered</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                tab === t.id ? "bg-white/10 text-white shadow-inner" : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <t.icon size={18} className={tab === t.id ? "text-emerald-300" : ""} />
              {t.label}
              {t.id === "insights" && summary && summary.insights.items.filter((i) => i.severity === "critical" || i.severity === "warning").length > 0 && (
                <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-rose-500/80 px-1 text-[0.65rem] font-bold text-white">
                  {summary.insights.items.filter((i) => i.severity === "critical" || i.severity === "warning").length}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-slate-400">
          <div className="font-semibold text-slate-300">Pro tip</div>
          Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-slate-200">N</kbd> anywhere to add an expense instantly.
        </div>
      </aside>

      <div className="md:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-white/[0.06] bg-[#06080f]/70 px-4 py-3 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-2 md:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" width={30} height={30} className="rounded-lg" />
          </div>
          <h1 className="hidden text-lg font-semibold text-white sm:block">{TABS.find((t) => t.id === tab)?.label}</h1>
          {tab !== "settings" && (
            <div className="ml-auto flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 sm:ml-4">
              <button className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label="Previous month">
                <ChevronLeft size={18} />
              </button>
              <span className="min-w-28 text-center text-sm font-medium text-white" suppressHydrationWarning>{monthLabel(month)}</span>
              <button className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-30" disabled={isCurrentMonth} onClick={() => setMonth((m) => shiftMonth(m, 1))} aria-label="Next month">
                <ChevronRight size={18} />
              </button>
            </div>
          )}
          <div className="ml-auto hidden items-center gap-3 sm:flex">
            {summary && <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-400">Home: <b className="text-emerald-300">{base}</b></span>}
            <button className="btn btn-primary" onClick={() => setForm({ expense: null })}>
              <Plus size={17} /> Add expense
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-32 pt-6 sm:px-8 md:pb-16">
          {error && !summary ? (
            <div className="glass mx-auto mt-10 max-w-md p-8 text-center">
              <p className="text-rose-300">Could not load your data</p>
              <p className="mt-1 text-sm text-slate-500">{error}</p>
              <button className="btn btn-ghost mt-4" onClick={refresh}>Try again</button>
            </div>
          ) : !summary ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28" />)}
              </div>
              <div className="skeleton h-80" />
            </div>
          ) : (
            <>
              {tab === "dashboard" && (
                <Dashboard
                  summary={summary}
                  onAdd={() => setForm({ expense: null })}
                  onDemo={() =>
                    void api("/api/demo", { method: "POST" })
                      .then(() => {
                        notify("Sample data loaded — explore Insights & Budgets!");
                        refresh();
                      })
                      .catch((e: Error) => notify(e.message))
                  }
                  onEdit={(e) => setForm({ expense: e })} goto={setTab} />
              )}
              {tab === "expenses" && (
                <ExpensesView month={month} version={version} onEdit={(e) => setForm({ expense: e })} onChanged={refresh} notify={notify} />
              )}
              {tab === "insights" && <InsightsView summary={summary} />}
              {tab === "budgets" && <BudgetsView summary={summary} onChanged={refresh} notify={notify} />}
              {tab === "settings" && (
                <SettingsView
                  summary={summary}
                  rates={rates}
                  onChanged={() => {
                    refresh();
                    void loadRates();
                  }}
                  refreshRates={() => loadRates(true)}
                  notify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-white/10 bg-[#080b14]/90 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`flex flex-col items-center gap-1 py-2.5 text-[0.65rem] font-medium ${tab === t.id ? "text-emerald-300" : "text-slate-500"}`}>
            <t.icon size={20} />
            {t.label}
          </button>
        ))}
      </nav>
      <button
        onClick={() => setForm({ expense: null })}
        className="btn btn-primary fixed bottom-20 right-4 z-30 !h-14 !w-14 !rounded-full !p-0 sm:hidden"
        aria-label="Add expense"
      >
        <Plus size={26} />
      </button>

      {form && (
        <ExpenseForm
          key={form.expense?.id ?? "new"}
          expense={form.expense}
          base={base}
          rates={rates?.rates ?? null}
          onClose={() => setForm(null)}
          onSaved={(msg, keepOpen) => {
            notify(msg);
            refresh();
            if (!keepOpen) setForm(null);
          }}
        />
      )}

      {toast && (
        <div className="pop fixed bottom-24 left-1/2 z-[70] -translate-x-1/2 rounded-full border border-white/15 bg-[#10172a] px-5 py-2.5 text-sm text-white shadow-2xl md:bottom-8" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
