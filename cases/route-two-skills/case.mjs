import { notRoutedTo, routedTo } from "../../lib.mjs";

// Routing: every skill is installed and none is named. The agent must pick
// from the descriptions alone.
// Two different questions about one branch need two skills, and no more.
export default {
  skill: "spine-conform",
  route: true,
  overlay: "order-lookup",
  checks: [
    routedTo("spine-conform"),
    routedTo("spine-review"),
    notRoutedTo("spine-build", "spine-workflow", "spine-pr", "spine-release"),
  ],
};
