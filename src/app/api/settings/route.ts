import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { HttpError, readJson, route } from "@/lib/api";
import { getSettings } from "@/lib/queries";
import { getRates } from "@/lib/rates";
import { settingsInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  return route(() => getSettings());
}

export async function PUT(req: Request) {
  return route(async () => {
    const input = settingsInput.parse(await readJson(req));
    const current = await getSettings();
    const { rates } = await getRates();
    const nextBase = input.baseCurrency ?? current.baseCurrency;
    if (!rates[nextBase]) throw new HttpError(400, `Unsupported currency: ${nextBase}`);

    const patch: Partial<typeof settings.$inferInsert> = { baseCurrency: nextBase };
    if (input.monthlyIncome !== undefined) {
      if (input.monthlyIncome === null || input.monthlyIncome === 0) {
        patch.monthlyIncome = null;
      } else {
        patch.monthlyIncome = String(input.monthlyIncome);
        patch.incomeCurrency = nextBase;
      }
    }
    if (input.savingsGoalPct !== undefined) patch.savingsGoalPct = input.savingsGoalPct;
    await db.update(settings).set(patch).where(eq(settings.id, 1));
    return getSettings();
  });
}
