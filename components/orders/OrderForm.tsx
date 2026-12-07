"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { BakeryOrder } from "@/types/order";
import { cents, todayKey } from "@/lib/order-domain";
import { useLanguage } from "@/lib/language";
import { designPhotoTypes, prepareDesignPhoto } from "@/lib/design-photo";
import { loadDesignPhoto, saveOrder } from "@/lib/order-store";
const fields = [
 ["customerName","Customer name","text",true], ["phone","Phone","tel",true], ["email","Email (optional)","email",false],
 ["orderName","Order name","text",true], ["description","Order description","textarea",true],
 ["pickupDate","Pickup date","date",true], ["pickupTime","Pickup time (Charlotte)","time",true],
 ["totalPrice","Total price ($)","number",true], ["amountPaid","Amount paid ($)","number",false],
 ["internalNotes","Internal notes","textarea",false]
] as const;
export default function OrderForm({ order, disabled = false }: { order?: BakeryOrder; disabled?: boolean }) {
 const { t } = useLanguage();
 const router = useRouter();
 const [error,setError] = useState("");
 const [busy,setBusy] = useState(false);
 const [photo, setPhoto] = useState(order?.designPhoto ?? null);
 const [photoChanged, setPhotoChanged] = useState(false);
 const [preparingPhoto, setPreparingPhoto] = useState(false);
 const [photoError, setPhotoError] = useState("");
 const [initialOrder] = useState(order);
 const [loadingPhoto, setLoadingPhoto] = useState(Boolean(initialOrder));

 useEffect(() => {
  if (!initialOrder) return;
  const controller = new AbortController();
  loadDesignPhoto(initialOrder, controller.signal)
   .then(savedPhoto => {
    if (!controller.signal.aborted) setPhoto(savedPhoto);
   })
   .catch(() => {
    if (!controller.signal.aborted) setPhotoError("Unable to load the photo.");
   })
   .finally(() => {
    if (!controller.signal.aborted) setLoadingPhoto(false);
   });
  return () => controller.abort();
 }, [initialOrder]);

 async function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
  const file = event.currentTarget.files?.[0];
  event.currentTarget.value = "";
  if (!file) return;
  setPreparingPhoto(true);
  setPhotoError("");
  try {
   setPhoto(await prepareDesignPhoto(file));
   setPhotoChanged(true);
  } catch (error) {
   setPhotoError(error instanceof Error ? error.message : "Unable to prepare this photo.");
  } finally {
   setPreparingPhoto(false);
  }
 }

 const locked = useRef(false);
 async function submit(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  if (locked.current || preparingPhoto || disabled) return;
  locked.current = true; setBusy(true); setError("");
  try {
   const f = new FormData(e.currentTarget);
   const v = (key: string) => String(f.get(key) ?? "").trim();
   const total = cents(v("totalPrice")), paid = cents(v("amountPaid") || "0");
   if (paid > total) throw new Error("Amount paid cannot exceed total price.");
   const now = new Date().toISOString();
   const id = order?.id ?? (globalThis.crypto?.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), n=>n.toString(16).padStart(8,"0")).join(""));
   await saveOrder({ id, customerName:v("customerName"),phone:v("phone"),email:v("email")||undefined,orderName:v("orderName"),description:v("description"),pickupDate:v("pickupDate"),pickupTime:v("pickupTime"),totalPrice:total/100,amountPaid:paid/100,paymentStatus:paid===total?"paid":paid>0?"partial":"unpaid",completionStatus:order?.completionStatus??"due",designPhoto:photoChanged ? photo : order?.designPhoto,internalNotes:v("internalNotes")||undefined,createdAt:order?.createdAt??now,updatedAt:now },order?.updatedAt);
   router.push("/orders?"+(order?"updated":"created")+"=1");
  } catch (e) { setError(e instanceof Error?e.message:"Unable to save order."); locked.current=false;setBusy(false); }
 }
 return <form onSubmit={submit} className="space-y-5 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-7">
 <fieldset disabled={busy || disabled} className="space-y-5">
 <div className="grid gap-4 sm:grid-cols-2">{fields.map(([key,label,type,required])=>{
 const value=String(order?.[key]??(key==="pickupDate"?todayKey():key==="amountPaid"?"0":""));
 return <label key={key} className={type==="textarea"?"sm:col-span-2":""}><span className="mb-1 block font-medium">{t(label)}{required?" *":""}</span>{type==="textarea"?<textarea name={key} defaultValue={value} required={required} rows={3} maxLength={4000} className="w-full rounded-xl border border-[var(--border)] p-3"/>:<input name={key} type={type} defaultValue={value} required={required} min={type==="number"?0:undefined} step={type==="number"?"0.01":undefined} maxLength={type==="text"||type==="tel"||type==="email"?250:undefined} className="w-full min-w-0 rounded-xl border border-[var(--border)] p-3"/>}</label>;
 })}</div>
 <section className="space-y-3">
  <h2 className="font-medium">{t("Design photo (optional)")}</h2>
  {photo && (
   // eslint-disable-next-line @next/next/no-img-element -- The compressed JPEG is already optimized and may be a local draft.
   <img src={photo} alt={t("Order design reference")} className="max-h-96 max-w-full rounded-xl object-contain" />
  )}
  <div className="flex flex-wrap gap-3">
   <label className="cursor-pointer rounded-lg border border-[var(--border)] px-4 py-2 focus-within:outline">
    {t(photo ? "Replace photo" : "Choose photo")}
    <input type="file" accept={designPhotoTypes} onChange={choosePhoto} disabled={loadingPhoto || preparingPhoto} className="sr-only" />
   </label>
   {photo && <button type="button" disabled={preparingPhoto} className="rounded-lg border border-[var(--border)] px-4 py-2" onClick={() => { setPhoto(null); setPhotoChanged(true); setPhotoError(""); }}>{t("Remove photo")}</button>}
  </div>
  {loadingPhoto && <p role="status">{t("Loading photo…")}</p>}
  {preparingPhoto && <p role="status">{t("Preparing photo…")}</p>}
  {photoError && <p role="alert" className="text-red-700">{t(photoError)}</p>}
 </section>
 {error && <p role="alert" className="text-red-700">{t(error)}</p>}
 <button disabled={preparingPhoto} className="rounded-xl bg-[var(--maroon)] px-6 py-3 font-medium text-white disabled:opacity-50">
  {t(busy ? "Saving…" : order ? "Save changes" : "Create order")}
 </button>
 </fieldset>
 </form>;
}
