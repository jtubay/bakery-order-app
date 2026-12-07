import type {
  BakeryOrder,
  PaymentStatus,
} from "@/types/order";

export function getBalanceDue(order: BakeryOrder): number {
  return Math.max(order.totalPrice - order.amountPaid, 0);
}

export function getPaymentStatus(order: BakeryOrder): PaymentStatus {
  if (order.amountPaid <= 0) {
    return "unpaid";
  }

  if (order.amountPaid < order.totalPrice) {
    return "partial";
  }

  return "paid";
}

export function formatCurrency(amount: number, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
  }).format(amount);
}