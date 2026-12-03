"use client";

import { Repeat, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CATEGORIES, PAYMENT_METHODS } from "@/lib/categories";
import { api } from "@/lib/client";
import { convert, currencySymbol } from "@/lib/currencies";
import { formatMoney, todayISO } from "@/lib/format";
import type { ExpenseDTO } from "@/lib/types";
import CurrencySelect from "./CurrencySelect";

export default function ExpenseForm({
  expense,
  base,
  rates,
  onClose,
  onSaved,
}: {
  expense: ExpenseDTO | null;
  base: string;
  rates: Record<string, number> | null;
  onClose: () => void;
  onSaved: (message: string, keepOpen: boolean) => void;
}) {
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [currency, setCurrency] = useState(() => {
    if (expense) return expense.currency;
    try {
      return localStorage.getItem("finora.currency") || base;
    } catch {
      return base;
    }
  });
  const [category, setCategory] = useState(expense?.category ?? "groceries");
  const [date, setDate] = useState(expense?.date ?? todayISO());
  const [description, setDescription] = useState(expense?.description ?? "");
  const [merchant, setMerchant] = useState(expense?.merchant ?? "");
  const [payment, setPayment] = useState(expense?.paymentMethod ?? "card");
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [recurring, setRecurring] = useState(expense?.isRecurring ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    amountRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const num = Number(amount);
  const preview =
    rates && num > 0 && currency !== base ? formatMoney(convert(num, currency, base, rates), base) : null;

  async function submit(keepOpen: boolean) {
    setError(null);
    if (!(num > 0)) {
      setError("Enter an amount greater than 0");
      amountRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      const body = JSON.stringify({
        amount: num,
        currency,
        category,
        date,
        description,
        merchant,
        paymentMethod: payment,
        notes,
        isRecurring: recurring,
      });
      if (expense) await api(`/api/expenses/${expense.id}`, { method: "PUT", body });
      else await api("/api/expenses", { method: "POST", body });
      try {
        localStorage.setItem("finora.currency", currency);
      } catch {}
      onSaved(expense ? "Expense updated" : "Expense added", keepOpen && !expense);
      if (keepOpen && !expense) {
        setAmount("");
        setDescription("");
        setMerchant("");
        setNotes("");
        amountRef.current?.focus();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(false);
        }}
        className="pop glass max-h-[94vh] w-full max-w-xl overflow-y-auto rounded-b-none !bg-[#0b101d] p-5 sm:rounded-b-[1.25rem] sm:p-7"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{expense ? "Edit expense" : "Add expense"}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-5 gap-3">
          <div className="col-span-3">
            <label className="label" htmlFor="amount">Amount</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">{currencySymbol(currency)}</span>
              <input
                id="amount"
                ref={amountRef}
                inputMode="decimal"
                type="number"
                step="any"
                min="0"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input !pl-9 text-lg font-semibold"
              />
            </div>
          </div>
          <div className="col-span-2">
            <label className="label" htmlFor="currency">Currency</label>
            <CurrencySelect id="currency" value={currency} onChange={setCurrency} />
          </div>
        </div>
        {preview && (
          <p className="mt-2 text-xs text-emerald-300/90">
            ≈ {preview} <span className="text-slate-500">at today&apos;s exchange rate</span>
          </p>
        )}

        <div className="mt-5">
          <span className="label">Category</span>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {CATEGORIES.map((c) => (
              <button
                type="button"
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border px-1.5 py-2 text-center text-[0.68rem] leading-tight transition ${
                  category === c.id
                    ? "border-emerald-400/70 bg-emerald-400/10 text-white"
                    : "border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.08]"
                }`}
              >
                <span className="text-xl">{c.emoji}</span>
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="desc">Description</label>
            <input id="desc" className="input" placeholder="e.g. Weekly groceries" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
          </div>
          <div>
            <label className="label" htmlFor="merchant">Merchant</label>
            <input id="merchant" className="input" placeholder="e.g. Whole Foods" value={merchant} onChange={(e) => setMerchant(e.target.value)} maxLength={120} />
          </div>
          <div>
            <label className="label" htmlFor="date">Date</label>
            <input id="date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="pay">Paid with</label>
            <select id="pay" className="input" value={payment} onChange={(e) => setPayment(e.target.value)}>
              {PAYMENT_METHODS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3">
          <label className="label" htmlFor="notes">Notes</label>
          <input id="notes" className="input" placeholder="Optional" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
        </div>

        <button
          type="button"
          onClick={() => setRecurring((r) => !r)}
          className={`mt-4 flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
            recurring ? "border-cyan-400/50 bg-cyan-400/10 text-cyan-100" : "border-white/10 bg-white/[0.03] text-slate-400"
          }`}
        >
          <Repeat size={16} />
          <span className="flex-1">Recurring charge (subscription, rent, bills…)</span>
          <span className={`h-5 w-9 rounded-full p-0.5 transition ${recurring ? "bg-cyan-400" : "bg-white/15"}`}>
            <span className={`block h-4 w-4 rounded-full bg-white transition ${recurring ? "translate-x-4" : ""}`} />
          </span>
        </button>

        {error && <p className="mt-4 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-300" role="alert">{error}</p>}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          {!expense && (
            <button type="button" className="btn btn-ghost" disabled={saving} onClick={() => void submit(true)}>
              Save &amp; add another
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : expense ? "Save changes" : "Save expense"}
          </button>
        </div>
      </form>
    </div>
  );
}
