"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CURRENCY_CODES, POPULAR_CURRENCIES, currencyName, currencySymbol } from "@/lib/currencies";

export default function CurrencySelect({
  value,
  onChange,
  id,
}: {
  value: string;
  onChange: (code: string) => void;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) {
      const rest = CURRENCY_CODES.filter((c) => !POPULAR_CURRENCIES.includes(c));
      return { popular: POPULAR_CURRENCIES, rest };
    }
    const hits = CURRENCY_CODES.filter(
      (c) => c.toLowerCase().includes(s) || currencyName(c).toLowerCase().includes(s),
    );
    return { popular: [] as string[], rest: hits };
  }, [q]);

  const row = (code: string) => (
    <button
      type="button"
      key={code}
      onClick={() => {
        onChange(code);
        setOpen(false);
        setQ("");
      }}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10 ${
        code === value ? "bg-emerald-400/10" : ""
      }`}
    >
      <span className="w-12 font-mono text-xs font-semibold text-emerald-300">{code}</span>
      <span className="flex-1 truncate text-slate-200">{currencyName(code)}</span>
      <span className="text-xs text-slate-500">{currencySymbol(code)}</span>
      {code === value && <Check size={14} className="text-emerald-300" />}
    </button>
  );

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        id={id}
        onClick={() => setOpen((o) => !o)}
        className="input flex items-center justify-between gap-2 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="truncate">
          <span className="font-mono font-semibold text-emerald-300">{value}</span>
          <span className="ml-2 hidden text-slate-400 sm:inline">{currencyName(value)}</span>
        </span>
        <ChevronDown size={16} className="shrink-0 text-slate-400" />
      </button>
      {open && (
        <div className="pop absolute left-0 z-50 mt-2 w-[min(22rem,88vw)] overflow-hidden rounded-2xl border border-white/10 bg-[#0c1120] shadow-2xl">
          <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
            <Search size={15} className="text-slate-500" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search 160+ currencies…"
              className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
            />
          </div>
          <div className="max-h-72 overflow-y-auto p-1.5">
            {list.popular.length > 0 && (
              <>
                <div className="px-3 pb-1 pt-2 text-[0.65rem] font-semibold uppercase tracking-widest text-slate-500">Popular</div>
                {list.popular.map(row)}
                <div className="px-3 pb-1 pt-3 text-[0.65rem] font-semibold uppercase tracking-widest text-slate-500">All currencies</div>
              </>
            )}
            {list.rest.map(row)}
            {list.popular.length + list.rest.length === 0 && (
              <div className="px-3 py-6 text-center text-sm text-slate-500">No currency found</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
