"use client";

import { useState } from "react";

export interface Slice {
  label: string;
  value: number;
  color: string;
}

export function Donut({
  data,
  size = 200,
  thickness = 22,
  centerTop,
  centerBottom,
}: {
  data: Slice[];
  size?: number;
  thickness?: number;
  centerTop?: string;
  centerBottom?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const gap = data.length > 1 ? 3 : 0;
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={thickness} />
        {total > 0 &&
          data.map((d, i) => {
            const len = (d.value / total) * c;
            const el = (
              <circle
                key={d.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={d.color}
                strokeWidth={hover === i ? thickness + 4 : thickness}
                strokeDasharray={`${Math.max(len - gap, 0.5)} ${c - Math.max(len - gap, 0.5)}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
                style={{ transition: "stroke-width .15s", cursor: "pointer" }}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              >
                <title>{d.label}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[0.7rem] uppercase tracking-widest text-slate-400">
          {hover !== null ? data[hover].label : centerTop}
        </span>
        <span className="mt-0.5 px-6 text-xl font-semibold leading-tight text-white">
          {hover !== null && total > 0 ? `${Math.round((data[hover].value / total) * 100)}%` : centerBottom}
        </span>
      </div>
    </div>
  );
}

export interface BarItem {
  label: string;
  value: number;
  tooltip: string;
  active?: boolean;
  showLabel?: boolean;
}

export function Bars({
  items,
  height = 160,
  color = "#34d399",
  activeColor = "#818cf8",
}: {
  items: BarItem[];
  height?: number;
  color?: string;
  activeColor?: string;
}) {
  const max = Math.max(...items.map((i) => i.value), 0);
  return (
    <div>
      <div className="flex items-end gap-[3px]" style={{ height }}>
        {items.map((it, i) => {
          const h = max > 0 ? Math.max((it.value / max) * 100, it.value > 0 ? 3 : 0) : 0;
          return (
            <div key={i} className="group relative flex h-full flex-1 items-end" title={it.tooltip}>
              <div
                className="w-full rounded-t-md transition-all duration-300 group-hover:brightness-125"
                style={{
                  height: `${h}%`,
                  background: `linear-gradient(180deg, ${it.active ? activeColor : color}, ${it.active ? activeColor : color}55)`,
                  minHeight: it.value > 0 ? 3 : 0,
                }}
              />
              {it.value === 0 && <div className="h-[2px] w-full rounded bg-white/10" />}
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-[3px] text-[0.65rem] text-slate-500">
        {items.map((it, i) => (
          <div key={i} className="flex-1 text-center">
            {it.showLabel === false ? "" : it.label}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ScoreRing({ score, grade }: { score: number | null; grade: string }) {
  const size = 150;
  const t = 12;
  const r = (size - t) / 2;
  const c = 2 * Math.PI * r;
  const val = score ?? 0;
  const color = val >= 85 ? "#34d399" : val >= 70 ? "#a3e635" : val >= 50 ? "#fbbf24" : "#fb7185";
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={t} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={t}
          strokeLinecap="round"
          strokeDasharray={`${(val / 100) * c} ${c}`}
          style={{ transition: "stroke-dasharray .8s ease", filter: `drop-shadow(0 0 8px ${color}88)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold text-white">{score ?? "—"}</span>
        <span className="text-xs font-medium" style={{ color }}>
          {grade}
        </span>
      </div>
    </div>
  );
}
