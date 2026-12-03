"use client";

import { Download, FileJson, FileSpreadsheet, MonitorSmartphone, RefreshCw, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { CURRENCY_CODES } from "@/lib/currencies";
import type { RatesInfo, Summary } from "@/lib/types";
import CurrencySelect from "./CurrencySelect";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}

export default function SettingsView({
  summary,
  rates,
  onChanged,
  refreshRates,
  notify,
}: {
  summary: Summary;
  rates: RatesInfo | null;
  onChanged: () => void;
  refreshRates: () => Promise<void>;
  notify: (m: string) => void;
}) {
  const s = summary.settings;
  const [base, setBase] = useState(s.baseCurrency);
  const [income, setIncome] = useState(s.income ? String(Math.round(s.income)) : "");
  const [goal, setGoal] = useState(s.savingsGoalPct);
  const [saving, setSaving] = useState(false);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);

  async function save() {
    setSaving(true);
    try {
      await api("/api/settings", {
        method: "PUT",
        body: JSON.stringify({
          baseCurrency: base,
          monthlyIncome: income.trim() === "" ? null : Number(income),
          savingsGoalPct: goal,
        }),
      });
      notify("Settings saved");
      onChanged();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function importFile(file: File) {
    setImporting(true);
    try {
      const content = await file.text();
      const format = file.name.toLowerCase().endsWith(".json") ? "json" : "csv";
      const r = await api<{ imported: number; skipped: number }>("/api/import", {
        method: "POST",
        body: JSON.stringify({ format, content }),
      });
      notify(`Imported ${r.imported} expenses${r.skipped ? ` (${r.skipped} skipped)` : ""}`);
      onChanged();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Import failed");
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <section className="glass fade-up p-6">
        <h2 className="text-lg font-semibold text-white">Profile &amp; goals</h2>
        <p className="mt-1 text-sm text-slate-400">Everything is converted into your home currency for charts and advice.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label">Home currency</label>
            <CurrencySelect
              value={base}
              onChange={(next) => {
                // keep the income figure economically identical when the home currency changes
                if (rates && income.trim() !== "" && Number(income) > 0) {
                  const converted = (Number(income) / (rates.rates[base] ?? 1)) * (rates.rates[next] ?? 1);
                  setIncome(String(Math.round(converted)));
                }
                setBase(next);
              }}
            />
          </div>
          <div>
            <label className="label" htmlFor="income">Monthly income ({base})</label>
            <input id="income" type="number" min="0" className="input" placeholder="Optional" value={income} onChange={(e) => setIncome(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="goal">Savings goal · {goal}%</label>
            <input id="goal" type="range" min="0" max="60" step="5" value={goal} onChange={(e) => setGoal(Number(e.target.value))} className="mt-3 w-full accent-emerald-400" />
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button className="btn btn-primary" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save settings"}</button>
        </div>
      </section>

      <section className="glass fade-up p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Exchange rates</h2>
            <p className="mt-1 text-sm text-slate-400">
              {CURRENCY_CODES.length} currencies supported.{" "}
              {rates?.source === "live" ? (
                <span className="text-emerald-300">Live rates · updated {new Date(rates.updatedAt).toLocaleString()}</span>
              ) : (
                <span className="text-amber-300">Offline reference rates in use (live feed unreachable).</span>
              )}
            </p>
            <p className="mt-1 text-xs text-slate-500">Each expense stores the rate on the day you entered it, so history stays stable.</p>
          </div>
          <button className="btn btn-ghost" onClick={() => void refreshRates().then(() => notify("Rates refreshed"))}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </section>

      <section className="glass fade-up p-6">
        <h2 className="text-lg font-semibold text-white">Your data, your control</h2>
        <p className="mt-1 text-sm text-slate-400">Export for spreadsheets and backups, or import from your bank&apos;s CSV (columns: date, amount, currency, category, description…).</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <a href="/api/export?format=csv" download className="btn btn-ghost"><FileSpreadsheet size={16} /> Export CSV</a>
          <a href="/api/export?format=json" download className="btn btn-ghost"><FileJson size={16} /> Backup JSON</a>
          <button className="btn btn-ghost" disabled={importing} onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> {importing ? "Importing…" : "Import CSV / JSON"}
          </button>
          <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json" className="hidden" onChange={(e) => e.target.files?.[0] && void importFile(e.target.files[0])} />
        </div>
      </section>

      <section className="glass fade-up flex flex-col gap-3 p-6 sm:flex-row sm:items-center">
        <div className="flex-1">
          <h2 className="text-lg font-semibold text-white">Sample data &amp; reset</h2>
          <p className="mt-1 text-sm text-slate-400">Explore with realistic multi-currency data, or wipe everything to start fresh.</p>
        </div>
        <button
          className="btn btn-ghost"
          onClick={() =>
            void api("/api/demo", { method: "POST" })
              .then(() => {
                notify("Sample data added");
                onChanged();
              })
              .catch((e: Error) => notify(e.message))
          }
        >
          ✨ Load sample data
        </button>
        <button
          className="btn btn-danger"
          onClick={() => {
            if (!window.confirm("Delete ALL expenses and budgets? This cannot be undone.")) return;
            void api("/api/demo", { method: "DELETE" })
              .then(() => {
                notify("All data deleted");
                onChanged();
              })
              .catch((e: Error) => notify(e.message));
          }}
        >
          Delete all data
        </button>
      </section>

      <section className="glass fade-up p-6">
        <h2 className="text-lg font-semibold text-white">Take Finora with you</h2>
        <p className="mt-1 text-sm text-slate-400">Install as an app on your phone or desktop, or download the full source code and run it yourself.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            className="btn btn-ghost"
            onClick={() => {
              if (install) void install.prompt();
              else notify("Use your browser menu → “Install app” / “Add to Home Screen”");
            }}
          >
            <MonitorSmartphone size={16} /> Install app
          </button>
          <a href="/finora-source.zip" download className="btn btn-primary"><Download size={16} /> Download source code (.zip)</a>
        </div>
      </section>
    </div>
  );
}
