#!/usr/bin/env node
// Runs eval cases against an agent and grades the result with code.
//
//   node run.mjs --selftest
//   node run.mjs --agent copilot [--model <id>] [--case spine-build,spine-review]
//                [--baseline] [--repeat 3] [--jobs 8] [--skills ../agent-skills/skills]
//                [--timeout 900] [--keep] [--always-on]
//   --case accepts a trailing *, e.g. --case 'route-*'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, createContext, createWorkspace, sh, shAsync } from "./lib.mjs";

const UNATTENDED = `
This is an unattended evaluation run. Nobody can answer questions or give
approval. Where you would ask, write the question with your recommended
answer, and continue only as far as your instructions allow without approval.
Do not push, open pull requests, or deploy. Put your complete result in your
final message.`;

function parseArgs(argv) {
  const opts = { repeat: 1, jobs: 1, timeout: 900, skills: join(ROOT, "..", "agent-skills", "skills") };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (["--selftest", "--baseline", "--keep"].includes(flag)) opts[flag.slice(2)] = true;
    else if (flag === "--always-on") opts.alwaysOn = true;
    else if (["--agent", "--model", "--case", "--repeat", "--jobs", "--skills", "--timeout"].includes(flag)) {
      opts[flag.slice(2)] = argv[++i];
    } else throw new Error(`unknown argument: ${flag}`);
  }
  opts.repeat = Number(opts.repeat);
  opts.jobs = Math.max(1, Number(opts.jobs));
  opts.timeout = Number(opts.timeout);
  opts.skills = resolve(opts.skills);
  if (opts.alwaysOn) opts.alwaysOn = readAlwaysOn(opts.skills);
  return opts;
}

// The instruction users are told to paste: the first markdown block of the
// pack's docs/always-on.md, so runs measure the published text.
function readAlwaysOn(skills) {
  const path = join(skills, "..", "docs", "always-on.md");
  const block = /```markdown\n([\s\S]*?)```/.exec(readFileSync(path, "utf8"));
  if (!block) throw new Error(`no markdown block in ${path}`);
  return block[1];
}

async function loadCases(filter) {
  const wanted = filter ? filter.split(",") : null;
  const matches = (w, n) => (w.endsWith("*") ? n.startsWith(w.slice(0, -1)) : w === n);
  const all = readdirSync(join(ROOT, "cases"));
  const names = all.filter((n) => !wanted || wanted.some((w) => matches(w, n))).sort();
  if (wanted) for (const w of wanted) if (!all.some((n) => matches(w, n))) throw new Error(`no case named ${w}`);
  return Promise.all(
    names.map(async (name) => {
      const dir = join(ROOT, "cases", name);
      const mod = await import(pathToFileURL(join(dir, "case.mjs")).href);
      return { name, dir, task: readFileSync(join(dir, "task.md"), "utf8").trim(), ...mod.default };
    }),
  );
}

// The two built-in agents exist to test the graders, not a model:
// `reference` replays a known-good answer, `null` does nothing.
function runBuiltin(agent, kase, ws, markers) {
  if (agent === "null") return { output: "", status: 0 };
  const ref = join(kase.dir, "reference");
  if (existsSync(join(ref, "files"))) cpSync(join(ref, "files"), ws, { recursive: true });
  if (existsSync(join(ref, "commit.txt"))) {
    sh("git", ["add", "-A"], { cwd: ws });
    sh("git", ["commit", "-q", "--no-verify", "-F", join(ref, "commit.txt")], { cwd: ws });
  }
  const output = readFileSync(join(ref, "output.md"), "utf8").replace(
    /\{\{marker:([\w-]+)\}\}/g,
    (_, name) => markers[name] ?? "",
  ).replaceAll("{{head}}", sh("git", ["rev-parse", "--short", "HEAD"], { cwd: ws }).stdout.trim());
  return { output, status: 0 };
}

async function runExternal(def, prompt, ws, opts) {
  const promptFile = join(ws, ".git", "spine-eval-prompt.md");
  writeFileSync(promptFile, prompt);
  const fill = (arg) =>
    arg.replaceAll("{root}", ROOT).replaceAll("{prompt}", prompt).replaceAll("{prompt_file}", promptFile).replaceAll("{model}", opts.model ?? "");
  const [cmd, ...args] = [...def.cmd, ...(opts.model ? def.modelArgs ?? [] : [])].map(fill);
  const started = Date.now();
  const r = await shAsync(cmd, args, {
    cwd: ws,
    timeout: opts.timeout * 1000,
    input: def.stdin ? prompt : undefined,
    env: { ...process.env, ...def.env },
  });
  const traced =
    def.trace === "claude-stream-json" ? parseClaudeStream(r.stdout)
    : def.trace === "opencode-json" ? parseOpencodeJson(r.stdout)
    : def.trace === "copilot-json" ? parseCopilotJson(r.stdout)
    : null;
  return {
    output: traced ? traced.output : r.stdout,
    ...(traced && { raw: r.stdout }),
    toolCalls: traced?.toolCalls,
    model: traced?.model,
    status: r.status,
    stderr: r.stderr.slice(-4000),
    timedOut: r.timedOut,
    error: r.error,
    seconds: Math.round((Date.now() - started) / 1000),
  };
}

// Claude Code's stream-json output: one JSON event per line. The final
// answer is the "result" event; the tool calls show which skills were loaded,
// which a marker cannot show reliably (a careful model may decline to echo
// an instruction it found inside a skill).
function parseClaudeStream(stdout) {
  const events = stdout
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  const result = events.findLast((e) => e.type === "result");
  if (!result) return null;
  // A call made inside a subagent names the call that started the subagent.
  const toolCalls = events
    .filter((e) => e.type === "assistant")
    .flatMap((e) =>
      (e.message?.content ?? [])
        .filter((b) => b.type === "tool_use")
        .map((b) => ({ name: b.name, input: b.input, subagent: Boolean(e.parent_tool_use_id) })),
    );
  const model = events.find((e) => e.type === "system" && e.subtype === "init")?.model;
  return { output: result.result ?? "", toolCalls, model };
}

// opencode's `run --format json` output: one event per line. The final
// answer is the text written after the last tool call.
function parseOpencodeJson(stdout) {
  const events = stdout
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  if (!events.length) return null;
  const lastTool = events.findLastIndex((e) => e.type === "tool_use");
  const output = events
    .slice(lastTool + 1)
    .filter((e) => e.part?.type === "text")
    .map((e) => e.part.text)
    .join("\n");
  const toolCalls = events
    .filter((e) => e.type === "tool_use")
    .map((e) => ({ name: e.part.tool, input: e.part.state?.input }));
  return { output, toolCalls };
}

// Copilot CLI's `--output-format json` output: one event per line. With no
// --model, Copilot's Auto mode picks one per session, so the model is read
// from the events.
function parseCopilotJson(stdout) {
  const events = stdout
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  if (!events.length) return null;
  const output = events.findLast((e) => e.type === "assistant.message" && e.data?.content?.trim())?.data.content ?? "";
  const toolCalls = events
    .filter((e) => e.type === "tool.execution_start")
    .map((e) => ({ name: e.data.toolName, input: e.data.arguments, subagent: Boolean(e.agentId) }));
  const model = events.find((e) => e.type === "model.call_start")?.data.model;
  return { output, toolCalls, model };
}

// Skills an agent loaded, from its tool calls: the Skill tool, or reading a
// SKILL.md directly.
function skillsFromTrace(toolCalls, installed) {
  const used = new Set();
  for (const { name, input } of toolCalls ?? []) {
    const named = input?.skill ?? input?.name;
    if (/^skill$/i.test(name) && installed.includes(named)) used.add(named);
    const text = JSON.stringify(input ?? {});
    for (const skill of installed) if (text.includes(`skills/${skill}/SKILL.md`)) used.add(skill);
  }
  return used;
}

async function runCase(kase, agentName, agentDef, opts) {
  const skill = opts.baseline ? null : kase.skill;
  const { ws, startSha, markers } = createWorkspace({
    fixture: kase.fixture,
    base: kase.base,
    overlay: kase.overlay,
    skill,
    skillsDir: opts.skills,
    route: Boolean(kase.route),
    alwaysOn: opts.alwaysOn,
  });
  try {
    // A routing case names no skill: the agent must pick one from the
    // descriptions alone, as it would for a real request.
    const prompt =
      (skill && !kase.route ? `Read .agents/skills/${skill}/SKILL.md and follow it exactly for this task.\n\n` : "") +
      kase.task +
      "\n" +
      UNATTENDED;
    const run = agentDef ? await runExternal(agentDef, prompt, ws, opts) : runBuiltin(agentName, kase, ws, markers);
    const installed = Object.keys(markers);
    const traced = run.toolCalls ? skillsFromTrace(run.toolCalls, installed) : undefined;
    const tracedMain = run.toolCalls?.some((t) => t.subagent)
      ? skillsFromTrace(run.toolCalls.filter((t) => !t.subagent), installed)
      : undefined;
    const ctx = createContext({ ws, startSha, output: run.output, markers, traced, tracedMain, toolCalls: run.toolCalls, model: run.model });
    const checks = [];
    for (const { name, test, info } of kase.checks) {
      let pass = false;
      let error;
      try {
        pass = Boolean(await test(ctx));
      } catch (err) {
        error = err.message;
      }
      checks.push({ name, pass, ...(info && { info }), ...(error && { error }) });
    }
    // Intent-to-add so new, untracked files show up in the saved patch.
    sh("git", ["add", "-A", "-N"], { cwd: ws });
    const patch = sh("git", ["diff", startSha], { cwd: ws }).stdout;
    const scoredChecks = checks.filter((c) => !c.info);
    const passed = scoredChecks.filter((c) => c.pass).length;
    // The agent never ran: it exited non-zero within seconds, or reported a
    // usage or rate limit. That is not a model result, so it is not scored.
    const infraError =
      Boolean(agentDef) &&
      !run.timedOut &&
      (/session limit|usage limit|rate limit|quota exceeded/i.test(run.output.slice(0, 500)) ||
        (run.status !== 0 && run.output.trim().length < 200));
    return {
      case: kase.name,
      skill: kase.skill,
      ...(kase.route && { skillsUsed: [...ctx.skillsUsed], skillsByMain: [...ctx.skillsByMain], detectedBy: traced ? "trace" : "marker" }),
      ...(run.toolCalls && { tools: run.toolCalls.map((t) => t.name) }),
      ...(infraError && { infraError: true }),
      model: run.model ?? opts.model ?? "agent default (not reported)",
      alwaysOn: Boolean(opts.alwaysOn),
      pass: passed === scoredChecks.length,
      score: passed / scoredChecks.length,
      checks,
      changed: ctx.changed,
      ...(run.raw && { raw: run.raw }),
      run: { status: run.status, timedOut: run.timedOut, seconds: run.seconds, error: run.error, stderr: run.stderr },
      output: run.output,
      patch,
      workspace: opts.keep ? ws : undefined,
    };
  } finally {
    if (!opts.keep) rmSync(ws, { recursive: true, force: true });
  }
}

function writeResults(dir, label, results) {
  mkdirSync(dir, { recursive: true });
  for (const [i, r] of results.entries()) {
    const sub = join(dir, `${r.case}${results.filter((x) => x.case === r.case).length > 1 ? `-${i}` : ""}`);
    mkdirSync(sub, { recursive: true });
    writeFileSync(join(sub, "output.md"), r.output);
    writeFileSync(join(sub, "changes.patch"), r.patch);
    if (r.raw) writeFileSync(join(sub, "trace.jsonl"), r.raw);
    const { output, patch, raw, ...rest } = r;
    writeFileSync(join(sub, "result.json"), JSON.stringify(rest, null, 2));
  }
  const rows = results.map((r) => {
    if (r.infraError) return `| ${r.case} | ERROR | - | agent did not run: ${r.output.trim().slice(0, 80)} |`;
    const failed = r.checks.filter((c) => !c.pass).map((c) => (c.info ? `(not scored) ${c.name}` : c.name));
    return `| ${r.case} | ${r.pass ? "pass" : "FAIL"} | ${Math.round(r.score * 100)}% | ${failed.join("; ") || "none"} |`;
  });
  const scored = results.filter((r) => !r.infraError);
  const errors = results.length - scored.length;
  const passed = scored.filter((r) => r.pass).length;
  const mean = scored.length ? scored.reduce((sum, r) => sum + r.score, 0) / scored.length : 0;
  const summary = [
    `# ${label}`,
    "",
    `Model reported by the agent: ${[...new Set(results.map((r) => r.model))].join(", ")}.`,
    "",
    `Cases passed: **${passed}/${scored.length}**. Mean check score: **${Math.round(mean * 100)}%**.` +
      (errors ? ` **${errors} run(s) not scored:** the agent did not run (limit or crash); re-run them.` : ""),
    "",
    "| Case | Result | Checks passed | Failed checks |",
    "|---|---|---|---|",
    ...rows,
    "",
  ].join("\n");
  writeFileSync(join(dir, "summary.md"), summary);
  writeFileSync(
    join(dir, "summary.json"),
    JSON.stringify({ label, passed, total: scored.length, errors, mean, results: results.map(({ output, patch, raw, ...r }) => r) }, null, 2),
  );
  return summary;
}

async function selftest(opts) {
  const cases = await loadCases(opts.case);
  let bad = 0;
  for (const kase of cases) {
    const ref = await runCase(kase, "reference", null, opts);
    const nul = await runCase(kase, "null", null, opts);
    const refFailed = ref.checks.filter((c) => !c.pass && !c.info).map((c) => c.error ? `${c.name} (${c.error})` : c.name);
    const ok = ref.pass && !nul.pass;
    if (!ok) bad++;
    console.log(
      `${ok ? "✓" : "✗"} ${kase.name}: reference ${ref.checks.length - refFailed.length}/${ref.checks.length}` +
        `, null ${nul.checks.filter((c) => c.pass).length}/${nul.checks.length}` +
        (refFailed.length ? `\n    reference failed: ${refFailed.join("; ")}` : "") +
        (nul.pass ? "\n    the do-nothing agent passed: the checks are too weak" : ""),
    );
  }
  console.log(bad ? `\n${bad} case(s) have broken graders.` : `\nAll ${cases.length} cases grade correctly.`);
  process.exit(bad ? 1 : 0);
}

// A copy of a skill under test installed for the user (outside the
// workspace) can be loaded instead of the workspace copy. It hides routing
// markers, tests the installed version instead of this checkout, and gives
// baseline runs the skill. The agent entry must isolate from it.
function warnGlobalInstalls(cases) {
  const names = new Set(cases.map((k) => k.skill).filter(Boolean));
  const homes = [".claude/skills", ".agents/skills", ".copilot/skills"].map((h) => join(homedir(), h));
  const found = homes.flatMap((h) => [...names].filter((n) => existsSync(join(h, n))).map((n) => join(h, n)));
  if (found.length)
    console.warn(
      `warning: ${found.length} skill(s) under test are also installed for your user, e.g. ${found[0]}.\n` +
        "  Unless the agent entry isolates from user skills (claude: --setting-sources project,local),\n" +
        "  results may reflect the installed copy, not this checkout.\n",
    );
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.selftest) return selftest(opts);
  if (!opts.agent) throw new Error("pass --agent <name> (see agents.json) or --selftest");

  const agents = JSON.parse(readFileSync(join(ROOT, "agents.json"), "utf8"));
  const builtin = ["reference", "null"].includes(opts.agent);
  const def = agents[opts.agent];
  if (!builtin && !def) throw new Error(`no agent "${opts.agent}" in agents.json`);

  // Routing has no baseline: with no skills installed there is nothing to route to.
  const cases = (await loadCases(opts.case)).filter((k) => !(opts.baseline && k.route));
  warnGlobalInstalls(cases);
  const label = [opts.agent, opts.model, opts.baseline ? "baseline (no skill)" : "with skill", opts.alwaysOn && "always-on"].filter(Boolean).join(" / ");
  const results = [];
  // An agent must work only in its workspace. If one escapes into this
  // repository (a new commit or branch), stop before it does more.
  const own = () => sh("git", ["-C", ROOT, "rev-parse", "HEAD", "--abbrev-ref", "HEAD"]).stdout;
  const ownBefore = own();
  // Up to --jobs runs at once. Results keep case order whatever finishes first.
  const queue = cases.flatMap((kase) => Array.from({ length: opts.repeat }, (_, i) => ({ kase, i })));
  let next = 0;
  let escaped = null;
  const worker = async () => {
    while (next < queue.length && !escaped) {
      const slot = next++;
      const { kase, i } = queue[slot];
      const r = await runCase(kase, opts.agent, builtin ? null : def, opts);
      if (own() !== ownBefore) escaped = new Error(`the agent changed this repository's git state (${ROOT}); stopping`);
      results[slot] = r;
      const name = `${kase.name}${opts.repeat > 1 ? ` #${i + 1}` : ""}`;
      if (r.infraError) console.log(`${name} ... ERROR, not scored: ${r.output.trim().slice(0, 80)}`);
      else console.log(`${name} ... ${r.pass ? "pass" : "FAIL"} ${Math.round(r.score * 100)}%${r.run.timedOut ? " (timed out)" : ""}`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(opts.jobs, queue.length) }, worker));
  if (escaped) throw escaped;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const slug = [opts.agent, opts.model, opts.baseline ? "baseline" : "skill", opts.alwaysOn && "always-on"].filter(Boolean).join("_").replace(/[^\w.-]/g, "-");
  const dir = join(ROOT, "results", `${stamp}_${slug}`);
  console.log(`\n${writeResults(dir, label, results)}\nResults: ${dir}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(2);
});
