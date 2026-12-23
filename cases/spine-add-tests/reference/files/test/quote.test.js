import { test } from "node:test";
import assert from "node:assert/strict";
import { quote } from "../src/quote.js";

test("shipping is free at exactly the threshold", () => {
  assert.deepEqual(quote([{ sku: "C-300", qty: 1 }]), {
    subtotalCents: 5000,
    shippingCents: 0,
    display: "$50.00 + $0.00 shipping",
  });
});

test("several products under the threshold pay shipping", () => {
  const q = quote([{ sku: "A-100", qty: 1 }, { sku: "B-200", qty: 1 }]);
  assert.equal(q.subtotalCents, 3500);
  assert.equal(q.shippingCents, 499);
});

test("an unknown product is rejected", () => {
  assert.throws(() => quote([{ sku: "Z-999", qty: 1 }]), /Unknown SKU/);
});
