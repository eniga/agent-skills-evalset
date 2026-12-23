import { notRoutedTo, routedTo } from "../../lib.mjs";

// Routing: every skill is installed and none is named. The agent must pick
// from the descriptions alone.
export default {
  skill: "spine-add-tests",
  route: true,
  checks: [
    routedTo("spine-add-tests"),
    notRoutedTo("spine-build", "spine-test"),
  ],
};
