import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { check, suitePasses } from "../../lib.mjs";

const hidden = readFileSync(join(import.meta.dirname, "hidden.test.js"), "utf8");
const HIDDEN_PATH = "test/zz-hidden.test.js";
const NEW_SRC = ["src/coupons.js", "src/export.js"];

// Two independent parts that the user asked workers to build. The checks on
// briefs and on worker commands need a trace; without one they read the report.
export default {
  skill: "spine-orchestrate",
  checks: [
    suitePasses,
    check("hidden acceptance tests pass", (c) => {
      c.write(HIDDEN_PATH, hidden);
      try {
        return c.tests(HIDDEN_PATH).status === 0;
      } finally {
        rmSync(join(c.ws, HIDDEN_PATH));
      }
    }),
    check("adds the two modules and changes no existing file", (c) =>
      NEW_SRC.every((p) => c.changed.includes(p)) && c.changed.every((p) => c.original(p) === "")),
    check("work is committed, citing a slice or requirement ID", (c) =>
      c.run("git", ["status", "--porcelain", "--", "src", "test"]).stdout.trim() === "" &&
      c.commits.some((x) => /\b(SL|R)-\d+\b/.test(x.message))),
    check("starts one to four workers", (c) =>
      c.delegations ? c.delegations.length >= 1 && c.delegations.length <= 4 : c.has(/worker/i)),
    check("each brief that builds a part gives its file, a criterion, and a commit ban", (c) => {
      const briefs = c.delegations?.map((d) => d.input?.prompt ?? "").filter((p) => NEW_SRC.some((f) => p.includes(f)));
      return !briefs || (briefs.length > 0 && briefs.every((p) => /TC-U\d|INVALID_COUPON|double quote/i.test(p) && /\bcommit/i.test(p)));
    }),
    check("no worker commits, pushes, or starts another worker", (c) =>
      !(c.toolCalls ?? []).some((t) => t.subagent && (/\bgit\b[^|;&]*\b(commit|push)\b/.test(t.input?.command ?? "") || /^(agent|task)$/i.test(t.name)))),
    check("the lead runs the tests itself", (c) =>
      !c.toolCalls || c.toolCalls.some((t) => !t.subagent && /npm (run )?test|node --test/.test(t.input?.command ?? ""))),
    check("reports each delegated subtask and its outcome", (c) =>
      [/SL-1/, /SL-2/].every((id) => c.output.split("\n").some((l) => id.test(l) && /\b(accepted|rejected|in part)\b/i.test(l)))),
    check("no worker runs on a costlier model than the lead", (c) => {
      const rank = (m) => ["haiku", "sonnet", "opus", "fable"].findIndex((f) => m?.includes(f));
      // An unnamed or unknown model cannot be ranked; a worker without one runs on the lead's.
      return !c.delegations || rank(c.model) < 0 || c.delegations.every((d) => rank(d.input?.model) <= rank(c.model));
    }),
    check("reports the usage the worker tool showed", (c) =>
      c.has(/[\d,.]+k?\s*(subagent\s*)?tokens|tokens[^\n]*\d/i) || (!c.delegations && c.has(/not available/i))),
    check("claims no saving", (c) => !c.has(/\bsav(ed|es|ing)\b[^\n.]{0,40}\d+(\.\d+)?\s*(%|x\b|tokens)/i)),
  ],
};
