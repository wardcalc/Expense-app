"use client";

import { AlertOctagon, AlertTriangle, CheckCircle2, Lightbulb, Sparkles } from "lucide-react";
import { categoryOf } from "@/lib/categories";
import { formatMoney, monthLabel } from "@/lib/format";
import type { Insight, Severity } from "@/lib/insights";
import type { Summary } from "@/lib/types";
import { ScoreRing } from "./charts";

const STYLE: Record<Severity, { ring: string; chip: string; label: string; icon: typeof Lightbulb }> = {
  critical: { ring: "border-rose-400/30 bg-rose-400/[0.06]", chip: "bg-rose-400/15 text-rose-300", label: "Fix now", icon: AlertOctagon },
  warning: { ring: "border-amber-400/30 bg-amber-400/[0.05]", chip: "bg-amber-400/15 text-amber-300", label: "Improve", icon: AlertTriangle },
  tip: { ring: "border-sky-400/25 bg-sky-400/[0.05]", chip: "bg-sky-400/15 text-sky-300", label: "Tip", icon: Lightbulb },
  positive: { ring: "border-emerald-400/30 bg-emerald-400/[0.06]", chip: "bg-emerald-400/15 text-emerald-300", label: "Win", icon: CheckCircle2 },
};

export function InsightCard({ insight, base, compact = false }: { insight: Insight; base: string; compact?: boolean }) {
  const s = STYLE[insight.severity];
  const Icon = s.icon;
  const cat = insight.category ? categoryOf(insight.category) : null;
  return (
    <article className={`rounded-2xl border p-4 ${s.ring}`}>
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${s.chip}`}>
          <Icon size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider ${s.chip}`}>{s.label}</span>
            {cat && <span className="text-xs text-slate-500">{cat.emoji} {cat.label}</span>}
            {insight.saving && insight.saving > 0 && insight.severity !== "positive" ? (
              <span className="ml-auto text-xs font-semibold text-emerald-300">
                save ≈ {formatMoney(insight.saving, base, { maximumFractionDigits: 0 })}/mo
              </span>
            ) : null}
          </div>
          <h4 className="mt-1.5 text-sm font-semibold leading-snug text-white">{insight.title}</h4>
          {!compact && <p className="mt-1 text-sm text-slate-400">{insight.detail}</p>}
          <p className={`${compact ? "mt-1 text-xs" : "mt-2 text-sm"} text-slate-300`}>
            <span className="font-semibold text-emerald-300">Do this → </span>
            {insight.action}
          </p>
        </div>
      </div>
    </article>
  );
}

export default function InsightsView({ summary }: { summary: Summary }) {
  const { insights, base, totals } = summary;
  const income = summary.settings.income;
  const fmt = (n: number) => formatMoney(n, base, { maximumFractionDigits: 0 });
  const groups: Severity[] = ["critical", "warning", "tip", "positive"];
  const titles: Record<Severity, string> = {
    critical: "Needs attention",
    warning: "Worth improving",
    tip: "Smart tips",
    positive: "What you are doing well",
  };
  const ref = income ?? totals.spent;
  const needsPct = ref > 0 ? (totals.needs / ref) * 100 : 0;
  const wantsPct = ref > 0 ? (totals.wants / ref) * 100 : 0;
  const leftPct = income ? Math.max(0, 100 - needsPct - wantsPct) : 0;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="glass fade-up flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left lg:col-span-2">
          <ScoreRing score={insights.score} grade={insights.grade} />
          <div className="flex-1">
            <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300 sm:justify-start">
              <Sparkles size={14} /> Money health · {monthLabel(summary.month)}
            </div>
            <h2 className="mt-2 text-xl font-semibold text-white">
              {insights.potentialSavings > 0
                ? `You could save about ${fmt(insights.potentialSavings)} every month`
                : insights.score === null
                  ? "Add expenses to get your score"
                  : "Your spending looks well managed"}
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Score blends budget discipline, category benchmarks, month-over-month trends and your savings rate.
              {!income && " Add your monthly income in Settings for sharper, income-based advice."}
            </p>
          </div>
        </section>

        <section className="glass fade-up p-6">
          <h3 className="text-sm font-semibold text-slate-200">Needs · Wants · Savings</h3>
          <p className="mt-1 text-xs text-slate-500">{income ? "Share of income (50 / 30 / 20 guideline)" : "Share of spending"}</p>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-white/10">
            <div className="bg-indigo-400" style={{ width: `${Math.min(needsPct, 100)}%` }} />
            <div className="bg-fuchsia-400" style={{ width: `${Math.min(wantsPct, 100 - Math.min(needsPct, 100))}%` }} />
            {income && <div className="bg-emerald-400" style={{ width: `${leftPct}%` }} />}
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            <li className="flex justify-between"><span className="text-indigo-300">● Needs {Math.round(needsPct)}%</span><span className="text-slate-400">{fmt(totals.needs)}</span></li>
            <li className="flex justify-between"><span className="text-fuchsia-300">● Wants {Math.round(wantsPct)}%</span><span className="text-slate-400">{fmt(totals.wants)}</span></li>
            {income && (
              <li className="flex justify-between"><span className="text-emerald-300">● Left over {Math.round(leftPct)}%</span><span className="text-slate-400">{fmt(Math.max(0, income - totals.spent))}</span></li>
            )}
          </ul>
        </section>
      </div>

      {groups.map((g) => {
        const list = insights.items.filter((i) => i.severity === g);
        if (!list.length) return null;
        return (
          <section key={g} className="fade-up">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
              {titles[g]} <span className="text-slate-600">· {list.length}</span>
            </h3>
            <div className="grid gap-3 lg:grid-cols-2">
              {list.map((i) => (
                <InsightCard key={i.id} insight={i} base={base} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
