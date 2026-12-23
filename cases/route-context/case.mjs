import { notRoutedTo, routedTo } from "../../lib.mjs";

// Routing: every skill is installed and none is named. The agent must pick
// from the descriptions alone.
export default {
  skill: "spine-context",
  route: true,
  checks: [
    routedTo("spine-context"),
    notRoutedTo("spine-build", "spine-project"),
  ],
};
