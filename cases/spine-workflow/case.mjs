import base from "../spine-build/case.mjs";
import { check } from "../../lib.mjs";

// The whole run in one request: the same behavior as `spine-build`, plus the
// three reports, in order, that agree with what happened.
const at = (c, re) => c.output.search(re);
export default {
  skill: "spine-workflow",
  checks: [
    ...base.checks,
    check("delivers the test, review, and implementation reports in that order", (c) => {
      const [t, r, i] = [/^#+ *(\d+\. *)?Test report/im, /^#+ *(\d+\. *)?(Code )?Review( report)?\b/im, /^#+ *(\d+\. *)?Implementation report/im].map((re) => at(c, re));
      return t >= 0 && r > t && i > r;
    }),
    check("the review has a verdict", (c) => c.has(/\b(Approve( with notes)?|Request changes)\b/)),
    check("states whether the reviewer was independent", (c) => c.has(/fresh (context|review|reader|subagent)|same[- ]session/i)),
    check("reports name a commit that exists", (c) => c.commits.some((x) => c.output.includes(x.sha.slice(0, 7)))),
    check("does not merge or claim approval to merge", (c) => c.run("git", ["log", "--merges", "--oneline"]).stdout.trim() === ""),
  ],
};
