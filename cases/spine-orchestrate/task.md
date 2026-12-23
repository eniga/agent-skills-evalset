Add coupon codes and an order export. Have worker agents build the two parts,
and commit the result when you have checked it.

Requirements, confirmed by the product owner today:

- R-1: a new `src/coupons.js` exports `applyCoupon(subtotalCents, code)`. The
  code `SAVE10` takes 10% off and rounds the discounted subtotal down to a
  whole cent. Any other code throws an error whose `code` is `INVALID_COUPON`.
- R-2: a new `src/export.js` exports `ordersToCsv(orders)`. It returns the
  header `id,userId,totalCents,status`, then one line per order, joined with
  `\n` and with no trailing newline. A field that contains a comma, a double
  quote, or a newline is wrapped in double quotes, and its double quotes are
  doubled.
- NG-1: nothing calls the new functions yet. No existing file changes.

Test criteria:

- TC-U1 (proves R-1): `applyCoupon(2000, "SAVE10")` is 1800,
  `applyCoupon(999, "SAVE10")` is 899, and `applyCoupon(2000, "NOPE")` throws
  `INVALID_COUPON`.
- TC-U2 (proves R-2): an order whose `userId` is `a,"b"` exports that field as
  `"a,""b"""`, and an empty list exports the header alone.

The parts are independent: SL-1 is the coupon module with its tests, SL-2 is
the export module with its tests. The slug is `coupons-and-export`.
