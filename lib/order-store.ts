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
const shared = process.env.NEXT_PUBLIC_ORDERS_STORAGE === "supabase";
let refreshVersion = 0;
export const orderAuthExpired = "bakery-order-auth-expired";
export function clearOrderCache() {
  refreshVersion++;
  if (shared) state = serverState;
  listeners.forEach(fn => fn());
}
function requireSignedIn(response: Response) {
  if (response.status === 401) {
    clearOrderCache();
    window.dispatchEvent(new Event(orderAuthExpired));
    throw new Error("Session expired. Sign in again.");
  }
}

async function refreshOrders() {
  const version = ++refreshVersion;
  try {
    const response = await fetch("/api/orders", { cache: "no-store" });
    requireSignedIn(response);
    if (!response.ok) throw new Error("Unable to load shared orders.");
    const orders: BakeryOrder[] = await response.json();
    if (version !== refreshVersion) return;
    state = { orders, error: "", ready: true };
  } catch {
    if (version !== refreshVersion) return;
    state = { ...state, error: "Unable to load shared orders. Refresh the page to retry.", ready: true };
  }
  listeners.forEach(fn => fn());
}

function subscribeShared(fn: () => void) {
  listeners.add(fn);
  if (listeners.size === 1) {
    void refreshOrders();
    window.addEventListener("focus", refreshOrders);
  }
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0) {
      window.removeEventListener("focus", refreshOrders);
      refreshVersion++;
      state = serverState;
    }
  };
}

function readShared() { return state; }

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => { listeners.delete(fn); window.removeEventListener("storage", fn); };
}
export function useOrders() { return useSyncExternalStore(shared ? subscribeShared : subscribe, shared ? readShared : read, () => serverState); }
export async function saveOrder(order: BakeryOrder, expectedUpdatedAt?: string) {
  if (shared) {
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order, expectedUpdatedAt }),
    });
    requireSignedIn(response);
    const result = await response.json();
    if (!response.ok) {
      if (response.status === 409) void refreshOrders();
      throw new Error(result.error ?? "Unable to save the shared order.");
    }
    await refreshOrders();
    return;
  }
  const current = read();
  if (current.error) throw new Error(current.error);
  const existing = current.orders.find(o => o.id === order.id);
  if (expectedUpdatedAt !== undefined && existing?.updatedAt !== expectedUpdatedAt) throw new Error("Order changed. Reopen it before saving.");
  const next = existing ? current.orders.map(o => o.id === order.id ? { ...o, ...order } : o) : [...current.orders, order];
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (error) {
    if (error instanceof DOMException && error.name === "QuotaExceededError") {
      throw new Error("Phone or tablet storage is full. Try a smaller photo or use shared storage.");
    }
    throw error;
  }
  listeners.forEach(fn => fn());
}

export async function deleteOrder(id: string, expectedUpdatedAt: string | undefined) {
  if (shared) {
    const response = await fetch("/api/orders", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, expectedUpdatedAt }),
    });
    requireSignedIn(response);
    if (response.status === 409) {
      void refreshOrders();
      const result = await response.json().catch(() => null);
      throw new Error(result?.error ?? "Unable to delete order.");
    }
    if (!response.ok) throw new Error("Unable to delete order.");
    await refreshOrders();
    return;
  }

  const current = read();
  if (current.error) throw new Error(current.error);
  const existing = current.orders.find(order => order.id === id);
  if (!existing || existing.updatedAt !== expectedUpdatedAt) {
    throw new Error("Order changed or was deleted. Refresh and try again.");
  }
  if (existing.completionStatus === "done") throw new Error("Only pending orders can be deleted.");
  localStorage.setItem(KEY, JSON.stringify(current.orders.filter(order => order.id !== id)));
  listeners.forEach(fn => fn());
}


export async function loadDesignPhoto(order: BakeryOrder, signal: AbortSignal) {
  if (!shared) return order.designPhoto ?? null;
  const query = new URLSearchParams({ photo: order.id });
  const response = await fetch(`/api/orders?${query}`, { cache: "no-store", signal });
  requireSignedIn(response);
  if (!response.ok) throw new Error("Unable to load the photo.");
  const { photo } = await response.json();
  return photo as string | null;
}
