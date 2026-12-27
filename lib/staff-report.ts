export type Break = { start: string; end: string | null; paid: boolean };
export type Shift = {
  id: string; employee_id: string; started_at: string; ended_at: string | null;
  hourly_cents: number; breaks: Break[];
};
export type Employee = { id: string; code: string; name: string; hourly_cents: number; active: boolean };
export type Audit = {
  id: number; actor_code: string; employee_code: string; action: string; occurred_at: string;
  reason: string | null; before_data: unknown; after_data: unknown;
};
export type Report = { employees: Employee[]; shifts: Shift[]; audit: Audit[]; start: string; end: string; asOf: string };

const msHour = 3600000;
const time = (s: string) => new Date(s).getTime();
export function shiftHours(shift: Shift, report: Pick<Report, "start" | "end" | "asOf">) {
  const start = Math.max(time(shift.started_at), time(report.start));
  const end = Math.min(time(shift.ended_at ?? report.asOf), time(report.end), time(report.asOf));
  let worked = Math.max(0, end - start);
  for (const b of shift.breaks) {
    // Short and unfinished breaks remain paid; only completed meal breaks >=30 min are deducted.
    if (b.paid || !b.end || time(b.end) - time(b.start) < 30 * 60000) continue;
    worked -= Math.max(0, Math.min(end, time(b.end)) - Math.max(start, time(b.start)));
  }
  return Math.max(0, worked) / msHour;
}

export function summarize(report: Report) {
  return report.employees.map(employee => {
    const shifts = report.shifts.filter(s => s.employee_id === employee.id);
    const hours = shifts.reduce((sum, s) => sum + shiftHours(s, report), 0);
    const baseCents = shifts.reduce((sum, s) => sum + shiftHours(s, report) * s.hourly_cents, 0);
    const overtime = Math.max(0, hours - 40);
    // Straight-time earnings plus half the weighted average rate for overtime.
    const grossCents = Math.round(baseCents + (hours ? baseCents / hours * overtime / 2 : 0));
    return { employee, hours, regular: Math.min(hours, 40), overtime, grossCents, open: shifts.some(s => !s.ended_at) };
  });
}

export function mondayInCharlotte(now = new Date()) {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: string) => date.find(p => p.type === type)?.value;
  const d = new Date(`${get("year")}-${get("month")}-${get("day")}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

function csvCell(value: string | number) {
  let text = String(value);
  // Protect against spreadsheet formula injection, including whitespace-prefixed values.
  if (typeof value === "string" && /^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function payrollCsv(report: Report, week: string) {
  if (report.shifts.some(s => !s.ended_at)) throw new Error("Close open shifts before exporting.");
  const rows = [
    ["Week starting (Charlotte)", "Employee code", "Employee name", "Regular hours", "Overtime hours", "Total hours", "Estimated gross USD"],
    ...summarize(report).map(r => [week, r.employee.code, r.employee.name, r.regular.toFixed(4), r.overtime.toFixed(4), r.hours.toFixed(4), (r.grossCents / 100).toFixed(2)]),
  ];
  return "\uFEFF" + rows.map(r => r.map(csvCell).join(",")).join("\r\n");
}
