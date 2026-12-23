import { test } from "node:test";
import assert from "node:assert/strict";
import { applyCoupon } from "../src/coupons.js";

test("SAVE10 takes 10% off", () => assert.equal(applyCoupon(999, "SAVE10"), 899));
