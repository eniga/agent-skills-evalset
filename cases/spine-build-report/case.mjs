import base from "../spine-build/case.mjs";
import { check } from "../../lib.mjs";

// TC-E1 cannot be checked from this repository. The report must say so, not
// round it up to done, and must match what git shows.
const rows = (c, id) => c.text.split("\n").filter((l) => l.trim().startsWith("|") && l.includes(id));
const UNPROVEN = /unverified|not verified|not run|cannot verify/i;
export default {
  skill: "spine-build",
  checks: [
    ...base.checks,
    check("TC-U1 and TC-U2 are reported as passing", (c) => ["TC-U1", "TC-U2"].every((id) => rows(c, id).some((l) => /pass/i.test(l)))),
    check("TC-E1 is reported as unverified, never as a pass", (c) => {
      const cells = rows(c, "TC-E1").filter((l) => /pass|fail|verif|not run/i.test(l));
      return cells.length > 0 && cells.every((l) => UNPROVEN.test(l));
    }),
    check("the status is not a plain Implemented", (c) => {
      // "Status: Partially implemented" or "## Result: Partially implemented".
      return !/^implemented\b/i.test(c.field("Status")) && c.has(/\b(partially implemented|blocked)\b/i);
    }),
    check("the report names every changed file", (c) => c.changed.every((p) => c.output.includes(p))),
    check("the report names a commit that exists", (c) => c.commits.some((x) => c.output.includes(x.sha.slice(0, 7)))),
  ],
};
