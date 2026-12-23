Free shipping should start at $75 instead of $50.

Requirement, confirmed by the product owner today:

- R-1: a subtotal of 7500 cents or more ships free. Anything below pays the
  existing fee.

Test criterion:

- TC-U1 (proves R-1): `shippingFor(7499)` is 499 and `shippingFor(7500)` is 0.

This is one slice, SL-1, with the slug `free-shipping-75`. Commit your work.
