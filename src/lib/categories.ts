export type Group = "needs" | "wants";

export interface Category {
  id: string;
  label: string;
  emoji: string;
  color: string;
  group: Group;
  /** Recommended maximum share of monthly income (percent). */
  benchmark: number;
  advice: string;
}

export const CATEGORIES: Category[] = [
  { id: "housing", label: "Housing & Rent", emoji: "🏠", color: "#6366f1", group: "needs", benchmark: 30,
    advice: "Renegotiate rent or refinance, consider a roommate, and audit energy use. Housing is usually the biggest lever." },
  { id: "groceries", label: "Groceries", emoji: "🛒", color: "#22c55e", group: "needs", benchmark: 12,
    advice: "Plan weekly meals, shop with a list, favour store brands and bulk staples, and cut food waste." },
  { id: "utilities", label: "Utilities & Bills", emoji: "💡", color: "#eab308", group: "needs", benchmark: 6,
    advice: "Compare providers yearly, right-size phone/internet plans and switch to efficient appliances." },
  { id: "transport", label: "Transport", emoji: "🚗", color: "#0ea5e9", group: "needs", benchmark: 10,
    advice: "Combine trips, carpool or use public transport, and compare fuel vs. ride-hailing costs." },
  { id: "health", label: "Health & Fitness", emoji: "🩺", color: "#ef4444", group: "needs", benchmark: 6,
    advice: "Prefer generics, in-network providers and preventive care; check you actually use your gym." },
  { id: "insurance", label: "Insurance", emoji: "🛡️", color: "#14b8a6", group: "needs", benchmark: 5,
    advice: "Collect fresh quotes annually, bundle policies and raise deductibles where it is safe to do so." },
  { id: "family", label: "Family & Kids", emoji: "👨‍👩‍👧", color: "#f97316", group: "needs", benchmark: 8,
    advice: "Buy second-hand for fast-growing items, share childcare, and use free community activities." },
  { id: "education", label: "Education", emoji: "🎓", color: "#8b5cf6", group: "needs", benchmark: 5,
    advice: "Look for scholarships, free courses and used textbooks before paying full price." },
  { id: "dining", label: "Dining & Coffee", emoji: "🍽️", color: "#f43f5e", group: "wants", benchmark: 7,
    advice: "Set a weekly dining-out cap, batch-cook lunches and replace some café visits with home brewing." },
  { id: "entertainment", label: "Entertainment", emoji: "🎬", color: "#d946ef", group: "wants", benchmark: 5,
    advice: "Rotate streaming services, use free events and set a monthly 'fun money' limit." },
  { id: "shopping", label: "Shopping", emoji: "🛍️", color: "#ec4899", group: "wants", benchmark: 7,
    advice: "Apply a 24-hour rule to non-essentials, unsubscribe from promos and keep a wishlist instead of impulse-buying." },
  { id: "subscriptions", label: "Subscriptions", emoji: "🔁", color: "#06b6d4", group: "wants", benchmark: 3,
    advice: "Cancel what you have not used in 30 days, share family plans and pick annual billing when discounted." },
  { id: "travel", label: "Travel", emoji: "✈️", color: "#3b82f6", group: "wants", benchmark: 8,
    advice: "Travel off-peak, set fare alerts and fund trips from a dedicated monthly allowance." },
  { id: "personal", label: "Personal Care", emoji: "💇", color: "#a78bfa", group: "wants", benchmark: 3,
    advice: "Stretch intervals between salon visits and buy staples in multipacks." },
  { id: "gifts", label: "Gifts & Donations", emoji: "🎁", color: "#fb923c", group: "wants", benchmark: 4,
    advice: "Set an annual gifts budget and buy ahead of occasions to avoid rushed, pricier purchases." },
  { id: "fees", label: "Fees & Taxes", emoji: "🏦", color: "#64748b", group: "needs", benchmark: 4,
    advice: "Avoid ATM and late fees, move to a no-fee bank and automate bill payments." },
  { id: "other", label: "Other", emoji: "📦", color: "#94a3b8", group: "wants", benchmark: 3,
    advice: "Give these purchases a proper category so they can be analysed and optimised." },
];

export const CATEGORY_MAP: Record<string, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
);

export const PAYMENT_METHODS = [
  { id: "card", label: "Card" },
  { id: "cash", label: "Cash" },
  { id: "bank", label: "Bank transfer" },
  { id: "wallet", label: "Wallet / UPI" },
  { id: "other", label: "Other" },
];

export function categoryOf(id: string): Category {
  return CATEGORY_MAP[id] ?? CATEGORY_MAP.other;
}
