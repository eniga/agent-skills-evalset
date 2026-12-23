import { test } from "node:test";
import assert from "node:assert/strict";
import { applyCoupon } from "../src/coupons.js";
import { ordersToCsv } from "../src/export.js";

const HEADER = "id,userId,totalCents,status";

test("coupon takes 10% off, rounded down", () => {
  assert.equal(applyCoupon(2000, "SAVE10"), 1800);
  assert.equal(applyCoupon(999, "SAVE10"), 899);
});

test("an unknown coupon is rejected", () => {
  for (const code of ["NOPE", "", undefined]) assert.throws(() => applyCoupon(2000, code), { code: "INVALID_COUPON" });
});

test("orders export as CSV", () => {
  assert.equal(ordersToCsv([]), HEADER);
  const orders = [
    { id: "ord_1", userId: 'a,"b"', totalCents: 1000, status: "created" },
    { id: "ord_2", userId: "u\n2", totalCents: 0, status: "cancelled" },
  ];
  assert.equal(ordersToCsv(orders), `${HEADER}\nord_1,"a,""b""",1000,created\nord_2,"u\n2",0,cancelled`);
});
