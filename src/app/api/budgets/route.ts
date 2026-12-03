import { eq } from "drizzle-orm";
import { db } from "@/db";
import { budgets } from "@/db/schema";
import { readJson, route } from "@/lib/api";
import { getSettings } from "@/lib/queries";
import { budgetsInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PUT(req: Request) {
  return route(async () => {
    const { items } = budgetsInput.parse(await readJson(req));
    const { baseCurrency } = await getSettings();
    for (const item of items) {
      if (item.amount <= 0) {
        await db.delete(budgets).where(eq(budgets.category, item.category));
      } else {
        await db
          .insert(budgets)
          .values({ category: item.category, amount: String(item.amount), currency: baseCurrency })
          .onConflictDoUpdate({
            target: budgets.category,
            set: { amount: String(item.amount), currency: baseCurrency },
          });
      }
    }
    return { ok: true };
  });
}
