"use client";
import { useLanguage } from "@/lib/language";
import { useState } from "react";
import { useOrders } from "@/lib/order-store";
import { todayKey,sorted } from "@/lib/order-domain";
import BakeList from "@/components/orders/BakeList";
import OrderCard from "@/components/orders/OrderCard";
export default function CalendarPage(){
 const { t, locale } = useLanguage();
 const {orders,error,ready}=useOrders(); const [selected,setSelected]=useState(todayKey); const [month,setMonth]=useState(()=>todayKey().slice(0,7));
 const [y,m]=month.split("-").map(Number); const first=new Date(Date.UTC(y,m-1,1)); const count=new Date(Date.UTC(y,m,0)).getUTCDate();
 function move(delta:number){const d=new Date(Date.UTC(y,m-1+delta,1));const next=d.toISOString().slice(0,7);setMonth(next);setSelected(next+"-01");}
 const daily=sorted(orders.filter(o=>o.pickupDate===selected));
 return <div className="space-y-5"><h1 className="font-serif text-3xl font-semibold">{t("Pickup calendar")}</h1>{error?<p role="alert">{t(error)}</p>:!ready?<p>{t("Loading…")}</p>:<><section className="rounded-2xl border border-[var(--border)] bg-white p-3 sm:p-5"><div className="mb-4 flex items-center justify-between"><button aria-label={t("Previous month")} onClick={()=>move(-1)} className="rounded-lg border px-4 py-2">‹</button><h2 className="font-semibold">{first.toLocaleDateString(locale,{month:"long",year:"numeric",timeZone:"UTC"})}</h2><button aria-label={t("Next month")} onClick={()=>move(1)} className="rounded-lg border px-4 py-2">›</button></div><div className="grid grid-cols-7 gap-1 text-center">{Array.from({length: 7}, (_, i) => new Date(Date.UTC(2024, 0, 7+i)).toLocaleDateString(locale, {weekday:"short", timeZone:"UTC"})).map(d=><span key={d} className="text-xs text-[var(--muted)]">{d}</span>)}{Array.from({length:first.getUTCDay()},(_,i)=><span key={"blank"+i}/>)}{Array.from({length:count},(_,i)=>{const day=month+"-"+String(i+1).padStart(2,"0");const n=orders.filter(o=>o.pickupDate===day).length;return <button key={day} aria-pressed={selected===day} aria-label={day + ", " + n + " " + t(n === 1 ? "order" : "orders")} onClick={()=>setSelected(day)} className={"min-h-12 rounded-lg border p-1 "+(selected===day?"bg-[var(--navy)] text-white":"border-[var(--border)]")}><span>{i+1}</span>{n>0&&<span className="block text-xs">{n} {t(n === 1 ? "order" : "orders")}</span>}</button>;})}</div></section><BakeList key={selected} orders={orders} startDate={selected} /><h2 className="text-xl font-semibold">{t("Pickups")} · {selected}</h2>{daily.length?<div className="grid gap-3 md:grid-cols-2">{daily.map(o=><OrderCard key={o.id} order={o}/>)}</div>:<p>{t("No pickups scheduled.")}</p>}</>}</div>;
}
