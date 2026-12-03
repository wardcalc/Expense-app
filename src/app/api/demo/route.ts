import { db } from "@/db";
import { budgets, expenses, settings } from "@/db/schema";
import { route } from "@/lib/api";
import { getRates } from "@/lib/rates";
import { getSettings } from "@/lib/queries";
import { eq, isNull } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Row = typeof expenses.$inferInsert;

export async function POST() {
  return route(async () => {
    const { rates } = await getRates();
    const now = new Date();
    const today = now.getUTCDate();
    let seed = 20240607;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const between = (a: number, b: number) => Math.round((a + rnd() * (b - a)) * 100) / 100;

    const rows: Row[] = [];
    const add = (
      offset: number,
      day: number,
      amount: number,
      currency: string,
      category: string,
      description: string,
      merchant: string,
      opts: { recurring?: boolean; payment?: string } = {},
    ) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
      const dim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
      if (offset === 0 && day > today) return; // never create future-dated demo entries
      const dd = Math.min(day, dim);
      const date = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
      rows.push({
        amount: String(amount),
        currency,
        amountUsd: String(amount / (rates[currency] ?? 1)),
        category,
        description,
        merchant,
        paymentMethod: opts.payment ?? "card",
        notes: "",
        isRecurring: opts.recurring ?? false,
        date,
      });
    };

    for (let offset = 0; offset < 3; offset++) {
      add(offset, 1, 1450, "USD", "housing", "Monthly rent", "Maple Residences", { recurring: true, payment: "bank" });
      add(offset, 3, between(70, 105), "USD", "utilities", "Electricity", "City Power", { recurring: true });
      add(offset, 4, 59.99, "USD", "utilities", "Fibre internet", "Comcast", { recurring: true });
      add(offset, 5, 15.49, "USD", "subscriptions", "Netflix", "Netflix", { recurring: true });
      add(offset, 5, 10.99, "USD", "subscriptions", "Spotify", "Spotify", { recurring: true });
      add(offset, 6, 14.99, "USD", "subscriptions", "Cloud storage", "Google One", { recurring: true });
      add(offset, 6, 22.99, "USD", "subscriptions", "News + magazines", "Apple", { recurring: true });
      add(offset, 7, 49, "USD", "health", "Gym membership", "Equinox", { recurring: true });
      for (let w = 0; w < 4; w++) {
        add(offset, 2 + w * 7, between(68, 125), "USD", "groceries", "Weekly groceries", w % 2 ? "Trader Joe's" : "Whole Foods");
      }
      const coffees = offset === 0 ? 11 : 6;
      for (let i = 0; i < coffees; i++) {
        add(offset, 2 + Math.floor(i * 2.4), between(4.5, 6.8), "USD", "dining", "Latte", "Starbucks");
      }
      const dinners = offset === 0 ? 7 : 4;
      for (let i = 0; i < dinners; i++) {
        add(offset, 4 + i * 4, between(28, 85), "USD", "dining", "Dinner out", ["Nobu", "Chipotle", "Sushi Zen", "Olive Garden"][i % 4], { payment: "card" });
      }
      for (let i = 0; i < 3; i++) add(offset, 3 + i * 9, between(42, 61), "USD", "transport", "Fuel", "Shell");
      for (let i = 0; i < (offset === 0 ? 6 : 3); i++) add(offset, 5 + i * 4, between(11, 28), "USD", "transport", "Ride", "Uber");
      for (let i = 0; i < (offset === 0 ? 7 : 3); i++) add(offset, 3 + i * 4, between(14, 135), "USD", "shopping", "Online order", "Amazon");
      add(offset, 12, between(28, 52), "USD", "entertainment", "Cinema night", "AMC");
      add(offset, 17, between(18, 40), "USD", "health", "Pharmacy", "CVS");
      add(offset, 21, between(30, 70), "USD", "personal", "Haircut", "Barber & Co", { payment: "cash" });
    }

    // Travel-in-multiple-currencies sample
    add(1, 10, 420, "EUR", "travel", "Hotel in Paris (3 nights)", "Hôtel Lumière");
    add(1, 11, 64.5, "EUR", "dining", "Bistro dinner", "Le Petit Zinc");
    add(1, 12, 36, "EUR", "transport", "Metro pass", "RATP", { payment: "cash" });
    add(1, 18, 9800, "JPY", "dining", "Ramen & izakaya", "Ichiran", { payment: "cash" });
    add(2, 20, 2450, "INR", "family", "Gift for parents", "Fabindia", { payment: "wallet" });
    add(0, 2, 38, "GBP", "shopping", "Books", "Waterstones");
    add(0, 3, 520, "AED", "travel", "Desert safari", "Arabian Adventures");

    await db.insert(expenses).values(rows);

    const cfg = await getSettings();
    await db.update(settings).set({ monthlyIncome: "5200", incomeCurrency: "USD" }).where(isNull(settings.monthlyIncome));
    const existing = await db.select().from(budgets);
    if (existing.length === 0) {
      const defaults: [string, number][] = [
        ["housing", 1500], ["groceries", 420], ["dining", 180], ["shopping", 200],
        ["transport", 260], ["subscriptions", 60], ["entertainment", 100],
      ];
      await db.insert(budgets).values(defaults.map(([category, amount]) => ({ category, amount: String(amount), currency: "USD" })));
    }
    void cfg;
    return { inserted: rows.length };
  });
}

export async function DELETE() {
  return route(async () => {
    await db.delete(expenses);
    await db.delete(budgets);
    await db.update(settings).set({ monthlyIncome: null }).where(eq(settings.id, 1));
    return { ok: true };
  });
}
