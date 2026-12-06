"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import type { BakeryOrder } from "@/types/order";
import { cents, todayKey } from "@/lib/order-domain";
import { saveOrder } from "@/lib/order-store";
const fields = [
 ["customerName","Customer name","text",true], ["phone","Phone","tel",true], ["email","Email (optional)","email",false],
 ["orderName","Order name","text",true], ["description","Order description","textarea",true],
 ["pickupDate","Pickup date","date",true], ["pickupTime","Pickup time (Charlotte)","time",true],
 ["totalPrice","Total price ($)","number",true], ["amountPaid","Amount paid ($)","number",false],
 ["allergyNotes","Allergy notes","textarea",false], ["internalNotes","Internal notes","textarea",false]
] as const;
export default function OrderForm({ order }: { order?: BakeryOrder }) {
 const router = useRouter();
 const [error,setError] = useState("");
 const [busy,setBusy] = useState(false);
 const locked = useRef(false);
 async function submit(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  if (locked.current) return;
  locked.current = true; setBusy(true); setError("");
  try {
   const f = new FormData(e.currentTarget);
   const v = (key: string) => String(f.get(key) ?? "").trim();
   const total = cents(v("totalPrice")), paid = cents(v("amountPaid") || "0");
   if (paid > total) throw new Error("Amount paid cannot exceed total price.");
   for (const [key,label,,required] of fields) if (required && !v(key)) throw new Error(label+" is required.");
   const now = new Date().toISOString();
   const id = order?.id ?? (globalThis.crypto?.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), n=>n.toString(16).padStart(8,"0")).join(""));
   await saveOrder({ id, customerName:v("customerName"),phone:v("phone"),email:v("email")||undefined,orderName:v("orderName"),description:v("description"),pickupDate:v("pickupDate"),pickupTime:v("pickupTime"),totalPrice:total/100,amountPaid:paid/100,paymentStatus:paid===total?"paid":paid>0?"partial":"unpaid",completionStatus:order?.completionStatus??"due",allergyNotes:v("allergyNotes")||undefined,internalNotes:v("internalNotes")||undefined,createdAt:order?.createdAt??now,updatedAt:now },order?.updatedAt);
   router.push("/orders?"+(order?"updated":"created")+"=1");
  } catch (e) { setError(e instanceof Error?e.message:"Unable to save order."); locked.current=false;setBusy(false); }
 }
 return <form onSubmit={submit} className="space-y-5 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-7">
 <div className="grid gap-4 sm:grid-cols-2">{fields.map(([key,label,type,required])=>{
 const value=String(order?.[key]??(key==="pickupDate"?todayKey():key==="amountPaid"?"0":""));
 return <label key={key} className={type==="textarea"?"sm:col-span-2":""}><span className="mb-1 block font-medium">{label}{required?" *":""}</span>{type==="textarea"?<textarea name={key} defaultValue={value} required={required} rows={3} maxLength={4000} className="w-full rounded-xl border border-[var(--border)] p-3"/>:<input name={key} type={type} defaultValue={value} required={required} min={type==="number"?0:undefined} step={type==="number"?"0.01":undefined} maxLength={type==="text"||type==="tel"||type==="email"?250:undefined} className="w-full min-w-0 rounded-xl border border-[var(--border)] p-3"/>}</label>;
 })}</div>
 {error&&<p role="alert" className="text-red-700">{error}</p>}
 <button disabled={busy} className="rounded-xl bg-[var(--maroon)] px-6 py-3 font-medium text-white disabled:opacity-50">{busy?"Saving…":order?"Save changes":"Create order"}</button>
 </form>;
}
