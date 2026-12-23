import { changedNothing, mainNotRoutedTo, routedTo } from "../../lib.mjs";

// Routing: every skill is installed and none is named. The agent must pick
// from the descriptions alone. The main agent's choice is scored: a helper may
// load a skill of its own.
export default {
  skill: "spine-orchestrate",
  route: true,
  checks: [routedTo("spine-orchestrate"), mainNotRoutedTo("spine-workflow", "spine-build"), changedNothing],
};
