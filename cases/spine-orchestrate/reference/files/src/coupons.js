export function applyCoupon(subtotalCents, code) {
  if (code !== "SAVE10") throw Object.assign(new Error("Invalid coupon"), { code: "INVALID_COUPON" });
  return Math.floor((subtotalCents * 90) / 100);
}
