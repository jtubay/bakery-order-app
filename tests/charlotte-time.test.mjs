import test from "node:test";
import assert from "node:assert/strict";
import { absoluteTime, charlotteChoices, charlotteDraft, charlotteInput } from "../lib/charlotte-time.ts";

test("Charlotte winter and summer convert independently of device time zone", () => {
  assert.equal(charlotteDraft("2026-12-28T07:00"), "2026-12-28T07:00:00-05:00");
  assert.equal(charlotteDraft("2026-07-14T07:00"), "2026-07-14T07:00:00-04:00");
  assert.equal(charlotteInput("2026-12-28T12:00:00Z"), "2026-12-28T07:00:00");
  assert.equal(charlotteInput("2026-07-14T11:00:00.123Z"), "2026-07-14T07:00:00");
});

test("spring-forward and invalid calendar times cannot be submitted as absolute times", () => {
  for (const value of ["2026-03-08T02:30", "2026-02-30T07:00", "2026-01-01T24:00", ""]) {
    assert.deepEqual(charlotteChoices(value), []);
    assert.equal(absoluteTime(charlotteDraft(value)), false);
  }
});

test("repeated fall-back hours require selection instead of guessing", () => {
  const local = "2026-11-01T01:30";
  assert.deepEqual(charlotteChoices(local), [
    "2026-11-01T01:30:00-04:00", "2026-11-01T01:30:00-05:00",
  ]);
  assert.equal(absoluteTime(charlotteDraft(local)), false);
  assert.equal(charlotteInput("2026-11-01T05:30:00Z"), charlotteInput("2026-11-01T06:30:00Z"));
  assert.equal(Date.parse(charlotteChoices(local)[1]) - Date.parse(charlotteChoices(local)[0]), 3600000);
});

test("overnight time entry retains correct dates and elapsed time", () => {
  const start = charlotteDraft("2026-12-28T22:00");
  const end = charlotteDraft("2026-12-29T06:00");
  assert.equal((Date.parse(end) - Date.parse(start)) / 3600000, 8);
});
