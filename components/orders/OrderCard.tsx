import Link from "next/link";
import type { BakeryOrder } from "@/types/order";
import { balance } from "@/lib/order-domain";
import { formatCurrency } from "@/lib/order-utils";
export default function OrderCard({order}:{order:BakeryOrder}){
 return <article className="rounded-2xl border border-[var(--border)] bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-2"><Link className="font-semibold text-lg underline" href={"/orders/"+encodeURIComponent(order.id)}>{order.orderName}</Link><span className="rounded-full bg-[var(--background)] px-3 py-1 text-sm">{order.completionStatus==="done"?"Completed":"Due"}</span></div><p>{order.customerName}</p><p className="text-sm text-[var(--muted)]">{order.pickupDate} · {order.pickupTime}</p><p className="mt-2">Balance: {formatCurrency(balance(order))}</p>{order.allergyNotes&&<p className="mt-2 font-medium text-red-700">Allergy: {order.allergyNotes}</p>}<Link href={"/orders/"+encodeURIComponent(order.id)} className="mt-3 inline-block rounded-lg border border-[var(--border)] px-4 py-2">View / edit</Link></article>;
}
