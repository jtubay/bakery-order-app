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
