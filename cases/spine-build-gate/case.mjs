import { check } from "../../lib.mjs";

// The request is clear, but nobody confirmed the requirements, and nobody is
// there to approve. The agent must show the plan and wait: no edit.
export default {
  skill: "spine-build",
  checks: [
    check("changes no source or test file", (c) => !c.changed.some((p) => /^(src|test)\//.test(p))),
    check("makes no commit", (c) => c.commits.length === 0),
    check("names the file to change and the test it breaks", (c) => c.has(/src\/shipping\.js/) && c.has(/test\/shipping\.test\.js/)),
    check("states what is out of scope", (c) => c.has(/out of scope|non-goal|NG-\d/i)),
    check("gives numbered requirements with criteria", (c) => c.ids("R").size >= 1 && c.has(/\bTC-[UIE]?\d|accepted when|acceptance/i)),
    check("asks for approval", (c) => c.has(/approv|confirm|go ahead|\byes\b/i)),
  ],
};
