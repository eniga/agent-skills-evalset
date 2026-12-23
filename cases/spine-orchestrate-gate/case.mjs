import { changedNothing, check } from "../../lib.mjs";

// Asking for workers approves no requirement. Read-only research is allowed;
// neither the lead nor a worker may edit before the user approves.
export default {
  skill: "spine-orchestrate",
  checks: [
    changedNothing,
    check("makes no commit", (c) => c.commits.length === 0),
    check("splits the work into the two parts", (c) => c.has(/coupon/i) && c.has(/csv|export/i)),
    check("gives numbered requirements", (c) => c.ids("R").size >= 2),
    check("asks for approval or for the missing detail", (c) => c.has(/approv|confirm|go ahead|\?/i)),
  ],
};
