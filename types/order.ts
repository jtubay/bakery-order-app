export type CompletionStatus = "due" | "done";

export type PaymentStatus = "unpaid" | "partial" | "paid";

export interface BakeryOrder {
  id: string;

  customerName: string;
  phone: string;
  email?: string;

  orderName: string;
  description: string;
  cakeSize?: string;
  flavor?: string;

  pickupDate: string;
  pickupTime: string;

  completionStatus: CompletionStatus;
  paymentStatus: PaymentStatus;

  totalPrice: number;
  amountPaid: number;

  designPhoto?: string | null;
  internalNotes?: string;

  createdAt: string;
  updatedAt: string;
}
