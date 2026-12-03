import { db } from "@/db";
import { expenses } from "@/db/schema";
import { HttpError, readJson, route } from "@/lib/api";
import { getRates } from "@/lib/rates";
import { listExpenses, toDTO } from "@/lib/queries";
import { expenseInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const month = p.get("month");
  return route(() =>
    listExpenses({
      month: month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : undefined,
      q: p.get("q") ?? undefined,
      category: p.get("category") || undefined,
      limit: Number(p.get("limit")) || undefined,
    }),
  );
}

export async function POST(req: Request) {
  return route(async () => {
    const input = expenseInput.parse(await readJson(req));
    const { rates } = await getRates();
    const rate = rates[input.currency];
    if (!rate) throw new HttpError(400, `Unsupported currency: ${input.currency}`);
    const [row] = await db
      .insert(expenses)
      .values({
        ...input,
        amount: String(input.amount),
        amountUsd: String(input.amount / rate),
      })
      .returning();
    return toDTO(row, 1);
  });
}
