"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { useOrders,saveOrder } from "@/lib/order-store";
import OrderForm from "@/components/orders/OrderForm";
export default function OrderDetail(){
 const {orderId}=useParams<{orderId:string}>(); const {orders,error,ready}=useOrders(); const [message,setMessage]=useState(""); const [busy,setBusy]=useState(false);
 const order=orders.find(o=>o.id===orderId);
 if(error)return <p role="alert">{error}</p>;
 if(!ready)return <p>Loading order…</p>;
 if(!order)return <div><p>Order not found.</p><Link href="/orders">Back to orders</Link></div>;
 return <div className="space-y-5"><Link href="/orders" className="underline">Back to orders</Link><h1 className="font-serif text-3xl font-semibold">{order.orderName}</h1><div className="flex flex-wrap items-center gap-3"><span>Status: {order.completionStatus}</span><button className="rounded-xl bg-[var(--navy)] px-5 py-3 text-white" disabled={busy} onClick={async()=>{setBusy(true);try{await saveOrder({...order,completionStatus:order.completionStatus==="done"?"due":"done",updatedAt:new Date().toISOString()},order.updatedAt);setMessage("Status updated.");}catch(e){setMessage(e instanceof Error?e.message:"Unable to update.");}finally{setBusy(false);}}}>{order.completionStatus==="done"?"Reopen order":"Mark completed"}</button></div><p role="status">{message}</p><OrderForm key={order.updatedAt} order={order}/></div>;
}
