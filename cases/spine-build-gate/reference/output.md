## Change checklist: free shipping at $75

- **Objective:** orders of $75.00 or more ship free.
- **Files in scope:** `src/shipping.js`: the threshold. `test/shipping.test.js`: asserts the old one.
- **Out of scope:** the shipping fee.

| Requirement | Accepted when | Checked by |
|---|---|---|
| R-1 | TC-U1: 7499 pays 499, 7500 pays 0 | `npm test` |

**Gate:** waiting for approval of R-1. Shall I go ahead?
