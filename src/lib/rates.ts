import { FALLBACK_RATES } from "./currencies";

export interface RatesState {
  rates: Record<string, number>;
  source: "live" | "fallback";
  updatedAt: string;
}

const LIVE_TTL = 6 * 60 * 60 * 1000;
const RETRY_TTL = 10 * 60 * 1000;

let cache: (RatesState & { fetchedAt: number }) | null = null;

export async function getRates(force = false): Promise<RatesState> {
  const now = Date.now();
  if (!force && cache) {
    const ttl = cache.source === "live" ? LIVE_TTL : RETRY_TTL;
    if (now - cache.fetchedAt < ttl) return cache;
  }
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`rates http ${res.status}`);
    const json = (await res.json()) as { result?: string; rates?: Record<string, number> };
    if (json.result !== "success" || !json.rates) throw new Error("bad rates payload");
    const live: Record<string, number> = {};
    for (const [k, v] of Object.entries(json.rates)) {
      if (typeof v === "number" && v > 0 && /^[A-Z]{3}$/.test(k)) live[k] = v;
    }
    cache = {
      rates: { ...FALLBACK_RATES, ...live },
      source: "live",
      updatedAt: new Date().toISOString(),
      fetchedAt: now,
    };
  } catch {
    if (cache && cache.source === "live") {
      cache = { ...cache, fetchedAt: now };
    } else {
      cache = {
        rates: FALLBACK_RATES,
        source: "fallback",
        updatedAt: new Date().toISOString(),
        fetchedAt: now,
      };
    }
  }
  return cache;
}
