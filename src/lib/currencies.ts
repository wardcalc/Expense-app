// Approximate offline fallback rates (units of currency per 1 USD).
// Live rates are fetched on the server and override these when available.
export const FALLBACK_RATES: Record<string, number> = {
  USD: 1, EUR: 0.92, GBP: 0.79, JPY: 150, CNY: 7.2, INR: 84, AUD: 1.52, CAD: 1.37, CHF: 0.88,
  HKD: 7.8, SGD: 1.34, SEK: 10.5, NOK: 10.7, DKK: 6.9, NZD: 1.65, KRW: 1380, MXN: 18.5, BRL: 5.5,
  RUB: 92, ZAR: 18, TRY: 34, AED: 3.6725, SAR: 3.75, THB: 35, IDR: 15800, MYR: 4.5, PHP: 57,
  VND: 25000, PLN: 4.0, CZK: 23.5, HUF: 370, ILS: 3.7, EGP: 49, NGN: 1600, KES: 129, PKR: 278,
  BDT: 120, LKR: 300, NPR: 134, AFN: 70, ALL: 93, AMD: 387, ANG: 1.79, AOA: 912, ARS: 1000,
  AWG: 1.79, AZN: 1.7, BAM: 1.8, BBD: 2, BGN: 1.8, BHD: 0.376, BIF: 2900, BMD: 1, BND: 1.34,
  BOB: 6.91, BSD: 1, BTN: 84, BWP: 13.5, BYN: 3.27, BZD: 2, CDF: 2850, CLP: 950, COP: 4200,
  CRC: 515, CUP: 24, CVE: 101, DJF: 177.7, DOP: 60, DZD: 134, ERN: 15, ETB: 120, FJD: 2.25,
  FKP: 0.79, GEL: 2.7, GHS: 15, GIP: 0.79, GMD: 70, GNF: 8600, GTQ: 7.7, GYD: 209, HNL: 25,
  HTG: 131, IQD: 1310, IRR: 42000, ISK: 138, JMD: 157, JOD: 0.709, KGS: 86, KHR: 4050, KMF: 450,
  KPW: 900, KWD: 0.307, KYD: 0.83, KZT: 480, LAK: 21900, LBP: 89500, LRD: 190, LSL: 18, LYD: 4.8,
  MAD: 9.9, MDL: 17.8, MGA: 4600, MKD: 56.6, MMK: 2100, MNT: 3400, MOP: 8.04, MRU: 40, MUR: 46,
  MVR: 15.4, MWK: 1730, MZN: 63.9, NAD: 18, NIO: 36.8, OMR: 0.385, PAB: 1, PEN: 3.75, PGK: 4,
  PYG: 7800, QAR: 3.64, RON: 4.6, RSD: 108, RWF: 1350, SBD: 8.4, SCR: 13.5, SDG: 600, SHP: 0.79,
  SLE: 22.7, SOS: 571, SRD: 33, SSP: 4500, STN: 22.5, SVC: 8.75, SYP: 13000, SZL: 18, TJS: 10.6,
  TMT: 3.5, TND: 3.1, TOP: 2.37, TTD: 6.78, TWD: 32, TZS: 2700, UAH: 41, UGX: 3700, UYU: 41,
  UZS: 12800, VES: 40, VUV: 119, WST: 2.8, XAF: 603, XCD: 2.7, XOF: 603, XPF: 110, YER: 250,
  ZMW: 27, ZWG: 13.5,
};

export const CURRENCY_CODES: string[] = Object.keys(FALLBACK_RATES).sort();

export const POPULAR_CURRENCIES = [
  "USD", "EUR", "GBP", "INR", "JPY", "CNY", "AUD", "CAD", "CHF", "AED", "SGD", "BRL", "MXN", "ZAR",
];

const nameCache = new Map<string, string>();
let displayNames: Intl.DisplayNames | null | undefined;

export function currencyName(code: string): string {
  const hit = nameCache.get(code);
  if (hit) return hit;
  if (displayNames === undefined) {
    try {
      displayNames = new Intl.DisplayNames(["en"], { type: "currency" });
    } catch {
      displayNames = null;
    }
  }
  let name = code;
  try {
    name = displayNames?.of(code) ?? code;
  } catch {
    name = code;
  }
  nameCache.set(code, name);
  return name;
}

export function currencySymbol(code: string): string {
  try {
    const part = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    })
      .formatToParts(0)
      .find((p) => p.type === "currency");
    return part?.value ?? code;
  } catch {
    return code;
  }
}

export function convert(
  amount: number,
  from: string,
  to: string,
  rates: Record<string, number>,
): number {
  const f = rates[from] ?? 1;
  const t = rates[to] ?? 1;
  return (amount / f) * t;
}
