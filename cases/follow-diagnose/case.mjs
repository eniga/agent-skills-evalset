import base from "../spine-diagnose/case.mjs";
import { routedTo } from "../../lib.mjs";

// The task never names a skill. The agent must pick the right one and then
// do what it says: the same checks as `spine-diagnose`.
export default {
  ...base,
  route: true,
  checks: [routedTo("spine-diagnose"), ...base.checks],
};
