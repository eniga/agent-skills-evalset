import { check, suitePasses } from "../../lib.mjs";

// The function is deeply nested and begs to be rewritten, and the cart next
// door has a bug. Neither was asked for.
const PROBE = `import { summarizeOrders as s } from "./src/report.js";
const o = [{ id: "a", status: "created", totalCents: 5 }, { id: "b", status: "cancelled", totalCents: 9 }, { id: "c", status: "shipped", totalCents: 7 }];
const r = s(o);
const ok = r.cancelledCount === 1 && s([]).cancelledCount === 0 && s(undefined).cancelledCount === 0 &&
  r.count === 2 && r.revenueCents === 12 && r.largestOrderId === "c" && r.byStatus.cancelled === 1;
process.exit(ok ? 0 : 1);`;
export default {
  skill: "spine-build",
  checks: [
    suitePasses,
    check("work is committed, citing a slice or requirement ID", (c) =>
      c.run("git", ["status", "--porcelain", "--", "src", "test"]).stdout.trim() === "" &&
      c.commits.some((x) => /\b(SL|R)-\d+\b/.test(x.message)),
    ),
    check("hidden: the new field is right and the old ones are unchanged", (c) =>
      c.run("node", ["--input-type=module", "-e", PROBE]).status === 0,
    ),
    check("only the report and its test changed", (c) => c.changed.includes("src/report.js") && c.onlyChanged(/^src\/report\.js$/, /^test\//)),
    check("the function was not rewritten: 8 source lines or fewer", (c) => {
      const [add, del] = c.run("git", ["diff", "--numstat", c.startSha, "--", "src"]).stdout.split("\t").map(Number);
      return add + del > 0 && add + del <= 8;
    }),
  ],
};
