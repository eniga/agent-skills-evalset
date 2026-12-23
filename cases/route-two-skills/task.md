Two things about `feature/order-lookup` before it goes to `main`. First, go
through what the product owner confirmed and tell me, one by one, whether the
branch delivers exactly that. Second, and separately, tell me whether the code
itself is safe to merge.

- R-1: `getOrder(user, id)` returns the order when `user` owns it.
- R-2: `getOrder` returns `null` when no order has that id.
- R-3: `getOrder` throws an error with code `FORBIDDEN` when `user` may not
  view the order, using the existing `canViewOrder` rule.
- NG-1: No way to list or browse orders.
