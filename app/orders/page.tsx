"use client";
import { useState } from "react";
import Link from "next/link";
import { useOrders } from "@/lib/order-store";
import { sorted, groupByPickupDate, pickupDateLabel, todayKey } from "@/lib/order-domain";
import OrderCard from "@/components/orders/OrderCard";
export default function OrdersPage(){
 const {orders,error,ready}=useOrders(); const [query,setQuery]=useState(""); const [status,setStatus]=useState("all");
 const filtered=sorted(orders.filter(o=>(status==="all"||o.completionStatus===status)&&[o.customerName,o.orderName,o.phone??""].some(v=>v.toLowerCase().includes(query.trim().toLowerCase()))));
 const today = todayKey();
 const groups = groupByPickupDate(filtered);
 return <div className="space-y-5"><header className="flex flex-wrap items-center justify-between gap-3"><h1 className="font-serif text-3xl font-semibold">Orders</h1><Link href="/orders/new" className="rounded-xl bg-[var(--maroon)] px-5 py-3 text-white">New order</Link></header><div className="flex flex-wrap gap-3"><input aria-label="Search orders" placeholder="Search name, order or phone" value={query} onChange={e=>setQuery(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-white p-3"/><select aria-label="Filter status" value={status} onChange={e=>setStatus(e.target.value)} className="rounded-xl border border-[var(--border)] bg-white p-3"><option value="all">All orders</option><option value="due">Not completed</option><option value="done">Completed</option></select></div>{error?<p role="alert">{error}</p>:!ready?<p>Loading orders…</p>:filtered.length?<div className="space-y-7">{groups.map(group => <section key={group.date} className="space-y-3"><header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2"><h2 className="text-lg font-semibold">{pickupDateLabel(group.date,today)}</h2><span className="text-sm text-[var(--muted)]">{group.orders.length} {group.orders.length===1?"order":"orders"}</span></header><div className="grid gap-4 md:grid-cols-2">{group.orders.map(o=><OrderCard key={o.id} order={o} today={today}/>)}</div></section>)}</div>:<p className="rounded-xl bg-white p-6">No matching orders.</p>}</div>;
}
