import type { BakeryOrder } from "@/types/order";

export const mockOrders: BakeryOrder[] = [
  {
    id: "ORD-1001",
    customerName: "Maria Lopez",
    phone: "(704) 555-0148",
    email: "maria@example.com",
    orderName: "Strawberry Birthday Cake",
    description:
      '8-inch vanilla cake with strawberry filling, pink flowers, and “Happy Birthday Sofia.”',
    pickupDate: "2026-08-02",
    pickupTime: "10:30",
    completionStatus: "due",
    totalPrice: 85,
    amountPaid: 45,
    allergyNotes: "No nuts.",
    internalNotes: "Customer requested pale pink flowers.",
    createdAt: "2026-07-28T14:00:00.000Z",
    updatedAt: "2026-07-28T14:00:00.000Z",
  },
  {
    id: "ORD-1002",
    customerName: "Ashley Green",
    phone: "(704) 555-0192",
    orderName: "Baby Shower Cupcakes",
    description:
      "24 vanilla cupcakes with sage-green and cream decorations.",
    pickupDate: "2026-08-02",
    pickupTime: "13:00",
    completionStatus: "done",
    totalPrice: 72,
    amountPaid: 72,
    createdAt: "2026-07-29T16:30:00.000Z",
    updatedAt: "2026-08-02T15:00:00.000Z",
  },
  {
    id: "ORD-1003",
    customerName: "Daniel Reed",
    phone: "(704) 555-0117",
    orderName: "Chocolate Anniversary Cake",
    description:
      "10-inch chocolate cake with gold lettering and chocolate-covered strawberries.",
    pickupDate: "2026-08-02",
    pickupTime: "15:30",
    completionStatus: "due",
    totalPrice: 120,
    amountPaid: 0,
    internalNotes: "Add the number 20 in gold.",
    createdAt: "2026-07-30T12:15:00.000Z",
    updatedAt: "2026-07-30T12:15:00.000Z",
  },
];