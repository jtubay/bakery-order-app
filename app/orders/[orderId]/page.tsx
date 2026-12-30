"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { deleteOrder, saveOrder, useOrders } from "@/lib/order-store";
import { useLanguage } from "@/lib/language";
import OrderForm from "@/components/orders/OrderForm";

export default function OrderDetail() {
  const { orderId } = useParams<{ orderId: string }>();
  const router = useRouter();
  const { orders, error, ready } = useOrders();
  const { t } = useLanguage();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<"status" | "delete" | null>(null);
  const [deleteRequest, setDeleteRequest] = useState<{ id: string; version: string | undefined } | null>(null);
  const order = orders.find(item => item.id === orderId);

  if (error) return <p role="alert">{t(error)}</p>;
  if (!ready) return <p>{t("Loading order…")}</p>;
  if (!order) {
    if (busy === "delete") return <p role="status">{t("Deleting…")}</p>;
    return <div><p>{t("Order not found.")}</p><Link href="/orders">{t("Back to orders")}</Link></div>;
  }

  const current = order;
  const completed = current.completionStatus === "done";

  async function toggleCompletion() {
    setBusy("status");
    setMessage("");
    try {
      await saveOrder({
        ...current,
        completionStatus: completed ? "due" : "done",
        updatedAt: new Date().toISOString(),
      }, current.updatedAt);
      setMessage("Status updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update.");
    } finally {
      setBusy(null);
    }
  }

  const confirmingDelete = !completed && deleteRequest?.id === current.id ? deleteRequest : null;

  async function removeOrder(version: string | undefined) {
    setBusy("delete");
    setMessage("");
    try {
      await deleteOrder(current.id, version);
      router.replace("/orders");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete order.");
      setDeleteRequest(null);
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <Link href="/orders" className="underline">{t("Back to orders")}</Link>
      <h1 className="font-serif text-3xl font-semibold">{current.orderName}</h1>
      <div className="flex flex-wrap items-center gap-3">
        <span>{t("Status")}: {t(completed ? "Completed" : "Due")}</span>
        <button className="rounded-xl bg-[var(--navy)] px-5 py-3 text-white disabled:opacity-50"
          disabled={busy !== null || confirmingDelete !== null} onClick={toggleCompletion}>
          {t(completed ? "Reopen order" : "Mark completed")}
        </button>
        {!completed && !confirmingDelete && (
          <button className="rounded-xl border border-red-700 px-4 py-2 text-red-700 disabled:opacity-50"
            disabled={busy !== null} onClick={() => setDeleteRequest({ id: current.id, version: current.updatedAt })}>
            {t("Delete order")}
          </button>
        )}
      </div>
      {confirmingDelete && (
        <section aria-label={t("Delete order")} className="space-y-3 rounded-xl border border-red-300 bg-white p-4">
          <p>{t("Delete this order permanently?")}</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={busy !== null} onClick={() => void removeOrder(confirmingDelete.version)}
              className="rounded-lg bg-red-700 px-4 py-2 text-white disabled:opacity-50">
              {t(busy === "delete" ? "Deleting…" : "Delete order")}
            </button>
            <button type="button" disabled={busy !== null} onClick={() => setDeleteRequest(null)}
              className="rounded-lg border border-[var(--border)] px-4 py-2">
              {t("Cancel")}
            </button>
          </div>
        </section>
      )}
      {message && <p role="status">{t(message)}</p>}
      <OrderForm key={current.updatedAt} order={current} disabled={busy !== null || confirmingDelete !== null} />
    </div>
  );
}
