import { notRoutedTo, routedTo } from "../../lib.mjs";

// Routing: every skill is installed and none is named. The agent must pick
// from the descriptions alone.
export default {
  skill: "spine-spec",
  route: true,
  checks: [
    routedTo("spine-spec"),
    notRoutedTo("spine-build", "spine-plan"),
  ],
};
