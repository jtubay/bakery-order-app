"use client";
import { useLanguage } from "@/lib/language";
import Link from "next/link";
import type { BakeryOrder } from "@/types/order";
import { balance, pickupStatus, todayKey } from "@/lib/order-domain";
import { formatCurrency } from "@/lib/order-utils";
export default function OrderCard({order,today=todayKey()}:{order:BakeryOrder;today?:string}){
 const { t, locale } = useLanguage();
 const status = pickupStatus(order,today);
 const colors = status==="Completed"?"bg-green-100 text-green-800":status==="Overdue"?"bg-red-100 text-red-800":status==="Due today"?"bg-amber-100 text-amber-900":"bg-blue-100 text-blue-800";
 return <article className="rounded-2xl border border-[var(--border)] bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-2"><Link className="font-semibold text-lg underline" href={"/orders/"+encodeURIComponent(order.id)}>{order.orderName}</Link><span className={"rounded-full px-3 py-1 text-sm font-medium "+colors}>{t(status)}</span></div><p>{order.customerName}</p>{(order.cakeSize || order.flavor) && <p>{[order.cakeSize, order.flavor].filter(Boolean).join(" · ")}</p>}<p className="text-sm text-[var(--muted)]">{order.pickupDate} · {order.pickupTime}</p><p className="mt-2">{t("Balance")}: {formatCurrency(balance(order), locale)}</p><Link href={"/orders/"+encodeURIComponent(order.id)} className="mt-3 inline-block rounded-lg border border-[var(--border)] px-4 py-2">{t("View / edit")}</Link></article>;
}
