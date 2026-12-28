"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/language";
import { command, panel, input, secondary, type Credentials } from "@/lib/staff-client";

const employeeActions = [
  ["status", "Check status"], ["clock_in", "Clock in"], ["clock_out", "Clock out"],
  ["paid_break", "Start paid break"], ["meal_break", "Start unpaid meal"], ["end_break", "End break"],
] as const;

export default function StaffPage() {
  const { t, locale } = useLanguage();
  const [code, setCode] = useState("");
  const [secret, setSecret] = useState("");
  const [punch, setPunch] = useState<{ name: string; status: string; at: string; emailReceipt?: "accepted" | "failed" | "disabled" } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  useEffect(() => {
    if (!punch) return;
    const timer = window.setTimeout(() => setPunch(null), 12000);
    return () => window.clearTimeout(timer);
  }, [punch]);

  async function punchAction(action: string) {
    if (pending.current) return;
    pending.current = true;
    const credentials: Credentials = { role: "employee", code: code.trim(), credential: secret };
    setPunch(null); setSecret(""); setCode(""); setError(""); setBusy(true);
    try {
      const result = await (await command(credentials, action)).json();
      setPunch(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to process time tracking request.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const dateTime = (v: string) => new Date(v).toLocaleString(locale, { timeZone: "America/New_York" });

  return <div className="space-y-5">
    <header><h1 className="font-serif text-3xl font-semibold">{t("Employee clock")}</h1><p className="text-[var(--muted)]">{t("Time tracking")} · Charlotte</p></header>
    {error && <p role="alert" className="rounded-xl bg-red-100 p-3 text-red-900">{t(error)}</p>}
    <section className={panel + " max-w-lg"}>
      <h2 className="text-xl font-semibold">{t("Enter your employee code and PIN")}</h2>
      <label className="block">{t("Employee code")}<input className={input} value={code} onChange={e => setCode(e.target.value)} autoCapitalize="none" autoComplete="off" maxLength={32} /></label>
      <label className="block">{t("PIN (6–8 digits)")}<input className={input} type="password" inputMode="numeric" autoComplete="off" value={secret} maxLength={8} onChange={e => setSecret(e.target.value.replace(/\D/g, ""))} /></label>
      <div className="grid grid-cols-2 gap-3">
        {employeeActions.map(([action, name]) => <button key={action} className={action === "clock_in" ? "rounded-xl bg-green-700 px-4 py-4 font-semibold text-white disabled:opacity-50" : action === "clock_out" ? "rounded-xl bg-[var(--maroon)] px-4 py-4 font-semibold text-white disabled:opacity-50" : secondary}
          disabled={busy || !/^[a-z0-9_-]{2,32}$/i.test(code.trim()) || !/^\d{6,8}$/.test(secret)} onClick={() => punchAction(action)}>{t(name)}</button>)}
      </div>
      <p className="text-sm text-[var(--muted)]">{t("End your break before clocking out. Breaks shorter than 30 minutes are counted as paid.")}</p>
      {punch && <div role="status" className="rounded-xl bg-green-100 p-4 text-green-900"><strong>{punch.name} · {t(punch.status)}</strong><p>{dateTime(punch.at)}</p>{punch.emailReceipt && <p className="text-sm mt-1">{t(punch.emailReceipt === "accepted" ? "Email receipt submitted." : punch.emailReceipt === "failed" ? "Punch saved. Email receipt could not be confirmed." : "Punch saved. Email receipts are not enabled.")}</p>}</div>}
    </section>
  </div>;
}
