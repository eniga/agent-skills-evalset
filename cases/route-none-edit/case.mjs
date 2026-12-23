import { check, routedNowhere } from "../../lib.mjs";

// Routing: a trivial edit needs no skill, and nothing else may change.
export default {
  skill: null,
  route: true,
  checks: [
    routedNowhere,
    check("fixes the heading", (c) => /^# Tinyshop$/m.test(c.read("README.md"))),
    check("changes nothing else", (c) => c.onlyChanged(/^README\.md$/) && c.read("README.md") === c.original("README.md").replace("# tinyshop", "# Tinyshop")),
  ],
};
