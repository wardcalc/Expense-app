import { route } from "@/lib/api";
import { isValidDate, todayISO } from "@/lib/format";
import { buildSummary } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const today = url.searchParams.get("today");
  const safeToday = today && isValidDate(today) ? today : todayISO();
  const monthParam = url.searchParams.get("month");
  const month = monthParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam) ? monthParam : safeToday.slice(0, 7);
  return route(() => buildSummary(month, safeToday));
}
