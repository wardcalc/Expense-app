import { db } from "@/db";
import { expenses } from "@/db/schema";
import { HttpError, readJson, route } from "@/lib/api";
import { CATEGORIES, PAYMENT_METHODS } from "@/lib/categories";
import { getRates } from "@/lib/rates";
import { expenseInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

function matchCategory(raw: string): string {
  const v = raw.trim().toLowerCase();
  const hit = CATEGORIES.find((c) => c.id === v || c.label.toLowerCase() === v);
  return hit?.id ?? "other";
}

function matchPayment(raw: string): string {
  const v = raw.trim().toLowerCase();
  return PAYMENT_METHODS.find((p) => p.id === v || p.label.toLowerCase() === v)?.id ?? "card";
}

export async function POST(req: Request) {
  return route(async () => {
    const body = (await readJson(req)) as { format?: string; content?: string };
    if (!body.content || typeof body.content !== "string") throw new HttpError(400, "No file content");
    if (body.content.length > 5_000_000) throw new HttpError(413, "File too large");

    const candidates: Record<string, unknown>[] = [];
    if (body.format === "json") {
      let parsed: unknown;
      try {
        parsed = JSON.parse(body.content);
      } catch {
        throw new HttpError(400, "That is not valid JSON");
      }
      const list = Array.isArray(parsed) ? parsed : (parsed as { expenses?: unknown }).expenses;
      if (!Array.isArray(list)) throw new HttpError(400, "JSON must contain an 'expenses' array");
      for (const r of list as Record<string, unknown>[]) {
        candidates.push({ ...r, category: matchCategory(String(r.category ?? "")), paymentMethod: matchPayment(String(r.paymentMethod ?? "")) });
      }
    } else {
      const rows = parseCsv(body.content);
      if (rows.length < 2) throw new HttpError(400, "CSV needs a header row and at least one expense");
      const head = rows[0].map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
      const idx = (...names: string[]) => head.findIndex((h) => names.includes(h));
      const iDate = idx("date");
      const iAmount = idx("amount");
      const iCur = idx("currency", "cur");
      if (iDate < 0 || iAmount < 0) throw new HttpError(400, "CSV must have at least 'date' and 'amount' columns");
      const iCat = idx("category");
      const iDesc = idx("description", "title", "name");
      const iMer = idx("merchant", "vendor", "payee");
      const iPay = idx("payment_method", "payment", "method");
      const iRec = idx("recurring", "is_recurring");
      const iNotes = idx("notes", "note");
      for (const r of rows.slice(1)) {
        candidates.push({
          date: (r[iDate] ?? "").trim(),
          amount: (r[iAmount] ?? "").replace(/[^0-9.\-]/g, ""),
          currency: iCur >= 0 ? (r[iCur] ?? "").trim() || "USD" : "USD",
          category: iCat >= 0 ? matchCategory(r[iCat] ?? "") : "other",
          description: iDesc >= 0 ? r[iDesc] ?? "" : "",
          merchant: iMer >= 0 ? r[iMer] ?? "" : "",
          paymentMethod: iPay >= 0 ? matchPayment(r[iPay] ?? "") : "card",
          isRecurring: iRec >= 0 ? /^(yes|true|1|y)$/i.test((r[iRec] ?? "").trim()) : false,
          notes: iNotes >= 0 ? r[iNotes] ?? "" : "",
        });
      }
    }

    const { rates } = await getRates();
    const valid: (typeof expenses.$inferInsert)[] = [];
    let skipped = 0;
    for (const c of candidates.slice(0, 5000)) {
      const parsed = expenseInput.safeParse(c);
      if (!parsed.success || !rates[parsed.data.currency]) {
        skipped++;
        continue;
      }
      const d = parsed.data;
      valid.push({ ...d, amount: String(d.amount), amountUsd: String(d.amount / rates[d.currency]) });
    }
    for (let i = 0; i < valid.length; i += 500) {
      await db.insert(expenses).values(valid.slice(i, i + 500));
    }
    return { imported: valid.length, skipped };
  });
}
