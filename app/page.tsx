"use client";
import { useLanguage } from "@/lib/language";
import Link from "next/link";
import DailySummary from "@/components/dashboard/DailySummary";
import OrderCard from "@/components/orders/OrderCard";
import { useOrders } from "@/lib/order-store";
import { todayKey,sorted,balance } from "@/lib/order-domain";
export default function TodayPage(){
 const { t } = useLanguage();
 const {orders,error,ready}=useOrders(); const today=todayKey(); const daily=sorted(orders.filter(o=>o.pickupDate===today)); const overdue=sorted(orders.filter(o=>o.pickupDate<today&&o.completionStatus==="due"));
 return <div className="space-y-6"><header className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="font-serif text-3xl font-semibold">{t("Today at the bakery")}</h1><p className="text-[var(--muted)]">{today} · Charlotte</p></div><Link href="/orders/new" className="rounded-xl bg-[var(--maroon)] px-5 py-3 text-white">{t("New order")}</Link></header>{error?<p role="alert">{t(error)}</p>:!ready?<p>{t("Loading orders…")}</p>:<><DailySummary totalOrders={daily.length} dueOrders={daily.filter(o=>o.completionStatus==="due").length} doneOrders={daily.filter(o=>o.completionStatus==="done").length} outstandingBalance={daily.reduce((sum,o)=>sum+Math.round(balance(o)*100),0)/100}/>{overdue.length>0&&<section className="space-y-3"><h2 className="text-xl font-semibold text-red-700">{t("Overdue pickups")} ({overdue.length})</h2><div className="grid gap-3 md:grid-cols-2">{overdue.map(o=><OrderCard key={o.id} order={o}/>)}</div></section>}<section className="space-y-3"><h2 className="text-xl font-semibold">{t("Today's pickups")}</h2>{daily.length?<div className="grid gap-3 md:grid-cols-2">{daily.map(o=><OrderCard key={o.id} order={o}/>)}</div>:<p className="rounded-xl bg-white p-6">{t("No pickups scheduled today.")}</p>}</section></>}</div>;
}
