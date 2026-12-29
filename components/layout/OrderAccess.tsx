"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useLanguage } from "@/lib/language";
import { clearOrderCache, orderAuthExpired } from "@/lib/order-store";
import { input, panel, primary, secondary } from "@/lib/staff-client";

type User = { name: string; role: "employee" | "manager" };

export default function OrderAccess({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [role, setRole] = useState<User["role"]>("employee");
  const [code, setCode] = useState("");
  const [credential, setCredential] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const generation = useRef(0);
  const mutating = useRef(false);
  const signingOut = useRef(false);

  const lock = useCallback((message = "") => {
    generation.current++;
    clearOrderCache();
    setUser(null);
    setChecking(false);
    setError(message);
  }, []);

  const check = useCallback(async () => {
    if (mutating.current || signingOut.current) return;
    const id = ++generation.current;
    try {
      const res = await fetch("/api/order-session", { cache: "no-store" });
      const value = await res.json();
      if (id !== generation.current) return;
      if (!res.ok) lock(res.status === 401 ? "" : "Order sign-in is temporarily unavailable.");
      else {
        setUser(current => current && current.name === value.name && current.role === value.role ? current : value);
        setChecking(false);
      }
    } catch {
      if (id === generation.current) lock("Order sign-in is temporarily unavailable.");
    }
  }, [lock]);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) void check(); });
    return () => { controller.abort(); };
  }, [check]);

  useEffect(() => {
    const validate = () => { if (document.visibilityState === "visible" && user) void check(); };
    const expired = () => lock("Session expired. Sign in again.");
    window.addEventListener("focus", validate);
    window.addEventListener("pageshow", validate);
    window.addEventListener(orderAuthExpired, expired);
    document.addEventListener("visibilitychange", validate);
    const timer = window.setInterval(validate, 30000);
    return () => {
      window.removeEventListener("focus", validate);
      window.removeEventListener("pageshow", validate);
      window.removeEventListener(orderAuthExpired, expired);
      document.removeEventListener("visibilitychange", validate);
      window.clearInterval(timer);
    };
  }, [check, lock, user]);

  async function login(e: FormEvent) {
    e.preventDefault();
    if (mutating.current) return;
    mutating.current = true;
    generation.current++;
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/order-session", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ role, code: code.trim(), credential }),
      });
      const value = await res.json();
      if (!res.ok) throw new Error(value.error);
      clearOrderCache();
      setUser(value); setCode("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Order sign-in is temporarily unavailable.");
    } finally {
      setCredential(""); setBusy(false); mutating.current = false;
    }
  }

  async function logout() {
    if (mutating.current) return;
    mutating.current = true;
    signingOut.current = true;
    setBusy(true); setLogoutPending(true); lock();
    try {
      const res = await fetch("/api/order-session", { method: "DELETE", cache: "no-store" });
      if (!res.ok) throw new Error();
      setLogoutPending(false);
      signingOut.current = false;
    } catch {
      setError("Unable to sign out. Try again.");
    } finally {
      // Failed logout stays locked; no polling may reopen the session.
      setBusy(false);
      mutating.current = false;
    }
  }

  if (logoutPending) return <section className={panel + " max-w-lg mx-auto"}>
    {error && <p role="alert">{t(error)}</p>}
    <button type="button" className={secondary} disabled={busy} onClick={() => void logout()}>{t("Sign out")}</button>
  </section>;
  if (checking) return <p role="status">{t("Checking sign-in…")}</p>;
  if (user) return <>
    <div className="mb-4 flex flex-wrap items-center justify-end gap-3 text-sm">
      <span className="text-[var(--muted)]">{t("Signed in as")} {user.name}</span>
      <button type="button" className={secondary} onClick={() => void logout()}>{t("Sign out")}</button>
    </div>
    {children}
  </>;

  return <form className={panel + " max-w-lg mx-auto"} onSubmit={login}>
    <header>
      <h1 className="font-serif text-3xl font-semibold">{t("Cake orders")}</h1>
      <p className="text-[var(--muted)] mt-1">{t("Sign in to access cake orders.")}</p>
    </header>
    {error && <p role="alert" className="rounded-xl bg-red-100 p-3 text-red-900">{t(error)}</p>}
    <label className="block">{t("Account type")}
      <select className={input} value={role} disabled={busy} onChange={e => { setRole(e.target.value === "manager" ? "manager" : "employee"); setCredential(""); setCode(""); setError(""); }}>
        <option value="employee">{t("Employee")}</option><option value="manager">{t("Manager")}</option>
      </select>
    </label>
    <label className="block">{t(role === "manager" ? "Manager code" : "Employee code")}
      <input className={input} value={code} onChange={e => setCode(e.target.value)} required maxLength={32} autoComplete="username" autoCapitalize="none" disabled={busy} />
    </label>
    <label className="block">{t(role === "manager" ? "Manager password" : "PIN (6–8 digits)")}
      <input className={input} type="password" value={credential} onChange={e => setCredential(role === "employee" ? e.target.value.replace(/\D/g, "") : e.target.value)}
        required minLength={role === "employee" ? 6 : 16} maxLength={role === "employee" ? 8 : 72}
        inputMode={role === "employee" ? "numeric" : "text"} autoComplete="current-password" disabled={busy} />
    </label>
    <button className={primary + " w-full"} disabled={busy}>{t("Sign in")}</button>
  </form>;
}
