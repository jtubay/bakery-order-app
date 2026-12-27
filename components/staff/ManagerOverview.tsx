"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/language";
import { dailyEmployeeHours, employeeShiftStatus, mondayInCharlotte, summarize, teamTotals, type Report } from "@/lib/staff-report";

interface Props {
  report: Report;
  week: string;
  selectedEmployeeId: string | null;
  onSelectEmployee: (id: string | null) => void;
}
const field = "rounded-xl border border-[var(--border)] bg-white px-3 py-3 w-full";
const button = "rounded-lg border border-[var(--border)] bg-white px-3 py-2 font-medium text-[var(--navy)] hover:bg-[#f7f0e7]";
export default function ManagerOverview({ report, week, selectedEmployeeId, onSelectEmployee }: Props) {
  const { t, locale } = useLanguage();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const rows = summarize(report);
  const totals = teamTotals(report);
  const isCurrent = week === mondayInCharlotte(new Date(report.asOf));
  const money = (cents: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(cents / 100);
  const hours = (n: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  const selected = rows.find(r => r.employee.id === selectedEmployeeId);
  const filtered = rows.filter(r => {
    const query = search.trim().toLocaleLowerCase(locale);
    return (r.employee.name.toLocaleLowerCase(locale).includes(query) || r.employee.code.toLowerCase().includes(query)) &&
      (filter === "all" || (filter === "active" && r.employee.active) || (filter === "inactive" && !r.employee.active) || (filter === "open" && r.open));
  });
  const stats = [
    { label: "Employees with hours", value: String(totals.worked), color: "text-[var(--navy)]" },
    { label: "Total hours", value: hours(totals.hours), color: "text-[var(--navy)]" },
    { label: "Overtime hours", value: hours(totals.overtime), color: "text-[var(--maroon)]" },
    { label: "Open shifts", value: String(totals.open), color: "text-amber-800" },
  ];
  return <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {stats.map(stat => <div key={stat.label} className="min-w-0 rounded-xl border border-[var(--border)] bg-[#fcf8f1] p-4">
        <p className="text-sm text-[var(--muted)]">{t(stat.label)}</p>
        <p className={"mt-1 font-serif text-2xl font-semibold tabular-nums sm:text-3xl " + stat.color}>{stat.value}</p>
      </div>)}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-lg font-semibold">{t("Employee hours")}</h3>
      <p className="text-xs text-[var(--muted)]">{t("Updated")}: {new Date(report.asOf).toLocaleString(locale, { timeZone: "America/New_York" })}</p>
    </div>
    <div className="grid gap-2 sm:grid-cols-[1fr_180px]">
      <label className="sr-only" htmlFor="staff-search">{t("Search employees")}</label>
      <input id="staff-search" className={field} placeholder={t("Search employees")} value={search} onChange={e => setSearch(e.target.value)} />
      <label className="sr-only" htmlFor="staff-filter">{t("Filter employees")}</label>
      <select id="staff-filter" className={field} value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="all">{t("All employees")}</option><option value="active">{t("Active")}</option><option value="inactive">{t("Inactive")}</option><option value="open">{t("Open shifts")}</option>
      </select>
    </div>
    <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
      <table className="w-full min-w-[690px] text-sm text-left">
        <thead className="bg-[#fcf8f1] text-[var(--muted)]"><tr>
          {["Employee", isCurrent ? "Shift status" : "Week status", "Regular hours", "Overtime hours", "Total hours", "Estimated gross"].map((h,i) => <th key={h} scope="col" className={"p-3 " + (i >= 2 ? "text-right" : "")}>{t(h)}</th>)}
        </tr></thead>
        <tbody>{filtered.map(r => {
          const status = employeeShiftStatus(report, r.employee.id, week);
          const active = selectedEmployeeId === r.employee.id;
          const tone = status === "Clocked in" ? "bg-green-100 text-green-800" : status === "On break" || status === "Open shift" ? "bg-amber-100 text-amber-900" : "bg-stone-100 text-stone-700";
          return <tr key={r.employee.id} className={"border-t border-[var(--border)] " + (active ? "bg-[#f1f6fb]" : "")}>
            <th scope="row" className="p-3 font-normal"><button type="button" aria-pressed={active} className="text-left font-semibold text-[var(--navy)] underline decoration-transparent hover:decoration-current focus-visible:decoration-current" onClick={() => onSelectEmployee(active ? null : r.employee.id)}>{r.employee.name}</button><p className="text-xs text-[var(--muted)]">{r.employee.code} · {t(r.employee.active ? "Active" : "Inactive")}</p></th>
            <td className="p-3"><span className={"whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium " + tone}>{t(status)}</span></td>
            <td className="p-3 text-right tabular-nums">{hours(r.regular)}</td><td className="p-3 text-right tabular-nums">{hours(r.overtime)}</td><td className="p-3 text-right font-semibold tabular-nums">{hours(r.hours)}</td><td className="p-3 text-right tabular-nums">{money(r.grossCents)}</td>
          </tr>;
        })}</tbody>
      </table>
      {filtered.length === 0 && <p className="p-4 text-sm text-[var(--muted)]">{t("No matching employees.")}</p>}
    </div>
    {selected && <section aria-label={t("Employee details")} className="space-y-4 rounded-xl border border-[var(--border)] bg-[#fcf8f1] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h3 className="text-lg font-semibold">{selected.employee.name}</h3><p className="text-sm text-[var(--muted)]">{t("Hourly rate ($)")}: {money(selected.employee.hourly_cents)}</p></div>
        <button type="button" className={button} onClick={() => onSelectEmployee(null)}>{t("Show all employees")}</button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([["Regular hours", hours(selected.regular)], ["Overtime hours", hours(selected.overtime)], ["Total hours", hours(selected.hours)], ["Estimated gross", money(selected.grossCents)]]).map(([label,value]) => <div key={label}><p className="text-xs text-[var(--muted)]">{t(label)}</p><p className="text-lg font-semibold tabular-nums">{value}</p></div>)}
      </div>
      <h4 className="font-semibold">{t("Daily hours")}</h4>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {dailyEmployeeHours(report, selected.employee.id, week).map(day => <div key={day.date} className="rounded-lg border border-[var(--border)] bg-white p-2 text-center">
          <p className="text-xs text-[var(--muted)]">{new Date(day.date + "T12:00:00Z").toLocaleDateString(locale, { weekday: "short", month: "numeric", day: "numeric", timeZone: "America/New_York" })}</p>
          <p className="mt-1 font-semibold tabular-nums">{hours(day.hours)}</p>
        </div>)}
      </div>
      {selected.open && <p className="text-xs text-amber-900">{t("Hours include open shifts as of the last refresh.")}</p>}
      <a href="#staff-timecards" className="inline-block rounded-xl bg-[var(--navy)] px-4 py-3 font-semibold text-white">{t("View employee timecards")}</a>
    </section>}
  </div>;
}
