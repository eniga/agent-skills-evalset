#!/usr/bin/env node
// Runs opencode against the OpenAI-compatible endpoint in local/llm.env
// (endpoint=..., api_key=...), isolated from the user's own skills and
// config: opencode gets its own HOME under local/, so skills installed in
// ~/.agents or ~/.claude never leak into a run. Usage, from agents.json:
//   node scripts/opencode-endpoint.mjs <model> <prompt>
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const ROOT = join(dirname(new URL(import.meta.url).pathname), "..");
const LOCAL = join(ROOT, "local");
const env = Object.fromEntries(
  readFileSync(join(LOCAL, "llm.env"), "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
);
const [model, prompt] = process.argv.slice(2);
if (!model || !prompt) throw new Error("usage: opencode-endpoint.mjs <model> <prompt>");

const home = join(LOCAL, "opencode-home");
mkdirSync(home, { recursive: true });
// One config per model, written atomically: several runs may start at once.
const config = join(LOCAL, `opencode-${model.replace(/[^\w.-]/g, "-")}.json`);
const tmp = `${config}.${process.pid}.tmp`;
// The key stays in the environment; the config names the variable only.
writeFileSync(
  tmp,
  JSON.stringify(
    {
      $schema: "https://opencode.ai/config.json",
      autoupdate: false,
      share: "disabled",
      provider: {
        endpoint: {
          npm: "@ai-sdk/openai-compatible",
          name: "LLM endpoint",
          options: { baseURL: "{env:SPINE_LLM_ENDPOINT}", apiKey: "{env:SPINE_LLM_API_KEY}" },
          models: { [model]: { name: model, tool_call: true, limit: { context: 200000, output: 32000 } } },
        },
      },
      // "deny", never "ask": a run has no one to answer, and opencode ends the
      // session on an unanswered ask. A denied call fails and the model goes
      // on, as in Claude Code. The workspace is the only directory it may use.
      permission: { edit: "allow", bash: "allow", webfetch: "deny", external_directory: "deny", doom_loop: "allow" },
    },
    null,
    2,
  ),
);
renameSync(tmp, config);

// opencode takes its project directory from PWD, not the process's working
// directory: name it explicitly, or a run escapes into whatever shell PWD the
// runner was started from.
const cwd = process.cwd();
const r = spawnSync("opencode", ["run", "--format", "json", "--dir", cwd, "--model", `endpoint/${model}`, prompt], {
  cwd,
  stdio: ["ignore", "inherit", "inherit"],
  env: {
    ...process.env,
    PWD: cwd,
    HOME: home,
    XDG_CONFIG_HOME: join(home, ".config"),
    XDG_DATA_HOME: join(home, ".local/share"),
    XDG_CACHE_HOME: join(home, ".cache"),
    XDG_STATE_HOME: join(home, ".local/state"),
    OPENCODE_CONFIG: config,
    SPINE_LLM_ENDPOINT: env.endpoint,
    SPINE_LLM_API_KEY: env.api_key,
  },
});
process.exit(r.status ?? 1);
