import { eq } from "drizzle-orm";
import { db } from "@/db";
import { expenses } from "@/db/schema";
import { HttpError, readJson, route } from "@/lib/api";
import { getRates } from "@/lib/rates";
import { toDTO } from "@/lib/queries";
import { expenseInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return route(async () => {
    if (!UUID.test(id)) throw new HttpError(404, "Expense not found");
    const input = expenseInput.parse(await readJson(req));
    const { rates } = await getRates();
    const rate = rates[input.currency];
    if (!rate) throw new HttpError(400, `Unsupported currency: ${input.currency}`);
    const [row] = await db
      .update(expenses)
      .set({ ...input, amount: String(input.amount), amountUsd: String(input.amount / rate) })
      .where(eq(expenses.id, id))
      .returning();
    if (!row) throw new HttpError(404, "Expense not found");
    return toDTO(row, 1);
  });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return route(async () => {
    if (!UUID.test(id)) throw new HttpError(404, "Expense not found");
    await db.delete(expenses).where(eq(expenses.id, id));
    return { ok: true };
  });
}
