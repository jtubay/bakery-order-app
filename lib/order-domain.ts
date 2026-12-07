import type { BakeryOrder } from "@/types/order";
export function todayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (name: string) => parts.find(p => p.type === name)?.value;
  return part("year") + "-" + part("month") + "-" + part("day");
}
export function cents(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) throw new Error("Enter a valid non-negative dollar amount (up to two decimals).");
  const amount = Math.round(Number(value) * 100);
  if (!Number.isSafeInteger(amount) || amount > 100000000) throw new Error("Amount is too large.");
  return amount;
}
export function balance(order: BakeryOrder) { return Math.max(0, Math.round(order.totalPrice * 100) - Math.round(order.amountPaid * 100)) / 100; }
export function sorted(orders: BakeryOrder[]) { return [...orders].sort((a,b) => (a.pickupDate+a.pickupTime).localeCompare(b.pickupDate+b.pickupTime)); }

export function groupByPickupDate(orders: BakeryOrder[]) {
  const groups = new Map<string, BakeryOrder[]>();
  for (const order of sorted(orders)) {
    const group = groups.get(order.pickupDate) ?? [];
    group.push(order);
    groups.set(order.pickupDate, group);
  }
  return Array.from(groups, ([date, orders]) => ({ date, orders }));
}
export function pickupStatus(order: BakeryOrder, today: string) {
  if (order.completionStatus === "done") return "Completed";
  return order.pickupDate < today ? "Overdue" : order.pickupDate === today ? "Due today" : "Upcoming";
}
export function pickupDateLabel(date: string, today: string, locale = "en-US", translate = (label: string) => label) {
  const tomorrow = new Date(today + "T00:00:00Z");
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const prefix = date === today ? translate("Today") + " — " : date === tomorrow.toISOString().slice(0, 10) ? translate("Tomorrow") + " — " : "";
  const parsed = new Date(date + "T00:00:00Z");
  return prefix + (Number.isNaN(parsed.getTime()) ? date : parsed.toLocaleDateString(locale, {weekday:"long", month:"long", day:"numeric", year:"numeric", timeZone:"UTC"}));
}
