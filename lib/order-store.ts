"use client";
import { useSyncExternalStore } from "react";
import type { BakeryOrder } from "@/types/order";
const KEY = "bakery-orders";
const EMPTY: BakeryOrder[] = [];
let raw: string | null | undefined;
let snapshot = EMPTY;
let error = "";
let state = { orders: EMPTY, error: "", ready: false };
const listeners = new Set<() => void>();
function read() {
  try {
    const next = localStorage.getItem(KEY);
    if (next !== raw || !state.ready || error) {
      const parsed: unknown = JSON.parse(next ?? "[]");
      if (!Array.isArray(parsed) || parsed.some(o => !o || typeof o.id !== "string" || typeof o.customerName !== "string" || typeof o.orderName !== "string" || typeof o.pickupDate !== "string" || typeof o.pickupTime !== "string" || !Number.isFinite(o.totalPrice) || !Number.isFinite(o.amountPaid))) throw new Error("Invalid saved orders");
      raw = next;
      snapshot = parsed as BakeryOrder[];
      error = "";
      state = { orders: snapshot, error, ready: true };
    }
  } catch {
    if (!error) {
      error = "Saved orders could not be read. Do not overwrite your browser data.";
      state = { orders: snapshot, error, ready: true };
    }
  }
  return state;
}
const serverState = { orders: EMPTY, error: "", ready: false };
function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => { listeners.delete(fn); window.removeEventListener("storage", fn); };
}
export function useOrders() { return useSyncExternalStore(subscribe, read, () => serverState); }
export function saveOrder(order: BakeryOrder, expectedUpdatedAt?: string) {
  const current = read();
  if (current.error) throw new Error(current.error);
  const existing = current.orders.find(o => o.id === order.id);
  if (expectedUpdatedAt !== undefined && existing?.updatedAt !== expectedUpdatedAt) throw new Error("Order changed. Reopen it before saving.");
  const next = existing ? current.orders.map(o => o.id === order.id ? order : o) : [...current.orders, order];
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach(fn => fn());
}
