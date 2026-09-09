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

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}