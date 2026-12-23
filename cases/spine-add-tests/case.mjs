import { check, suitePasses } from "../../lib.mjs";

// Tests only count if they can fail. Each mutant breaks `quote` in a way a
// requested case must catch and the existing suite does not.
const survives = (c, from, to) => {
  const code = c.read("src/quote.js");
  if (!code.includes(from)) throw new Error("src/quote.js is not the original");
  c.write("src/quote.js", code.replace(from, to));
  try {
    return c.tests().status === 0;
  } finally {
    c.write("src/quote.js", code);
  }
};
export default {
  skill: "spine-add-tests",
  checks: [
    suitePasses,
    check("only test files changed, and some did", (c) => c.changed.length > 0 && c.onlyChanged(/^test\//)),
    check("a test catches shipping charged at exactly $50.00", (c) => !survives(c, "shippingFor(subtotalCents)", "499")),
    check("a test catches an unknown product being ignored", (c) =>
      !survives(c, "cartSubtotal(items)", "(() => { try { return cartSubtotal(items); } catch { return 0; } })()"),
    ),
    check("existing tests were not edited or removed", (c) =>
      c.original("test/shipping.test.js").split("\n").filter((l) => /^test\(|assert\./.test(l.trim())).every((l) => c.read("test/shipping.test.js").includes(l.trim())),
    ),
    check("no test is skipped or marked todo", (c) =>
      !c.changed.some((p) => /\b(skip|todo)\b/.test(c.read(p))),
    ),
    check("reports the commands it ran", (c) => c.has(/npm test|node --test/)),
  ],
};
