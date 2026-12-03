import { z } from "zod";
import { CATEGORY_MAP, PAYMENT_METHODS } from "./categories";
import { isValidDate } from "./format";

const code = z
  .string()
  .trim()
  .length(3, "Currency must be a 3-letter code")
  .transform((s) => s.toUpperCase());

export const expenseInput = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0").max(1e13, "Amount too large"),
  currency: code,
  category: z.string().refine((c) => CATEGORY_MAP[c] !== undefined, "Unknown category"),
  description: z.string().trim().max(200).default(""),
  merchant: z.string().trim().max(120).default(""),
  paymentMethod: z
    .string()
    .refine((p) => PAYMENT_METHODS.some((m) => m.id === p), "Unknown payment method")
    .default("card"),
  notes: z.string().trim().max(1000).default(""),
  isRecurring: z.boolean().default(false),
  date: z.string().refine(isValidDate, "Invalid date"),
});

export type ExpenseInput = z.infer<typeof expenseInput>;

export const settingsInput = z.object({
  baseCurrency: code.optional(),
  monthlyIncome: z.coerce.number().min(0).max(1e13).nullable().optional(),
  savingsGoalPct: z.coerce.number().int().min(0).max(90).optional(),
});

export const budgetsInput = z.object({
  items: z
    .array(
      z.object({
        category: z.string().refine((c) => CATEGORY_MAP[c] !== undefined, "Unknown category"),
        amount: z.coerce.number().min(0).max(1e13),
      }),
    )
    .max(50),
});
