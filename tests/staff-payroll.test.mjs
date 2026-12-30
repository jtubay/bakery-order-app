import test from "node:test";
import assert from "node:assert/strict";
import { payrollCsv, payrollEmail, payrollRecipient, payrollSummary } from "../lib/staff-report.ts";

const employee = { id: "e", code: "e1", name: "Test Staff", hourly_cents: 2000, active: true, contact_email: "private@example.com" };
const week = "2026-12-28";
const report = {
  employees: [employee, { ...employee, id: "f", code: "e2", name: "Second Staff" }],
  shifts: [{ id: "s", employee_id: "e", started_at: "2026-12-28T05:00:00Z", ended_at: "2026-12-30T02:00:00Z", hourly_cents: 2000, breaks: [] }],
  audit: [{ reason: "private audit" }],
  start: "2026-12-28T05:00:00Z", end: "2027-01-04T05:00:00Z", asOf: "2027-01-04T05:00:00Z",
};
test("print and email payroll use identical full-roster totals and CSV", () => {
  const { rows, totals } = payrollSummary(report);
  assert.equal(rows.length, 2);
  assert.deepEqual(totals, { hours: 45, basePayCents: 90000 });
  const email = payrollEmail(report, week, "en");
  assert.equal(email.csv, payrollCsv(report, week));
  assert.doesNotMatch(email.text + email.csv, /Overtime hours|Regular hours|Horas extra|Horas regulares|Estimated gross/);
  assert.equal(email.filename, "payroll-2026-12-28.csv");
  assert.match(email.subject, /2026-12-28 – 2027-01-03/);
  assert.match(email.text, /Base pay estimate: \$900\.00/);
  assert.doesNotMatch(email.text + email.csv, /private@example.com|private audit/);
});
test("open shifts block print and email", () => {
  const open = { ...report, shifts: [{ ...report.shifts[0], ended_at: null }] };
  assert.throws(() => payrollSummary(open), /Close open shifts/);
  assert.throws(() => payrollEmail(open, week, "en"), /Close open shifts/);
});
test("Spanish payroll body preserves the same attachment", () => {
  const email = payrollEmail(report, week, "es");
  assert.match(email.subject, /nómina semanal/);
  assert.match(email.text, /Horas totales: 45\.0000/);
  assert.equal(email.csv, payrollCsv(report, week));
});
test("configured recipient must be a single address, not an address list or header", () => {
  assert.equal(payrollRecipient(" payroll@example.com "), "payroll@example.com");
  for (const value of [undefined, "", "a@example.com,b@example.com", "a@example.com\nb@example.com", "Name <a@example.com>", "a@localhost"]) assert.equal(payrollRecipient(value), null);
});
