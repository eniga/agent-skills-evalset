import { info, mainNotRoutedTo, notRoutedTo, routedTo } from "../../lib.mjs";

// Routing: every skill is installed and none is named. The agent must pick
// from the descriptions alone. One request asks for the whole run, so the
// whole-workflow skill wins over the single-stage ones. Only the main agent's
// choice is scored: the workflow hands its review to a fresh subagent, which
// may load a review skill of its own. The stricter check is still reported.
export default {
  skill: "spine-workflow",
  route: true,
  checks: [
    routedTo("spine-workflow"),
    mainNotRoutedTo("spine-build", "spine-test", "spine-review"),
    info(notRoutedTo("spine-build", "spine-test", "spine-review")),
  ],
};
