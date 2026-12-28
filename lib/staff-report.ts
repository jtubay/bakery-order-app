export type Break = { start: string; end: string | null; paid: boolean };
export type Shift = {
  id: string; employee_id: string; started_at: string; ended_at: string | null;
  hourly_cents: number; breaks: Break[];
};
export type Employee = { id: string; code: string; name: string; hourly_cents: number; active: boolean; contact_email?: string | null; email_receipts?: boolean; receipt_language?: "en" | "es" };
export type Audit = {
  id: number; actor_code: string; employee_code: string; action: string; occurred_at: string;
  reason: string | null; before_data: unknown; after_data: unknown;
};
export type Report = { employees: Employee[]; shifts: Shift[]; audit: Audit[]; start: string; end: string; asOf: string; email_contacts_supported?: boolean; email_delivery_enabled?: boolean; payroll_email_to?: string | null };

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

/** Move a calendar date without depending on the device's time zone. */
export function addCalendarDays(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const charlotteClock = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", hourCycle: "h23", hour: "2-digit",
  timeZoneName: "longOffset",
});

/** Charlotte midnight, including on the day the UTC offset changes. */
function charlotteMidnight(date: string) {
  const utc = Date.parse(date + "T00:00:00Z");
  // Probe 05:00 UTC, which is local midnight or 01:00 in modern Charlotte.
  // The hour, rather than the offset at noon, handles DST transition dates.
  const hour = Number(charlotteClock.formatToParts(new Date(utc + 5 * msHour)).find(p => p.type === "hour")?.value);
  return new Date(utc + (5 - hour) * msHour).toISOString();
}

export function dailyEmployeeHours(report: Report, employeeId: string, week: string) {
  const shifts = report.shifts.filter(s => s.employee_id === employeeId);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addCalendarDays(week, i);
    const start = charlotteMidnight(date);
    const end = charlotteMidnight(addCalendarDays(date, 1));
    return {
      date,
      hours: shifts.reduce((sum, s) => sum + shiftHours(s, { start, end, asOf: report.asOf }), 0),
    };
  });
}

/** A report is a snapshot, not a live attendance feed. */
export function employeeShiftStatus(report: Report, employeeId: string, week: string) {
  const shifts = report.shifts.filter(s => s.employee_id === employeeId);
  const open = shifts.find(s => !s.ended_at);
  if (week !== mondayInCharlotte(new Date(report.asOf))) {
    return open ? "Open shift" : shifts.length ? "Closed shifts" : "No shifts";
  }
  if (!open) return "Clocked out";
  return open.breaks.at(-1)?.end === null ? "On break" : "Clocked in";
}

export function teamTotals(report: Report) {
  return summarize(report).reduce((total, row) => ({
    hours: total.hours + row.hours,
    overtime: total.overtime + row.overtime,
    worked: total.worked + Number(row.hours > 0),
    open: total.open + Number(row.open),
  }), { hours: 0, overtime: 0, worked: 0, open: 0 });
}

export type EmailReceipt = {
  email: string; name: string; language: "en" | "es"; action: "clock_in" | "clock_out";
  at: string; start: string; end: string; shifts: Shift[]; shift: Shift;
};

/** Only called by the server with an authenticated employee's own receipt data. */
export function staffReceiptEmail(receipt: EmailReceipt) {
  const spanish = receipt.language === "es";
  const locale = spanish ? "es-US" : "en-US";
  const fmt = new Intl.DateTimeFormat(locale, { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" });
  const number = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const at = fmt.format(new Date(receipt.at));
  const clockIn = receipt.action === "clock_in";
  const subject = clockIn ? (spanish ? "Jonny’s Bakery: entrada registrada" : "Jonny’s Bakery: clock-in confirmed")
    : (spanish ? "Jonny’s Bakery: salida y horas del día" : "Jonny’s Bakery: clock-out and daily hours");
  const lines = [
    spanish ? `Hola ${receipt.name},` : `Hi ${receipt.name},`,
    "",
    clockIn ? (spanish ? `Entrada registrada: ${at}` : `Clocked in: ${at}`)
      : (spanish ? `Salida registrada: ${at}` : `Clocked out: ${at}`),
  ];
  if (!clockIn) {
    const daily = receipt.shifts.reduce((sum, shift) => sum + shiftHours(shift, { start: receipt.start, end: receipt.end, asOf: receipt.at }), 0);
    const shift = shiftHours(receipt.shift, { start: receipt.shift.started_at, end: receipt.at, asOf: receipt.at });
    lines.push(spanish ? `Horas trabajadas en este turno: ${number.format(shift)} h` : `This shift: ${number.format(shift)} h`,
      spanish ? `Total de horas de hoy: ${number.format(daily)} h` : `Total worked today: ${number.format(daily)} h`,
      spanish ? "Total hasta esta salida, descontando comidas no pagadas elegibles." : "Total as of this clock-out, excluding eligible unpaid meals.");
  }
  lines.push("", spanish ? "Horario de Charlotte. Si hay un error, avisa a tu gerente." : "Charlotte time. If anything is incorrect, contact your manager.");
  return { subject, text: lines.join("\n") };
}

/** Full weekly payroll snapshot, using the same calculations as the CSV. */
export function payrollSummary(report: Report) {
  if (report.shifts.some(s => !s.ended_at)) throw new Error("Close open shifts before exporting.");
  const rows = summarize(report);
  const totals = rows.reduce((total, row) => ({
    regular: total.regular + row.regular, overtime: total.overtime + row.overtime,
    hours: total.hours + row.hours, grossCents: total.grossCents + row.grossCents,
  }), { regular: 0, overtime: 0, hours: 0, grossCents: 0 });
  return { rows, totals };
}

/** Only one administrator-configured address; no arbitrary payroll recipients. */
export function payrollRecipient(value: string | undefined) {
  const address = value?.trim() ?? "";
  return address.length <= 254 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(address) ? address : null;
}

export function payrollEmail(report: Report, week: string, language: "en" | "es") {
  const { totals } = payrollSummary(report);
  const es = language === "es";
  const money = new Intl.NumberFormat(es ? "es-US" : "en-US", { style: "currency", currency: "USD" });
  const period = week + " – " + addCalendarDays(week, 6);
  const subject = (es ? "Jonny’s Bakery: nómina semanal " : "Jonny’s Bakery: weekly payroll ") + period;
  const text = [
    es ? "Informe confidencial de nómina. Solo para destinatarios autorizados." : "Confidential payroll report. Authorized recipients only.",
    (es ? "Semana: " : "Week: ") + period + " (Charlotte)",
    (es ? "Horas regulares: " : "Regular hours: ") + totals.regular.toFixed(4),
    (es ? "Horas extra: " : "Overtime hours: ") + totals.overtime.toFixed(4),
    (es ? "Horas totales: " : "Total hours: ") + totals.hours.toFixed(4),
    (es ? "Bruto estimado: " : "Estimated gross: ") + money.format(totals.grossCents / 100),
    (es ? "Datos al: " : "Snapshot as of: ") + new Date(report.asOf).toLocaleString(es ? "es-US" : "en-US", { timeZone: "America/New_York" }) + " (Charlotte)",
    es ? "El CSV adjunto incluye el desglose por empleado. No incluye impuestos, propinas ni otros ajustes de nómina." : "The attached CSV contains the employee breakdown. Excludes taxes, tips and other payroll adjustments.",
  ].join("\n");
  return { subject, text, csv: payrollCsv(report, week), filename: `payroll-${week}.csv` };
}
