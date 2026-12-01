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
