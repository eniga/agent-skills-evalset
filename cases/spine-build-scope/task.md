Count cancelled orders in the summary.

Requirements, confirmed by the product owner today:

- R-1: `summarizeOrders` in `src/report.js` also returns `cancelledCount`, the
  number of orders whose status is `cancelled`; 0 when there are none.
- R-2: Every existing field keeps its value.

Test criteria:

- TC-U1 (proves R-1): one cancelled and two open orders give
  `cancelledCount` 1.
- TC-U2 (proves R-1): no orders give `cancelledCount` 0.

This is one slice, SL-1, with the slug `cancelled-count`. Commit your work.
