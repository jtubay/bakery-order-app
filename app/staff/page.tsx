"use client";

import { flushSync } from "react-dom";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLanguage } from "@/lib/language";
import ManagerOverview from "@/components/staff/ManagerOverview";
import { addCalendarDays, mondayInCharlotte, payrollSummary, shiftHours, type Audit, type Break, type Employee, type Report, type Shift } from "@/lib/staff-report";

const panel = "rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4";
const input = "block box-border w-full min-w-0 max-w-full rounded-xl border border-[var(--border)] bg-white px-3 py-3";
const primary = "rounded-xl bg-[var(--navy)] px-4 py-3 font-semibold text-white disabled:opacity-50";
const secondary = "rounded-xl border border-[var(--border)] bg-white px-4 py-3 font-medium disabled:opacity-50";
const employeeActions = [
  ["status", "Check status"], ["clock_in", "Clock in"], ["clock_out", "Clock out"],
  ["paid_break", "Start paid break"], ["meal_break", "Start unpaid meal"], ["end_break", "End break"],
] as const;
const actionLabels: Record<string, string> = {
  ...Object.fromEntries(employeeActions), save_employee: "Save employee", correct_shift: "Correct shift",
};
type Credentials = { role: "manager" | "employee"; code: string; credential: string };
type DraftEmployee = { code: string; name: string; pin: string; rate: string; active: boolean; email: string; receipts: boolean; receiptLanguage: "en" | "es" };
const emptyEmployee = (): DraftEmployee => ({ code: "", name: "", pin: "", rate: "", active: true, email: "", receipts: false, receiptLanguage: "en" });
type Correction = { code: string; shift?: Shift; started_at: string; ended_at: string; breaks: Break[]; reason: string };

async function command(credentials: Credentials, action: string, data: object = {}) {
  const response = await fetch("/api/staff", {
    method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
    body: JSON.stringify({ ...credentials, action, data }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Unable to process time tracking request.");
  }
  return response;
}
function localIso(value: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZoneName: "longOffset",
  }).formatToParts(new Date(value));
  const get = (key: string) => parts.find(p => p.type === key)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}${get("timeZoneName").replace("GMT", "")}`;
}
function isoValid(value: string) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
}
function AuditItem({ event }: { event: Audit }) {
  const { t, locale } = useLanguage();
  return <details className="rounded-lg border border-[var(--border)] p-3">
    <summary className="cursor-pointer text-sm font-medium">{new Date(event.occurred_at).toLocaleString(locale, { timeZone: "America/New_York" })} · {event.actor_code} · {t(actionLabels[event.action] ?? event.action)} · {event.employee_code}</summary>
    {event.reason && <p className="mt-2">{t("Reason")}: {event.reason}</p>}
    <div className="mt-2 grid gap-2 md:grid-cols-2">
      <div><p>{t("Before")}</p><pre className="overflow-auto rounded bg-gray-100 p-2 text-xs">{JSON.stringify(event.before_data, null, 2)}</pre></div>
      <div><p>{t("After")}</p><pre className="overflow-auto rounded bg-gray-100 p-2 text-xs">{JSON.stringify(event.after_data, null, 2)}</pre></div>
    </div>
  </details>;
}

export default function StaffPage() {
  const { t, locale, language } = useLanguage();
  const [mode, setMode] = useState<"employee" | "manager">("employee");
  const [code, setCode] = useState("");
  const [secret, setSecret] = useState("");
  const [manager, setManager] = useState<Credentials | null>(null);
  const [week, setWeek] = useState(mondayInCharlotte);
  const [reportWeek, setReportWeek] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [employee, setEmployee] = useState<DraftEmployee>(emptyEmployee);
  const [correction, setCorrection] = useState<Correction | null>(null);
  const [notice, setNotice] = useState("");
  const [punch, setPunch] = useState<{ name: string; status: string; at: string; emailReceipt?: "accepted" | "failed" | "disabled" } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const generation = useRef(0);

  function clear() {
    generation.current++;
    setManager(null); setReport(null); setReportWeek(""); setSelectedEmployeeId(null); setCode(""); setSecret("");
    setCorrection(null); setEmployee(emptyEmployee()); setPunch(null); setNotice(""); setError("");
  }

  useEffect(() => {
    if (!manager) return;
    const logout = () => { generation.current++; setManager(null); setReport(null); setReportWeek(""); setSelectedEmployeeId(null); setCorrection(null); setEmployee(emptyEmployee()); setSecret(""); setCode(""); setNotice(""); setError(""); };
    // A brief browser tab switch is not a sign-out. Time away still counts
    // toward the five-minute idle limit, including when Safari suspends timers.
    const idleLimit = 5 * 60 * 1000;
    let lastActivity = Date.now();
    let timer: number | undefined;
    const check = () => {
      window.clearTimeout(timer);
      const remaining = idleLimit - (Date.now() - lastActivity);
      if (remaining <= 0) logout();
      else timer = window.setTimeout(check, remaining);
    };
    const activity = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastActivity >= idleLimit) { check(); return; }
      lastActivity = Date.now();
      check();
    };
    const visibility = () => { if (document.visibilityState === "visible") check(); };
    const restored = (event: PageTransitionEvent) => { if (event.persisted) logout(); };
    const events = ["pointerdown", "keydown", "wheel", "input"] as const;
    for (const event of events) window.addEventListener(event, activity, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pageshow", restored);
    check();
    return () => {
      window.clearTimeout(timer);
      for (const event of events) window.removeEventListener(event, activity);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pageshow", restored);
    };
  }, [manager]);
  useEffect(() => {
    if (!punch) return;
    const timer = window.setTimeout(() => setPunch(null), 12000);
    return () => window.clearTimeout(timer);
  }, [punch]);

  async function run(work: (current: () => boolean) => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true); setError(""); setNotice("");
    const id = generation.current;
    const current = () => generation.current === id;
    try { await work(current); }
    catch (e) { if (current()) setError(e instanceof Error ? e.message : "Unable to process time tracking request."); }
    finally { pending.current = false; setBusy(false); }
  }
  function punchAction(action: string) {
    const credentials: Credentials = { role: "employee", code: code.trim(), credential: secret };
    setPunch(null); setSecret(""); setCode("");
    void run(async current => {
      const result = await (await command(credentials, action)).json();
      if (current()) setPunch(result);
    });
  }
  async function load(credentials: Credentials, selected: string, current: () => boolean) {
    const value: Report = await (await command(credentials, "report", { week: selected })).json();
    if (current()) { setReport(value); setReportWeek(selected); setWeek(selected); setManager(credentials); setCorrection(null); setSelectedEmployeeId(id => value.employees.some(e => e.id === id) ? id : null); }
  }
  function login(e: FormEvent) {
    e.preventDefault();
    const creds: Credentials = { role: "manager", code: code.trim(), credential: secret };
    setSecret("");
    void run(current => load(creds, week, current));
  }
  function saveEmployee(e: FormEvent) {
    e.preventDefault();
    if (!manager) return;
    const payload = { code: employee.code.trim().toLowerCase(), name: employee.name.trim(), pin: employee.pin, hourly_cents: Math.round(Number(employee.rate) * 100), active: employee.active, ...(report?.email_contacts_supported ? { contact_email: employee.email.trim(), email_receipts: employee.receipts, receipt_language: employee.receiptLanguage } : {}) };
    void run(async current => {
      await command(manager, "save_employee", payload);
      if (!current()) return;
      setEmployee(emptyEmployee()); setNotice("Employee saved.");
      await load(manager, reportWeek, current);
    });
  }
  function beginCorrection(e: Employee, s?: Shift) {
    setSelectedEmployeeId(e.id);
    setCorrection({ code: e.code, shift: s, started_at: s ? localIso(s.started_at) : "", ended_at: s?.ended_at ? localIso(s.ended_at) : "",
      breaks: s?.breaks.map(b => ({ ...b, start: localIso(b.start), end: b.end ? localIso(b.end) : "" })) ?? [], reason: "" });
  }
  function correct(e: FormEvent) {
    e.preventDefault();
    if (!manager || !correction) return;
    if (!isoValid(correction.started_at) || !isoValid(correction.ended_at) || correction.breaks.some(b => !isoValid(b.start) || !isoValid(b.end ?? ""))) { setError("Invalid shift times."); return; }
    void run(async current => {
      await command(manager, "correct_shift", { ...correction, shift: undefined, shift_id: correction.shift?.id, original: correction.shift });
      if (!current()) return;
      setNotice("Shift saved.");
      await load(manager, reportWeek, current);
    });
  }
  function exportReport() {
    if (!manager) return;
    void run(async current => {
      const response = await command(manager, "export", { week: reportWeek });
      const blob = await response.blob();
      if (!current()) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = `payroll-${reportWeek}.csv`; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  function printReport() {
    if (!manager || !report || report.shifts.some(s => !s.ended_at)) return;
    void run(async current => {
      const fresh: Report = await (await command(manager, "report", { week: reportWeek })).json();
      if (!current()) return;
      // Commit the refreshed snapshot before the browser captures the print layout.
      flushSync(() => setReport(fresh));
      if (fresh.shifts.some(s => !s.ended_at)) throw new Error("Close open shifts before exporting.");
      window.print();
    });
  }
  function emailReport() {
    if (!manager || !report?.payroll_email_to || report.shifts.some(s => !s.ended_at)) return;
    const recipient = report.payroll_email_to;
    if (!window.confirm(`${t("Send confidential payroll report to")}: ${recipient}\n${reportWeek} – ${addCalendarDays(reportWeek, 6)}`)) return;
    void run(async current => {
      await command(manager, "email_payroll", { week: reportWeek, recipient, language });
      if (current()) setNotice("Payroll email submitted. Check the recipient's inbox.");
    });
  }
  const dateTime = (v: string) => new Date(v).toLocaleString(locale, { timeZone: "America/New_York" });
  const dollars = (cents: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(cents / 100);

  const selectedEmployee = report?.employees.find(e => e.id === selectedEmployeeId);
  const visibleShifts = report?.shifts.filter(s => !selectedEmployeeId || s.employee_id === selectedEmployeeId) ?? [];

  const printable = manager && report && !report.shifts.some(s => !s.ended_at) ? payrollSummary(report) : null;

  return <div className="space-y-5">
    <header><h1 className="font-serif text-3xl font-semibold">{t("Employee clock")}</h1><p className="text-[var(--muted)]">{t("Time tracking")} · Charlotte</p></header>
    <div className="flex gap-2">
      <button className={mode === "employee" ? primary : secondary} disabled={busy} onClick={() => { clear(); setMode("employee"); }}>{t("Employee clock")}</button>
      <button className={mode === "manager" ? primary : secondary} disabled={busy} onClick={() => { clear(); setMode("manager"); }}>{t("Manager reports")}</button>
    </div>
    {error && <p role="alert" className="rounded-xl bg-red-100 p-3 text-red-900">{t(error)}</p>}
    {notice && <p role="status" className="rounded-xl bg-green-100 p-3 text-green-900">{t(notice)}</p>}
    {mode === "employee" ? <section className={panel + " max-w-lg"}>
      <h2 className="text-xl font-semibold">{t("Enter your employee code and PIN")}</h2>
      <label className="block">{t("Employee code")}<input className={input} value={code} onChange={e => setCode(e.target.value)} autoCapitalize="none" autoComplete="off" maxLength={32} /></label>
      <label className="block">{t("PIN (6–8 digits)")}<input className={input} type="password" inputMode="numeric" autoComplete="off" value={secret} maxLength={8} onChange={e => setSecret(e.target.value.replace(/\D/g, ""))} /></label>
      <div className="grid grid-cols-2 gap-3">
        {employeeActions.map(([action, name]) => <button key={action} className={action === "clock_in" ? "rounded-xl bg-green-700 px-4 py-4 font-semibold text-white disabled:opacity-50" : action === "clock_out" ? "rounded-xl bg-[var(--maroon)] px-4 py-4 font-semibold text-white disabled:opacity-50" : secondary}
          disabled={busy || !/^[a-z0-9_-]{2,32}$/i.test(code.trim()) || !/^\d{6,8}$/.test(secret)} onClick={() => punchAction(action)}>{t(name)}</button>)}
      </div>
      <p className="text-sm text-[var(--muted)]">{t("End your break before clocking out. Breaks shorter than 30 minutes are counted as paid.")}</p>
      {punch && <div role="status" className="rounded-xl bg-green-100 p-4 text-green-900"><strong>{punch.name} · {t(punch.status)}</strong><p>{dateTime(punch.at)}</p>{punch.emailReceipt && <p className="text-sm mt-1">{t(punch.emailReceipt === "accepted" ? "Email receipt submitted." : punch.emailReceipt === "failed" ? "Punch saved. Email receipt could not be confirmed." : "Punch saved. Email receipts are not enabled.")}</p>}</div>}
    </section> : !manager || !report ? <form onSubmit={login} className={panel + " max-w-lg"}>
      <h2 className="text-xl font-semibold">{t("Manager sign in")}</h2>
      <label className="block">{t("Manager code")}<input className={input} required autoComplete="username" value={code} onChange={e => setCode(e.target.value)} /></label>
      <label className="block">{t("Manager password")}<input className={input} type="password" required minLength={16} maxLength={72} autoComplete="current-password" value={secret} onChange={e => setSecret(e.target.value)} /></label>
      <label className="block">{t("Week starting Monday")}<input className={input} type="date" required value={week} onChange={e => setWeek(e.target.value)} /></label>
      <button className={primary} disabled={busy}>{t("Sign in")}</button>
    </form> : <>
      <section className={panel}>
        <div className="flex flex-wrap justify-between gap-3"><h2 className="text-xl font-semibold">{t("Manager overview")}</h2><button className={secondary} onClick={clear}>{t("Sign out")}</button></div>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <label className="block min-w-0">{t("Week starting Monday")}<input className={input} type="date" value={week} onChange={e => setWeek(e.target.value)} /></label>
          <button className={primary} disabled={busy} onClick={() => void run(current => load(manager, week, current))}>{t("Load week")}</button>
        </div>
        <div className="flex flex-wrap gap-3">
          <button className={secondary} disabled={busy} onClick={() => void run(current => load(manager, addCalendarDays(reportWeek, -7), current))}>{t("Previous week")}</button>
          <button className={secondary} disabled={busy} onClick={() => void run(current => load(manager, addCalendarDays(reportWeek, 7), current))}>{t("Next week")}</button>
          <button className={secondary} disabled={busy} onClick={() => void run(current => load(manager, mondayInCharlotte(), current))}>{t("This week")}</button>
          <button className={secondary} disabled={busy} onClick={() => void run(current => load(manager, reportWeek, current))}>{t("Refresh")}</button>
          <button className={secondary} disabled={busy || report.shifts.some(s => !s.ended_at)} onClick={exportReport}>{t("Export payroll CSV")}</button>
          <button className={secondary} disabled={busy || report.shifts.some(s => !s.ended_at)} onClick={printReport}>{t("Print payroll")}</button>
          <button className={secondary} disabled={busy || !report.payroll_email_to || report.shifts.some(s => !s.ended_at)} onClick={emailReport}>{t("Email payroll")}</button>
        </div>
        <p className="text-sm text-[var(--muted)]">{report.payroll_email_to ? <>{t("Payroll email recipient")}: {report.payroll_email_to}</> : t("Payroll email requires an authorized recipient and email service setup.")}</p>
        <p className="text-sm text-[var(--muted)]">{reportWeek} · {t("Monday–Sunday, Charlotte time. Estimated gross pay excludes taxes and tips.")}</p>
        {report.shifts.some(s => !s.ended_at) && <p className="text-sm text-red-700">{t("Close open shifts before exporting.")}</p>}
        <ManagerOverview report={report} week={reportWeek} selectedEmployeeId={selectedEmployeeId} onSelectEmployee={id => { setSelectedEmployeeId(id); setCorrection(null); }} />
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold">{t("Employees")}</h2>
        {report.email_contacts_supported && !report.email_delivery_enabled && <p className="text-sm text-[var(--muted)]">{t("Email receipts require email service setup. Clock punches still work.")}</p>}
        <div className="grid gap-2 sm:grid-cols-2">{report.employees.map(e => <div key={e.id} className="rounded-xl border border-[var(--border)] p-3">
          <p className="font-semibold">{e.name} · {e.code}</p><p className="text-sm">{dollars(e.hourly_cents)}/h · {t(e.active ? "Active" : "Inactive")}</p>
          <div className="mt-2 flex flex-wrap gap-2"><button className={secondary} onClick={() => setEmployee({ code: e.code, name: e.name, rate: (e.hourly_cents / 100).toFixed(2), active: e.active, pin: "", email: e.contact_email ?? "", receipts: e.email_receipts ?? false, receiptLanguage: e.receipt_language ?? "en" })}>{t("Edit employee")}</button><button className={secondary} onClick={() => beginCorrection(e)}>{t("Add missing shift")}</button></div>
        </div>)}</div>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={saveEmployee}>
          <label>{t("Employee code")}<input className={input} required pattern="[a-z0-9_-]{2,32}" value={employee.code} onChange={e => setEmployee({ ...employee, code: e.target.value })} /></label>
          <label>{t("Employee name")}<input className={input} required maxLength={100} value={employee.name} onChange={e => setEmployee({ ...employee, name: e.target.value })} /></label>
          <label>{t("New PIN (blank keeps existing)")}<input className={input} type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{6,8}" value={employee.pin} onChange={e => setEmployee({ ...employee, pin: e.target.value })} /></label>
          <label>{t("Hourly rate ($)")}<input className={input} type="number" min="0" max="10000" step="0.01" required value={employee.rate} onChange={e => setEmployee({ ...employee, rate: e.target.value })} /></label>
            {report.email_contacts_supported && <>
            <label className="min-w-0">{t("Email (optional)")}<input className={input} type="email" autoComplete="off" maxLength={254} required={employee.receipts} value={employee.email} onChange={e => setEmployee({ ...employee, email: e.target.value, receipts: false })} /></label>
            <label className="min-w-0">{t("Receipt language")}<select className={input} value={employee.receiptLanguage} onChange={e => setEmployee({ ...employee, receiptLanguage: e.target.value === "es" ? "es" : "en" })}><option value="en">English</option><option value="es">Español</option></select></label>
            <label className="flex items-start gap-2 sm:col-span-2"><input className="mt-1" type="checkbox" checked={employee.receipts} onChange={e => setEmployee({ ...employee, receipts: e.target.checked })} />{t("Employee agreed to email receipts and confirmed this address.")}</label>
          </>}
        <label className="flex items-center gap-2"><input type="checkbox" checked={employee.active} onChange={e => setEmployee({ ...employee, active: e.target.checked })} />{t("Active")}</label>
          <div className="flex gap-2"><button className={primary} disabled={busy}>{t("Save employee")}</button><button className={secondary} type="button" onClick={() => setEmployee(emptyEmployee())}>{t("Clear")}</button></div>
        </form>
      </section>
      <section id="staff-timecards" className={panel + " scroll-mt-4"}>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{t("Timecards")}{selectedEmployee ? " · " + selectedEmployee.name : ""}</h2>
          {selectedEmployee && <button className={secondary} onClick={() => { setSelectedEmployeeId(null); setCorrection(null); }}>{t("Show all employees")}</button>}</div>
        {visibleShifts.length === 0 && <p>{t("No shifts this week.")}</p>}
        {visibleShifts.map(s => {
          const e = report.employees.find(e => e.id === s.employee_id);
          return <article key={s.id} className="rounded-xl border border-[var(--border)] p-3 space-y-2">
            <p className="font-semibold">{e?.name} · {shiftHours(s, report).toFixed(2)} h</p>
            <p>{dateTime(s.started_at)} – {s.ended_at ? dateTime(s.ended_at) : t("Open shift")}</p>
            {s.breaks.map((b, i) => <p key={i} className="text-sm text-[var(--muted)]">{t(b.paid ? "Paid break" : "Meal break")}: {dateTime(b.start)} – {b.end ? dateTime(b.end) : t("On break")}</p>)}
            {e && <button className={secondary} onClick={() => beginCorrection(e, s)}>{t("Correct shift")}</button>}
          </article>;
        })}
        {correction && <form className="rounded-xl border border-[var(--border)] p-4 space-y-3" onSubmit={correct}>
          <h3 className="font-semibold">{t("Correct shift")} · {correction.code}</h3>
          <p className="text-sm text-[var(--muted)]">{t("Enter timestamps with an explicit offset, for example 2026-12-27T08:00:00-05:00 (Charlotte winter).")}</p>
          <label className="block">{t("Clock in")}<input className={input} required value={correction.started_at} onChange={e => setCorrection({ ...correction, started_at: e.target.value })} /></label>
          <label className="block">{t("Clock out")}<input className={input} required value={correction.ended_at} onChange={e => setCorrection({ ...correction, ended_at: e.target.value })} /></label>
          {correction.breaks.map((b, i) => <div key={i} className="grid gap-2 sm:grid-cols-2 rounded-lg bg-gray-50 p-3">
            <label>{t("Break start")}<input className={input} required value={b.start} onChange={e => setCorrection({ ...correction, breaks: correction.breaks.map((x, j) => j === i ? { ...x, start: e.target.value } : x) })} /></label>
            <label>{t("Break end")}<input className={input} required value={b.end ?? ""} onChange={e => setCorrection({ ...correction, breaks: correction.breaks.map((x, j) => j === i ? { ...x, end: e.target.value } : x) })} /></label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={b.paid} onChange={e => setCorrection({ ...correction, breaks: correction.breaks.map((x, j) => j === i ? { ...x, paid: e.target.checked } : x) })} />{t("Paid break")}</label>
            <button type="button" className={secondary} onClick={() => setCorrection({ ...correction, breaks: correction.breaks.filter((_, j) => j !== i) })}>{t("Remove break")}</button>
          </div>)}
          <button type="button" className={secondary} onClick={() => setCorrection({ ...correction, breaks: [...correction.breaks, { start: "", end: "", paid: true }] })}>{t("Add break")}</button>
          <label className="block">{t("Reason")}<textarea className={input} required minLength={3} maxLength={500} value={correction.reason} onChange={e => setCorrection({ ...correction, reason: e.target.value })} /></label>
          <div className="flex gap-2"><button className={primary} disabled={busy}>{t("Save correction")}</button><button type="button" className={secondary} onClick={() => setCorrection(null)}>{t("Cancel")}</button></div>
        </form>}
      </section>
      {printable && <section className="staff-payroll-print">
        <h1>Jonny&apos;s Bakery · {t("Weekly payroll")}</h1>
        <p>{reportWeek} – {addCalendarDays(reportWeek, 6)} · Charlotte</p>
        <p>{t("Updated")}: {dateTime(report.asOf)} · {t("Confidential payroll report")}</p>
        <table>
          <thead><tr>{["Employee code", "Employee", "Regular hours", "Overtime hours", "Total hours", "Estimated gross"].map(label => <th key={label}>{t(label)}</th>)}</tr></thead>
          <tbody>{printable.rows.map(row => <tr key={row.employee.id}><td>{row.employee.code}</td><td>{row.employee.name}</td><td>{row.regular.toFixed(4)}</td><td>{row.overtime.toFixed(4)}</td><td>{row.hours.toFixed(4)}</td><td>{dollars(row.grossCents)}</td></tr>)}</tbody>
          <tfoot><tr><th colSpan={2}>{t("Total")}</th><td>{printable.totals.regular.toFixed(4)}</td><td>{printable.totals.overtime.toFixed(4)}</td><td>{printable.totals.hours.toFixed(4)}</td><td>{dollars(printable.totals.grossCents)}</td></tr></tfoot>
        </table>
        <p>{t("Estimated gross excludes taxes, tips and other payroll adjustments.")}</p>
      </section>}
      <section className={panel}><h2 className="text-xl font-semibold">{t("Audit history")}</h2>{report.audit.length ? report.audit.map(event => <AuditItem key={event.id} event={event} />) : <p>{t("No activity this week.")}</p>}</section>
    </>}
  </div>;
}
