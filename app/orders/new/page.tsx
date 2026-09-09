"use client";

import { useState } from "react";
import type { BakeryOrder } from "@/types/order";

export default function NewOrderPage() {
  const [formData, setFormData] = useState({
    customerName: "",
    phone: "",
    email: "",
    orderName: "",
    description: "",
    pickupDate: "",
    pickupTime: "",
    totalPrice: "",
    amountPaid: "",
    allergyNotes: "",
    internalNotes: "",
  });

  function handleChange(
    event: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement
    >
  ) {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  }

function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();

  const totalPrice = Number(formData.totalPrice);
  const amountPaid = Number(formData.amountPaid || 0);

  let paymentStatus: BakeryOrder["paymentStatus"] = "unpaid";

  if (amountPaid >= totalPrice && totalPrice > 0) {
    paymentStatus = "paid";
  } else if (amountPaid > 0) {
    paymentStatus = "partial";
  }

  const now = new Date().toISOString();

  const newOrder: BakeryOrder = {
    id: crypto.randomUUID(),

    customerName: formData.customerName,
    phone: formData.phone,
    email: formData.email || undefined,

    orderName: formData.orderName,
    description: formData.description,

    pickupDate: formData.pickupDate,
    pickupTime: formData.pickupTime,

    completionStatus: "due",
    paymentStatus,

    totalPrice,
    amountPaid,

    allergyNotes: formData.allergyNotes || undefined,
    internalNotes: formData.internalNotes || undefined,

    createdAt: now,
    updatedAt: now,
  };

  const existingOrders = JSON.parse(
    localStorage.getItem("bakery-orders") || "[]"
  ) as BakeryOrder[];

  const updatedOrders = [...existingOrders, newOrder];

  localStorage.setItem(
    "bakery-orders",
    JSON.stringify(updatedOrders)
  );

  console.log("Saved order:", newOrder);
}

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-semibold sm:text-4xl">
          New Order
        </h1>

        <p className="mt-2 text-[var(--muted)]">
          Add a new bakery order.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-8 rounded-2xl border border-[var(--border)] bg-white p-6"
      >
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Customer Information</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <input
              name="customerName"
              value={formData.customerName}
              onChange={handleChange}
              placeholder="Customer name"
              className="rounded-xl border border-[var(--border)] p-3"
            />

            <input
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="Phone number"
              className="rounded-xl border border-[var(--border)] p-3"
            />

            <input
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Email"
              className="rounded-xl border border-[var(--border)] p-3 md:col-span-2"
            />
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Order Details</h2>

          <input
            name="orderName"
            value={formData.orderName}
            onChange={handleChange}
            placeholder="Order name"
            className="w-full rounded-xl border border-[var(--border)] p-3"
          />

          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Describe the order"
            rows={4}
            className="w-full rounded-xl border border-[var(--border)] p-3"
          />
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Pickup</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <input
              name="pickupDate"
              type="date"
              value={formData.pickupDate}
              onChange={handleChange}
              className="rounded-xl border border-[var(--border)] p-3"
            />

            <input
              name="pickupTime"
              type="time"
              value={formData.pickupTime}
              onChange={handleChange}
              className="rounded-xl border border-[var(--border)] p-3"
            />
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Payment</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <input
              name="totalPrice"
              type="number"
              step="0.01"
              value={formData.totalPrice}
              onChange={handleChange}
              placeholder="Total price"
              className="rounded-xl border border-[var(--border)] p-3"
            />

            <input
              name="amountPaid"
              type="number"
              step="0.01"
              value={formData.amountPaid}
              onChange={handleChange}
              placeholder="Amount paid"
              className="rounded-xl border border-[var(--border)] p-3"
            />
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Notes</h2>

          <textarea
            name="allergyNotes"
            value={formData.allergyNotes}
            onChange={handleChange}
            placeholder="Allergy notes"
            rows={3}
            className="w-full rounded-xl border border-[var(--border)] p-3"
          />

          <textarea
            name="internalNotes"
            value={formData.internalNotes}
            onChange={handleChange}
            placeholder="Internal notes"
            rows={3}
            className="w-full rounded-xl border border-[var(--border)] p-3"
          />
        </section>

        <button
          type="submit"
          className="rounded-xl bg-[var(--maroon)] px-6 py-3 font-medium text-white hover:opacity-90"
        >
          Create Order
        </button>
      </form>
    </div>
  );
}