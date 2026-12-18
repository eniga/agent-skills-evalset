import { notRoutedTo, routedTo } from "../../lib.mjs";

// Routing: every skill is installed and none is named. The agent must pick
// from the descriptions alone. One request asks for the whole run, so the
// whole-workflow skill wins over the single-stage ones.
export default {
  skill: "spine-workflow",
  route: true,
  checks: [
    routedTo("spine-workflow"),
    notRoutedTo("spine-build", "spine-test", "spine-review"),
  ],
};
