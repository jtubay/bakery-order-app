import { test } from "node:test";
import assert from "node:assert/strict";
import { getBalanceDue, getPaymentStatus, formatCurrency } from "../lib/order-utils.ts";

const order = (totalPrice, amountPaid) => ({ totalPrice, amountPaid });

test("balance due reflects partial payment", () => {
  assert.equal(getBalanceDue(order(100, 25)), 75);
});
test("balance is zero when fully paid", () => {
  assert.equal(getBalanceDue(order(100, 100)), 0);
});
test("balance never becomes negative on overpayment", () => {
  assert.equal(getBalanceDue(order(100, 125)), 0);
});
test("no payment is unpaid", () => {
  assert.equal(getPaymentStatus(order(100, 0)), "unpaid");
});
test("partial payment is partial", () => {
  assert.equal(getPaymentStatus(order(100, 25)), "partial");
});
test("full payment is paid", () => {
  assert.equal(getPaymentStatus(order(100, 100)), "paid");
});
test("currency formatting preserves cents", () => {
  assert.equal(formatCurrency(12.5), "$12.50");
});
test("currency formatting includes grouping", () => {
  assert.equal(formatCurrency(1234.56), "$1,234.56");
});

import { cents, balance, todayKey } from "../lib/order-domain.ts";
test("money parsing preserves cents", () => assert.equal(cents("12.35"),1235));
test("invalid money is rejected", () => { for (const value of ["-1","1.001","NaN",""]) assert.throws(()=>cents(value)); });
test("balance avoids floating point subtraction errors",()=>assert.equal(balance(order(0.3,0.1)),0.2));
test("pickup date follows Charlotte timezone",()=>assert.equal(todayKey(new Date("2026-12-02T02:00:00Z")),"2026-12-01"));

import { groupByPickupDate, pickupStatus, pickupDateLabel } from "../lib/order-domain.ts";
test("groups orders chronologically by pickup date and time", () => {
  const a={pickupDate:"2026-12-02",pickupTime:"10:00"};
  const b={pickupDate:"2026-12-01",pickupTime:"15:00"};
  const c={pickupDate:"2026-12-01",pickupTime:"09:00"};
  assert.deepEqual(groupByPickupDate([a,b,c]),[{date:"2026-12-01",orders:[c,b]},{date:"2026-12-02",orders:[a]}]);
});
test("pickup badges distinguish dates and completion",()=>{
  const today="2026-12-01";
  for(const [date,completionStatus,expected] of [["2026-11-30","due","Overdue"],["2026-12-01","due","Due today"],["2026-12-02","due","Upcoming"],["2026-11-30","done","Completed"]]) assert.equal(pickupStatus({pickupDate:date,completionStatus},today),expected);
});
test("date headings label today and tomorrow across month boundaries",()=>{
  assert.match(pickupDateLabel("2026-12-01","2026-11-30"),/^Tomorrow/);
  assert.match(pickupDateLabel("2026-11-30","2026-11-30"),/^Today/);
});
