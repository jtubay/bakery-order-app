import test from "node:test";
import assert from "node:assert/strict";
import { summarize, shiftHours, mondayInCharlotte, payrollCsv, dailyEmployeeHours, employeeShiftStatus, teamTotals, addCalendarDays } from "../lib/staff-report.ts";
const employee = { id: "e", name: "=SUM(1,2)", code: "emp1", hourly_cents: 2000, active: true };
const start = "2026-12-21T05:00:00Z";
const end = "2026-12-28T05:00:00Z";
const report = { employees: [employee], shifts: [], audit: [], start, end, asOf: end };
const shift = (started_at, ended_at, breaks = [], hourly_cents = 2000) => ({ id: "s", employee_id: "e", started_at, ended_at, hourly_cents, breaks });
test("weekly overtime and gross for 45 hours", () => {
  const r = summarize({ ...report, shifts: [shift(start, "2026-12-23T02:00:00Z")] })[0];
  assert.equal(r.hours,45); assert.equal(r.regular,40); assert.equal(r.overtime,5); assert.equal(r.grossCents,95000);
});
test("paid and short meal breaks count, completed meal deducted", () => {
  const s=shift(start,"2026-12-21T13:00:00Z",[
    {start:"2026-12-21T06:00:00Z",end:"2026-12-21T06:15:00Z",paid:true},
    {start:"2026-12-21T07:00:00Z",end:"2026-12-21T07:15:00Z",paid:false},
    {start:"2026-12-21T09:00:00Z",end:"2026-12-21T09:30:00Z",paid:false},
  ]);
  assert.equal(shiftHours(s,report),7.5);
});
test("overnight shift clipped at week boundary including overlapping meal", () => {
  const s=shift("2026-12-21T03:00:00Z","2026-12-21T07:00:00Z",[{start:"2026-12-21T04:45:00Z",end:"2026-12-21T05:15:00Z",paid:false}]);
  assert.equal(shiftHours(s,report),1.75);
});
test("open shifts provisional and export blocked", () => {
  const r={...report,asOf:"2026-12-21T07:00:00Z",shifts:[shift(start,null)]};
  assert.equal(summarize(r)[0].hours,2);
  assert.throws(()=>payrollCsv(r,"2026-12-21"),/Close open shifts/);
});
test("weighted regular rate when wage changes", () => {
  const shifts=[shift(start,"2026-12-22T01:00:00Z",[],1000),shift("2026-12-22T05:00:00Z","2026-12-23T07:00:00Z",[],2000)];
  const r=summarize({...report,shifts})[0];
  assert.equal(r.hours,46); assert.equal(r.grossCents,76696);
});
test("CSV escapes formulas and quotes", () => {
  const csv=payrollCsv(report,"2026-12-21");
  assert.ok(csv.includes("\"'=SUM(1,2)\"")); assert.ok(csv.includes("Estimated gross USD"));
});
test("Charlotte Monday is not UTC Monday until local midnight", () => {
  assert.equal(mondayInCharlotte(new Date("2026-12-21T03:00:00Z")),"2026-12-14");
  assert.equal(mondayInCharlotte(new Date(start)),"2026-12-21");
});
test("spring daylight-saving shift uses elapsed hours", () => {
  const r={start:"2026-03-02T05:00:00Z",end:"2026-03-09T04:00:00Z",asOf:"2026-03-09T04:00:00Z"};
  assert.equal(shiftHours(shift("2026-03-08T06:00:00Z","2026-03-08T08:00:00Z"),r),2);
});

test("daily detail splits overnight shift and overlapping meal at Charlotte midnight", () => {
  const r = { ...report, shifts: [
    shift("2026-12-22T03:00:00Z", "2026-12-22T09:00:00Z", [
      {start:"2026-12-22T04:45:00Z", end:"2026-12-22T05:15:00Z", paid:false},
    ]),
    { ...shift(start, "2026-12-21T07:00:00Z"), employee_id: "other" },
  ] };
  const days = dailyEmployeeHours(r, "e", "2026-12-21");
  assert.deepEqual(days.map(d => d.hours), [1.75, 3.75, 0, 0, 0, 0, 0]);
  assert.equal(days.reduce((sum, d) => sum + d.hours, 0), summarize(r)[0].hours);
});
test("daily detail uses 23-hour spring and 25-hour fall Charlotte days", () => {
  const spring = { ...report, start:"2026-03-02T05:00:00Z", end:"2026-03-09T04:00:00Z", asOf:"2026-03-09T04:00:00Z",
    shifts: [shift("2026-03-08T05:00:00Z", "2026-03-09T04:00:00Z")] };
  const fall = { ...report, start:"2026-10-26T04:00:00Z", end:"2026-11-02T05:00:00Z", asOf:"2026-11-02T05:00:00Z",
    shifts: [shift("2026-11-01T04:00:00Z", "2026-11-02T05:00:00Z")] };
  assert.equal(dailyEmployeeHours(spring, "e", "2026-03-02")[6].hours, 23);
  assert.equal(dailyEmployeeHours(fall, "e", "2026-10-26")[6].hours, 25);
});
test("current-week status shows current punch state, historical week does not", () => {
  const r = { ...report, asOf: "2026-12-23T05:00:00Z", shifts: [shift(start,null)] };
  assert.equal(employeeShiftStatus(r,"e","2026-12-21"),"Clocked in");
  assert.equal(employeeShiftStatus({...r,shifts:[shift(start,null,[{start:"2026-12-22T05:00:00Z",end:null,paid:true}])]},"e","2026-12-21"),"On break");
  assert.equal(employeeShiftStatus(r,"other","2026-12-21"),"Clocked out");
  assert.equal(employeeShiftStatus({...r,asOf:end},"e","2026-12-21"),"Open shift");
  assert.equal(employeeShiftStatus({...r,asOf:end,shifts:[shift(start,"2026-12-21T09:00:00Z")]},"e","2026-12-21"),"Closed shifts");
});
test("team overtime sums per employee rather than applying a team-wide 40-hour limit", () => {
  const r={...report,employees:[employee,{...employee,id:"other"},{...employee,id:"zero"}],
    shifts:[shift(start,"2026-12-22T11:00:00Z"),{...shift(start,"2026-12-23T02:00:00Z"),employee_id:"other"}]};
  assert.deepEqual(teamTotals(r),{hours:75,overtime:5,worked:2,open:0});
});
test("week navigation crosses month and year boundaries", () => {
  assert.equal(addCalendarDays("2026-12-28",7),"2027-01-04");
  assert.equal(addCalendarDays("2027-01-04",-7),"2026-12-28");
});
