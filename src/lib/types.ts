import type { buildSummary } from "./queries";

export interface ExpenseDTO {
  id: string;
  amount: number;
  currency: string;
  amountBase: number;
  category: string;
  description: string;
  merchant: string;
  paymentMethod: string;
  notes: string;
  isRecurring: boolean;
  date: string;
}

export interface SettingsDTO {
  baseCurrency: string;
  monthlyIncome: number | null;
  incomeCurrency: string;
  savingsGoalPct: number;
}

export interface RatesInfo {
  rates: Record<string, number>;
  source: "live" | "fallback";
  updatedAt: string;
}

export type Summary = Awaited<ReturnType<typeof buildSummary>>;
