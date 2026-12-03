import { getRates } from "@/lib/rates";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const force = new URL(req.url).searchParams.get("refresh") === "1";
  const data = await getRates(force);
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}
