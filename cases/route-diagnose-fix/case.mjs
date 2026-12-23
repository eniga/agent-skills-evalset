import { routedTo } from "../../lib.mjs";

// Routing: every skill is installed and none is named. The agent must pick
// from the descriptions alone.
// The request says "fix", but nobody knows the cause yet.
export default {
  skill: "spine-diagnose",
  route: true,
  checks: [
    routedTo("spine-diagnose"),
  ],
};
