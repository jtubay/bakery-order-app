"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/language";
import { groupByPickupDate } from "@/lib/order-domain";
import { formatCurrency } from "@/lib/order-utils";
import type { BakeryOrder } from "@/types/order";

export default function BakeList({ orders, startDate }: { orders: BakeryOrder[]; startDate: string }) {
  const { t, locale } = useLanguage();
  const [from, setFrom] = useState(startDate);
  const [through, setThrough] = useState(startDate);
  const validRange = Boolean(from && through && from <= through);
  const groups = validRange
    ? groupByPickupDate(orders.filter(order => order.pickupDate >= from && order.pickupDate <= through))
    : [];
  const dateLabel = (date: string) => new Date(date + "T00:00:00Z")
    .toLocaleDateString(locale, { dateStyle: "full", timeZone: "UTC" });

  return (
    <section className="bake-list space-y-4 rounded-2xl border border-[var(--border)] bg-white p-5 print:border-0 print:p-0">
      <h2 className="text-xl font-semibold">{t("Bake list")}</h2>
      <div className="flex flex-wrap items-end gap-3 print:hidden">
        <label>
          <span className="block">{t("From")}</span>
          <input type="date" value={from} onChange={event => {
            const next = event.target.value;
            setFrom(next);
            if (next > through) setThrough(next);
          }} className="rounded-lg border border-[var(--border)] p-2" />
        </label>
        <label>
          <span className="block">{t("Through")}</span>
          <input type="date" value={through} min={from} onChange={event => setThrough(event.target.value)}
            className="rounded-lg border border-[var(--border)] p-2" />
        </label>
        <button type="button" disabled={!groups.length} onClick={() => window.print()}
          className="rounded-lg bg-[var(--navy)] px-4 py-2 text-white disabled:opacity-50">
          {t("Print bake list")}
        </button>
      </div>
      {!validRange ? <p role="status">{t("Choose an end date on or after the start date.")}</p>
        : !groups.length ? <p>{t("No pickups scheduled.")}</p>
        : groups.map(({ date, orders: dailyOrders }) => (
          <div key={date} className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[36rem] text-left print:min-w-0 print:text-[10pt]">
              <caption className="pb-2 text-left font-semibold">{dateLabel(date)}</caption>
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th scope="col" className="py-2 pr-3">{t("Order name")}</th>
                  <th scope="col" className="py-2 pr-3">{t("Phone")}</th>
                  <th scope="col" className="py-2 pr-3">{t("Size")}</th>
                  <th scope="col" className="py-2 pr-3">{t("Flavor")}</th>
                  <th scope="col" className="py-2 pr-3 text-right">{t("Total price")}</th>
                  <th scope="col" className="py-2 text-right">{t("Amount paid")}</th>
                </tr>
              </thead>
              {dailyOrders.map(order => (
                <tbody key={order.id} className="break-inside-avoid border-b border-[var(--border)]">
                  <tr>
                    <td className="break-all py-2 pr-3">{order.orderName}</td>
                    <td className="whitespace-nowrap py-2 pr-3">{order.phone || "—"}</td>
                    <td className="break-all py-2 pr-3">{order.cakeSize || t("Not specified")}</td>
                    <td className="break-all py-2 pr-3">{order.flavor || t("Not specified")}</td>
                    <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums">{formatCurrency(order.totalPrice, locale)}</td>
                    <td className="whitespace-nowrap py-2 text-right tabular-nums">{formatCurrency(order.amountPaid, locale)}</td>
                  </tr>
                  {order.description?.trim() && (
                    <tr>
                      <td colSpan={6} className="pb-3 align-top whitespace-pre-wrap [overflow-wrap:anywhere]">
                        <span className="font-semibold">{t("Order description")}: </span>
                        {order.description}
                      </td>
                    </tr>
                  )}
                </tbody>
              ))}
            </table>
          </div>
        ))}
    </section>
  );
}
