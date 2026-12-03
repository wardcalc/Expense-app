import { CATEGORIES, CATEGORY_MAP } from "./categories";
import { formatMoney } from "./format";

export type Severity = "critical" | "warning" | "tip" | "positive";

export interface Insight {
  id: string;
  severity: Severity;
  category?: string;
  title: string;
  detail: string;
  action: string;
  /** Estimated monthly saving in the base currency. */
  saving?: number;
}

export interface InsightTx {
  amount: number; // base currency
  currency: string;
  category: string;
  date: string;
  merchant: string;
  description: string;
  isRecurring: boolean;
}

export interface InsightInput {
  base: string;
  txs: InsightTx[];
  prev: { month: string; total: number; byCategory: Record<string, number> }[]; // most recent first
  budgets: Record<string, number>; // base currency
  income: number | null; // base currency
  savingsGoalPct: number;
  isCurrent: boolean;
  day: number;
  daysInMonth: number;
  firstWeekday: number; // 0=Sun weekday of day 1
}

export interface InsightResult {
  score: number | null;
  grade: string;
  savingsRate: number | null;
  potentialSavings: number;
  items: Insight[];
}

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const COFFEE = /coffee|cafe|café|starbucks|latte|cappuccino|espresso|chai|boba|costa|dunkin/i;
const SEV_ORDER: Record<Severity, number> = { critical: 0, warning: 1, tip: 2, positive: 3 };

export function generateInsights(inp: InsightInput): InsightResult {
  const { base, txs, prev, budgets, income, savingsGoalPct, isCurrent, day, daysInMonth, firstWeekday } = inp;
  const m = (n: number) => formatMoney(n, base, { maximumFractionDigits: 0 });
  const pct = (n: number) => `${Math.round(n)}%`;
  const items: Insight[] = [];
  const flagged = new Set<string>();

  if (txs.length === 0) {
    return {
      score: null,
      grade: "—",
      savingsRate: null,
      potentialSavings: 0,
      items: [
        {
          id: "empty",
          severity: "tip",
          title: "Log your first expense to unlock insights",
          detail: "Finora analyses your spending patterns, budgets and trends as soon as there is data.",
          action: "Tap “Add expense” — it takes 5 seconds. Press N anywhere as a shortcut.",
        },
      ],
    };
  }

  const total = sum(txs.map((t) => t.amount));
  const byCat: Record<string, { amount: number; count: number }> = {};
  for (const t of txs) {
    const e = (byCat[t.category] ??= { amount: 0, count: 0 });
    e.amount += t.amount;
    e.count += 1;
  }
  const distinctCats = Object.keys(byCat).length;

  const prevMonths = prev.filter((p) => p.total > 0).slice(0, 3);
  const prevAvgTotal = prevMonths.length ? sum(prevMonths.map((p) => p.total)) / prevMonths.length : 0;
  const prevAvgCat = (c: string) =>
    prevMonths.length ? sum(prevMonths.map((p) => p.byCategory[c] ?? 0)) / prevMonths.length : 0;

  const paceReliable = isCurrent && day >= 7;
  const projected = paceReliable ? (total / day) * daysInMonth : total;
  const daysLeft = daysInMonth - day;

  // ───────── 1. Budgets
  let budgetCount = 0;
  let budgetsOver = 0;
  for (const [cat, limit] of Object.entries(budgets)) {
    if (limit <= 0) continue;
    budgetCount++;
    const spent = byCat[cat]?.amount ?? 0;
    const label = CATEGORY_MAP[cat]?.label ?? cat;
    if (spent > limit) {
      budgetsOver++;
      flagged.add(cat);
      items.push({
        id: `budget-over-${cat}`,
        severity: "critical",
        category: cat,
        title: `${label} is ${m(spent - limit)} over budget`,
        detail: `You have spent ${m(spent)} against a ${m(limit)} budget (${pct((spent / limit) * 100)}).`,
        action: CATEGORY_MAP[cat]?.advice ?? "Review these purchases.",
        saving: spent - limit,
      });
    } else if (isCurrent && spent / limit >= 0.85) {
      flagged.add(cat);
      items.push({
        id: `budget-near-${cat}`,
        severity: "warning",
        category: cat,
        title: `${label} has used ${pct((spent / limit) * 100)} of its budget`,
        detail: `Only ${m(limit - spent)} left${daysLeft > 0 ? ` for the remaining ${daysLeft} days` : ""}.`,
        action: `Pause non-essential ${label.toLowerCase()} purchases until next month starts.`,
      });
    }
  }
  if (budgetCount === 0) {
    items.push({
      id: "no-budgets",
      severity: "tip",
      title: "Set category budgets",
      detail: "People who track against explicit limits typically overspend far less than those who only look back.",
      action: "Open Budgets and use “Suggest from my history” to create limits in one click.",
    });
  } else if (!isCurrent && budgetsOver === 0) {
    items.push({
      id: "budgets-ok",
      severity: "positive",
      title: "You stayed within every budget",
      detail: `All ${budgetCount} budgeted categories finished under their limits.`,
      action: "Consider moving a small amount of the slack into savings.",
    });
  }

  // ───────── 2. Income / savings rate
  let savingsRate: number | null = null;
  if (income && income > 0) {
    savingsRate = ((income - projected) / income) * 100;
    const target = (savingsGoalPct / 100) * income;
    if (savingsRate < 0) {
      items.push({
        id: "overspend",
        severity: "critical",
        title: isCurrent && paceReliable ? "On pace to spend more than you earn" : "Spending exceeded income",
        detail: `${isCurrent && paceReliable ? "Projected" : "Total"} spend of ${m(projected)} vs. income of ${m(income)}.`,
        action: "Cut the biggest discretionary categories first (see below) and freeze new subscriptions.",
        saving: projected - income + target,
      });
    } else if (savingsRate < savingsGoalPct) {
      items.push({
        id: "savings-gap",
        severity: "warning",
        title: `Savings rate ${pct(savingsRate)} is below your ${savingsGoalPct}% goal`,
        detail: `You need to trim about ${m(target - (income - projected))} to reach your goal.`,
        action: "Automate a transfer to savings on payday, then spend what remains.",
        saving: target - (income - projected),
      });
    } else {
      items.push({
        id: "savings-ok",
        severity: "positive",
        title: `Savings rate of ${pct(savingsRate)} beats your ${savingsGoalPct}% goal`,
        detail: `${isCurrent && paceReliable ? "On pace to keep" : "You kept"} ${m(income - projected)} this month.`,
        action: "Invest or move the surplus to a high-yield account so it works for you.",
      });
    }

    // 50/30/20 rule
    const needs = sum(CATEGORIES.filter((c) => c.group === "needs").map((c) => byCat[c.id]?.amount ?? 0));
    const wants = sum(CATEGORIES.filter((c) => c.group === "wants").map((c) => byCat[c.id]?.amount ?? 0));
    if (wants > 0.35 * income) {
      items.push({
        id: "wants-high",
        severity: "warning",
        title: `Wants take ${pct((wants / income) * 100)} of income (rule of thumb: 30%)`,
        detail: `Discretionary spend is ${m(wants)}; ${m(wants - 0.3 * income)} above the 50/30/20 guideline.`,
        action: "Pick the two wants categories you value least and halve them for 30 days.",
        saving: wants - 0.3 * income,
      });
    }
    if (needs > 0.55 * income) {
      items.push({
        id: "needs-high",
        severity: "tip",
        title: `Essentials consume ${pct((needs / income) * 100)} of income`,
        detail: "Fixed costs above ~50% leave little room to save, so small cuts must come from big bills.",
        action: "Renegotiate your largest recurring bills (rent, insurance, telecom) once a year.",
      });
    }
  }

  // ───────── 3. Benchmarks per category
  const enoughData = income ? true : distinctCats >= 3 && txs.length >= 5;
  if (enoughData) {
    const ref = income ?? total / 0.85;
    for (const c of CATEGORIES) {
      const spent = byCat[c.id]?.amount ?? 0;
      const limit = (c.benchmark / 100) * ref;
      if (flagged.has(c.id) || spent <= limit * 1.2 || spent - limit < 0.02 * ref) continue;
      flagged.add(c.id);
      const share = (spent / ref) * 100;
      items.push({
        id: `bench-${c.id}`,
        severity: spent > limit * 2 ? "critical" : "warning",
        category: c.id,
        title: `${c.label} is ${pct(share)} of ${income ? "income" : "spending"} (healthy: ≤ ${c.benchmark}%)`,
        detail: `${m(spent)} spent vs. a typical ${m(limit)} ceiling. Bringing it to the benchmark frees up ${m(spent - limit)}.`,
        action: c.advice,
        saving: spent - limit,
      });
    }
  }

  // ───────── 4. Month-over-month movement
  if (prevMonths.length) {
    for (const c of CATEGORIES) {
      const spent = byCat[c.id]?.amount ?? 0;
      const base0 = prevAvgCat(c.id);
      if (base0 <= 0) continue;
      const diff = spent - base0;
      if (!flagged.has(c.id) && spent > base0 * 1.3 && diff >= 0.03 * total) {
        flagged.add(c.id);
        items.push({
          id: `spike-${c.id}`,
          severity: "warning",
          category: c.id,
          title: `${c.label} jumped ${pct((diff / base0) * 100)} vs. your recent average`,
          detail: `${m(spent)} now vs. ~${m(base0)} per month previously.`,
          action: `Check for one-offs or lifestyle creep. ${c.advice}`,
          saving: diff,
        });
      } else if (!isCurrent && spent < base0 * 0.75 && base0 >= 0.03 * prevAvgTotal) {
        items.push({
          id: `drop-${c.id}`,
          severity: "positive",
          category: c.id,
          title: `${c.label} is down ${pct((1 - spent / base0) * 100)}`,
          detail: `Saved about ${m(base0 - spent)} compared with your recent average.`,
          action: "Lock in the gain: lower this category's budget to the new level.",
        });
      }
    }
    if (paceReliable && prevAvgTotal > 0 && projected > prevAvgTotal * 1.15) {
      items.push({
        id: "pace-high",
        severity: "warning",
        title: `Month is pacing ${pct((projected / prevAvgTotal - 1) * 100)} above your average`,
        detail: `Projected ${m(projected)} vs. typical ${m(prevAvgTotal)}.`,
        action: "Set a no-spend weekend or two to pull the month back on track.",
        saving: projected - prevAvgTotal,
      });
    } else if (!isCurrent && prevAvgTotal > 0 && total < prevAvgTotal * 0.9) {
      items.push({
        id: "month-low",
        severity: "positive",
        title: `Spending is ${pct((1 - total / prevAvgTotal) * 100)} below your recent average`,
        detail: `${m(total)} vs. ~${m(prevAvgTotal)}. Great discipline.`,
        action: "Whatever you did this month — repeat it.",
      });
    }
  }

  // ───────── 5. Behavioural patterns
  const coffeeTx = txs.filter((t) => COFFEE.test(`${t.merchant} ${t.description}`));
  if (coffeeTx.length >= 5) {
    const s = sum(coffeeTx.map((t) => t.amount));
    items.push({
      id: "coffee",
      severity: "tip",
      category: "dining",
      title: `${coffeeTx.length} coffee/café purchases cost ${m(s)}`,
      detail: `That is about ${m(s * 12)} a year at this pace.`,
      action: "Brew at home on weekdays and keep café visits as a weekend treat.",
      saving: flagged.has("dining") ? undefined : s * 0.5,
    });
  }
  const dining = byCat.dining;
  if (dining && dining.count >= 8 && !flagged.has("dining") && !coffeeTx.length) {
    items.push({
      id: "dining-freq",
      severity: "tip",
      category: "dining",
      title: `You ate out ${dining.count} times (avg ${m(dining.amount / dining.count)})`,
      detail: `Dining totals ${m(dining.amount)} this month.`,
      action: "Replace three out of ten restaurant meals with meal-prepped food.",
      saving: dining.amount * 0.3,
    });
  }
  const shopping = byCat.shopping;
  if (shopping && shopping.count >= 6 && !flagged.has("shopping")) {
    items.push({
      id: "impulse",
      severity: "tip",
      category: "shopping",
      title: `${shopping.count} separate shopping purchases`,
      detail: `Many small orders add up to ${m(shopping.amount)} and are often impulsive.`,
      action: "Use a 24-hour wait rule and consolidate orders to save on shipping and temptation.",
      saving: shopping.amount * 0.2,
    });
  }

  const recurring = txs.filter((t) => t.isRecurring || t.category === "subscriptions");
  if (recurring.length >= 3) {
    const s = sum(recurring.map((t) => t.amount));
    const ref = income ?? total / 0.85;
    if (s > 0.05 * ref && !flagged.has("subscriptions")) {
      items.push({
        id: "recurring",
        severity: "warning",
        category: "subscriptions",
        title: `${recurring.length} recurring charges total ${m(s)}`,
        detail: `Recurring costs are ${pct((s / ref) * 100)} of ${income ? "income" : "spending"}; they renew silently.`,
        action: "Audit each one: cancel unused, downgrade tiers, or share family plans.",
        saving: s * 0.25,
      });
    } else if (recurring.length >= 6) {
      items.push({
        id: "recurring-many",
        severity: "tip",
        category: "subscriptions",
        title: `${recurring.length} recurring charges to review`,
        detail: `Together ${m(s)} per month.`,
        action: "Schedule a 10-minute quarterly subscription audit.",
      });
    }
  }

  // duplicates
  const seen = new Map<string, number>();
  let dupAmount = 0;
  let dupCount = 0;
  for (const t of txs) {
    const key = `${t.date}|${t.merchant.toLowerCase()}|${t.currency}|${Math.round(t.amount * 100)}|${t.category}`;
    if (seen.has(key)) {
      dupCount++;
      dupAmount += t.amount;
    }
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  if (dupCount > 0) {
    items.push({
      id: "duplicates",
      severity: "warning",
      title: `${dupCount} possible duplicate ${dupCount === 1 ? "entry" : "entries"}`,
      detail: `Identical amount, merchant and date were logged more than once (${m(dupAmount)}).`,
      action: "Open Expenses and delete any accidental double entries, or dispute double charges.",
      saving: dupAmount,
    });
  }

  // weekend vs weekday (discretionary)
  if (!isCurrent || day >= 14) {
    let weekendDays = 0;
    let weekdays = 0;
    for (let d = 1; d <= day; d++) {
      const wd = (firstWeekday + d - 1) % 7;
      if (wd === 0 || wd === 6) weekendDays++;
      else weekdays++;
    }
    const disc = txs.filter((t) => CATEGORY_MAP[t.category]?.group === "wants");
    const weekendSum = sum(
      disc.filter((t) => {
        const wd = (firstWeekday + Number(t.date.slice(8, 10)) - 1) % 7;
        return wd === 0 || wd === 6;
      }).map((t) => t.amount),
    );
    const weekdaySum = sum(disc.map((t) => t.amount)) - weekendSum;
    if (weekendDays && weekdays && weekdaySum > 0) {
      const we = weekendSum / weekendDays;
      const wk = weekdaySum / weekdays;
      if (we > wk * 1.8 && weekendSum > 0.05 * total) {
        items.push({
          id: "weekend",
          severity: "tip",
          title: `Weekend discretionary spend is ${(we / wk).toFixed(1)}× your weekday rate`,
          detail: `${m(we)}/day on weekends vs. ${m(wk)}/day on weekdays.`,
          action: "Plan one free or low-cost weekend activity each week and set a weekend cash limit.",
          saving: (we - wk * 1.5) * weekendDays * 0.5,
        });
      }
    }
  }

  // single large purchase
  const biggest = [...txs].sort((a, b) => b.amount - a.amount)[0];
  if (txs.length >= 5 && biggest.amount >= 0.3 * total) {
    items.push({
      id: "big-one",
      severity: "tip",
      category: biggest.category,
      title: `One purchase makes up ${pct((biggest.amount / total) * 100)} of the month`,
      detail: `${biggest.description || biggest.merchant || CATEGORY_MAP[biggest.category]?.label}: ${m(biggest.amount)}.`,
      action: "If it was planned, great. If not, add a sinking fund for large, irregular costs.",
    });
  }

  // foreign currency
  const foreign = sum(txs.filter((t) => t.currency !== base).map((t) => t.amount));
  if (foreign >= 0.2 * total && foreign > 0) {
    items.push({
      id: "fx",
      severity: "tip",
      title: `${pct((foreign / total) * 100)} of spending is in other currencies`,
      detail: `${m(foreign)} was spent outside ${base}. Card FX fees typically cost 1.5–3%.`,
      action: "Use a no-foreign-fee card or multi-currency account and always pay in local currency.",
      saving: foreign * 0.02,
    });
  }

  // uncategorised
  const other = byCat.other?.amount ?? 0;
  if (other >= 0.15 * total && txs.length >= 5) {
    items.push({
      id: "other",
      severity: "tip",
      category: "other",
      title: `${pct((other / total) * 100)} of spending is “Other”`,
      detail: "Uncategorised spending hides where money really goes.",
      action: "Re-categorise these entries so Finora can give sharper advice.",
    });
  }

  // ───────── Score & ordering
  items.sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity] || (b.saving ?? 0) - (a.saving ?? 0));
  const count = (s: Severity) => items.filter((i) => i.severity === s).length;
  let score = 100 - count("critical") * 14 - count("warning") * 6 - count("tip") * 1.5 + Math.min(count("positive"), 4) * 3;
  if (savingsRate !== null && savingsRate >= savingsGoalPct) score += 5;
  score = Math.round(Math.max(15, Math.min(100, score)));
  const grade = score >= 85 ? "Excellent" : score >= 70 ? "Good" : score >= 50 ? "Fair" : "Needs attention";

  const seenCats = new Set<string>();
  let potential = 0;
  for (const i of items) {
    if (i.severity === "positive" || !i.saving || i.saving <= 0) continue;
    if (i.category) {
      if (seenCats.has(i.category)) continue;
      seenCats.add(i.category);
    }
    potential += i.saving;
  }
  potential = Math.min(potential, total * 0.35);

  return { score, grade, savingsRate, potentialSavings: potential, items };
}
