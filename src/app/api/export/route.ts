import { route } from "@/lib/api";
import { CATEGORY_MAP } from "@/lib/categories";
import { allExpensesAsc } from "@/lib/queries";

export const dynamic = "force-dynamic";

function csvCell(v: string | number | boolean): string {
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: Request) {
  const format = new URL(req.url).searchParams.get("format") === "json" ? "json" : "csv";
  const stamp = new Date().toISOString().slice(0, 10);
  let payload: { body: string; type: string; name: string } | null = null;

  const res = await route(async () => {
    const rows = await allExpensesAsc();
    if (format === "json") {
      payload = {
        type: "application/json",
        name: `finora-backup-${stamp}.json`,
        body: JSON.stringify(
          {
            app: "finora",
            exportedAt: new Date().toISOString(),
            expenses: rows.map((r) => ({
              date: r.date,
              amount: Number(r.amount),
              currency: r.currency,
              category: r.category,
              description: r.description,
              merchant: r.merchant,
              paymentMethod: r.paymentMethod,
              isRecurring: r.isRecurring,
              notes: r.notes,
            })),
          },
          null,
          2,
        ),
      };
    } else {
      const header = "date,amount,currency,category,description,merchant,payment_method,recurring,notes";
      const lines = rows.map((r) =>
        [
          r.date,
          Number(r.amount),
          r.currency,
          CATEGORY_MAP[r.category]?.label ?? r.category,
          r.description,
          r.merchant,
          r.paymentMethod,
          r.isRecurring ? "yes" : "no",
          r.notes,
        ]
          .map(csvCell)
          .join(","),
      );
      payload = {
        type: "text/csv; charset=utf-8",
        name: `finora-expenses-${stamp}.csv`,
        body: [header, ...lines].join("\n"),
      };
    }
    return { ok: true };
  });

  if (!res.ok || !payload) return res;
  const p = payload as { body: string; type: string; name: string };
  return new Response(p.body, {
    headers: {
      "Content-Type": p.type,
      "Content-Disposition": `attachment; filename="${p.name}"`,
      "Cache-Control": "no-store",
    },
  });
}
