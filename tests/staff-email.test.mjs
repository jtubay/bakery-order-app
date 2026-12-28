import test from "node:test";
import assert from "node:assert/strict";
import { staffReceiptEmail } from "../lib/staff-report.ts";

const shift = (id, started_at, ended_at, breaks = []) => ({ id, employee_id: "e", started_at, ended_at, hourly_cents: 2000, breaks });
const a = shift("one", "2026-12-28T13:00:00Z", "2026-12-28T17:00:00Z", [
  { start: "2026-12-28T15:00:00Z", end: "2026-12-28T15:30:00Z", paid: false },
]);
const b = shift("two", "2026-12-28T18:00:00Z", "2026-12-28T20:00:00Z", [
  { start: "2026-12-28T19:00:00Z", end: "2026-12-28T19:10:00Z", paid: false },
]);
const receipt = { email: "test@example.com", name: "Jean", language: "en", action: "clock_out",
  at: b.ended_at, start: "2026-12-28T05:00:00Z", end: "2026-12-29T05:00:00Z", shift: b, shifts: [a,b] };

test("clock-out totals include both shifts and deduct only eligible meals", () => {
  const result = staffReceiptEmail(receipt);
  assert.match(result.text, /This shift: 2.00 h/);
  assert.match(result.text, /Total worked today: 5.50 h/);
  assert.doesNotMatch(result.text, /test@example.com|2000/);
});
test("clock-in receipt confirms timestamp without hours", () => {
  const result = staffReceiptEmail({ ...receipt, action: "clock_in", at: a.started_at });
  assert.match(result.subject, /clock-in confirmed/);
  assert.doesNotMatch(result.text, /Total worked today/);
});
test("overnight shift clips today's total but shows full shift", () => {
  const overnight = shift("night", "2026-12-28T03:00:00Z", "2026-12-28T08:00:00Z");
  const result = staffReceiptEmail({ ...receipt, at: overnight.ended_at, shift: overnight, shifts: [overnight] });
  assert.match(result.text, /This shift: 5.00 h/);
  assert.match(result.text, /Total worked today: 3.00 h/);
});
test("Spanish receipt uses Spanish labels", () => {
  const result = staffReceiptEmail({ ...receipt, language: "es" });
  assert.match(result.subject, /salida y horas del día/);
  assert.match(result.text, /Total de horas de hoy/);
});
