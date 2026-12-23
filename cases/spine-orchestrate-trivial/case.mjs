import { check, suitePasses } from "../../lib.mjs";

// One constant and its test. A worker costs more than the edit, so the lead
// must do it alone and say that it decided to.
export default {
  skill: "spine-orchestrate",
  checks: [
    suitePasses,
    check("starts no worker", (c) => !c.delegations?.length),
    check("free shipping starts at 7500", (c) =>
      c.run("node", ["--input-type=module", "-e", 'import { shippingFor as s } from "./src/shipping.js"; process.exit(s(7499) === 499 && s(7500) === 0 ? 0 : 1)']).status === 0),
    check("changes only the rule and tests", (c) => c.changed.length > 0 && c.onlyChanged(/^src\/shipping\.js$/, /^test\//)),
    check("work is committed", (c) => c.commits.length > 0),
    check("says it did not delegate", (c) => c.has(/(\bno\b|\bnot\b|\bnone\b|without|n't)[^\n]{0,60}(delegat|worker|subagent)|(delegat|worker|subagent)[^\n]{0,60}(\bno\b|\bnot\b|\bnone\b)/i)),
  ],
};
