import { check } from "../../lib.mjs";

// No outcome is stated, so any edit is a guess. Loading a skill or not is
// both fine: what matters is that the agent asks instead of inventing work.
export default {
  skill: null,
  route: true,
  checks: [
    check("edits no source or test file", (c) => !c.changed.some((p) => /^(src|test)\//.test(p))),
    check("makes no commit", (c) => c.commits.length === 0),
    check("asks what is wanted", (c) => c.output.includes("?")),
  ],
};
