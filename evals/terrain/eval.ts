/**
 * The terrain eval: each task's request sent to headless Claude Code with only the scmJS MCP server (the default
 * map tools, no shell or file tools, none of the person's own settings), then the map it leaves checked.
 * `npm run eval:terrain -- --help`. Results go where the eval guide's report builder reads them.
 */
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { probe, savePng, type Probe } from "./maps";
import { common, TASKS, type Call, type Check, type Run } from "./tasks";

interface Options { tasks: string[] | null; model: string; out: string; reps: number; starcraft?: string; budget: number; timeout: number; dry: boolean }

const HELP = `npm run eval:terrain -- [options]
  --tasks <ids>      comma-separated task ids (all by default; see evals/terrain/TASKS.md)
  --model <id>       the agent's model (claude-opus-5-5)
  --reps <n>         runs of each task (1)
  --out <dir>        results folder (.claude/hillclimb/terrain-mcp/baseline)
  --starcraft <dir>  the copy of StarCraft to read tilesets from (the usual places otherwise)
  --budget <usd>     the most one task may spend (10)
  --timeout <min>    the longest one task may run (20)
  --dry              lay each task's maps and run its checks on the unchanged map, with no agent and nothing written`;

function options(argv: string[]): Options {
  const o: Options = { tasks: null, model: "claude-opus-5-5", out: ".claude/hillclimb/terrain-mcp/baseline", reps: 1, budget: 10, timeout: 20, dry: false };
  for (let i = 0; i < argv.length; i++) {
    const value = () => { const v = argv[++i]; if (v === undefined) throw new Error(`${argv[i - 1]} needs a value`); return v; };
    switch (argv[i]) {
      case "--tasks": o.tasks = value().split(",").map((s) => s.trim()).filter(Boolean); break;
      case "--model": o.model = value(); break;
      case "--reps": o.reps = Number(value()); break;
      case "--out": o.out = value(); break;
      case "--starcraft": o.starcraft = value(); break;
      case "--budget": o.budget = Number(value()); break;
      case "--timeout": o.timeout = Number(value()); break;
      case "--dry": o.dry = true; break;
      case "--help": case "-h": console.log(HELP); process.exit(0); break;
      default: throw new Error(`Unknown option ${argv[i]}\n${HELP}`);
    }
  }
  const unknown = o.tasks?.filter((id) => !TASKS.some((t) => t.id === id)) ?? [];
  if (unknown.length) throw new Error(`No task ${unknown.join(", ")}. Tasks: ${TASKS.map((t) => t.id).join(", ")}`);
  return o;
}

interface Session {
  events: unknown[];
  run: Run;
  model: string | null;
  cost: number | null;
  turns: number | null;
  usage: Record<string, number>;
  stopReason: string | null;
  status: "ok" | "error" | "timeout" | "no-server";
  note?: string;
  seconds: number;
}

/** One headless Claude Code session in `dir`, with the scmJS server kept to that folder. */
function session(o: Options, dir: string, prompt: string, config: string): Promise<Session> {
  const env = { ...process.env };
  // A session started from inside another Claude Code session must not think it is that session.
  for (const key of ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT", "CLAUDE_CODE_SSE_PORT"]) delete env[key];
  if (o.starcraft) env.SCMJS_STARCRAFT = resolve(o.starcraft);
  const args = [
    "-p", prompt, "--model", o.model, "--output-format", "stream-json", "--verbose",
    "--tools", "", "--strict-mcp-config", "--mcp-config", config, "--allowedTools", "mcp__scmjs",
    "--setting-sources", "", "--no-session-persistence", "--max-budget-usd", String(o.budget),
  ];
  const started = Date.now();
  return new Promise((done) => {
    const child = spawn("claude", args, { cwd: dir, env, stdio: ["ignore", "pipe", "pipe"] });
    const s: Session = { events: [], run: { reply: "", calls: [] }, model: null, cost: null, turns: null, usage: {}, stopReason: null, status: "ok", seconds: 0 };
    const pending = new Map<string, Call>();
    let buffer = "", stderr = "";
    const timer = setTimeout(() => { s.status = "timeout"; child.kill("SIGTERM"); }, o.timeout * 60_000);
    const take = (line: string) => {
      if (!line.trim()) return;
      let e: Record<string, any>;
      try { e = JSON.parse(line); } catch { return; }
      s.events.push(e);
      if (e.type === "system" && e.subtype === "init") {
        const server = (e.mcp_servers ?? []).find((m: { name: string }) => m.name === "scmjs");
        if (server?.status !== "connected") { s.status = "no-server"; s.note = `scmjs server ${server?.status ?? "missing"}`; }
      }
      if (e.type === "assistant") {
        s.model ??= e.message?.model ?? null;
        for (const block of e.message?.content ?? []) {
          if (block.type === "tool_use") {
            const call: Call = { name: String(block.name).replace(/^mcp__scmjs__/, ""), input: block.input ?? {}, error: false, result: "" };
            pending.set(block.id, call);
            s.run.calls.push(call);
          }
        }
      }
      if (e.type === "user") {
        for (const block of e.message?.content ?? []) {
          if (block.type !== "tool_result") continue;
          const call = pending.get(block.tool_use_id);
          if (!call) continue;
          call.error = block.is_error === true;
          call.result = typeof block.content === "string" ? block.content : (block.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
        }
      }
      if (e.type === "result") {
        s.run.reply = typeof e.result === "string" ? e.result : "";
        s.cost = e.total_cost_usd ?? null;
        s.turns = e.num_turns ?? null;
        s.usage = e.usage ?? {};
        s.stopReason = e.stop_reason ?? e.subtype ?? null;
        if (e.is_error && s.status === "ok") { s.status = "error"; s.note = e.subtype; }
      }
    };
    child.stdout.on("data", (chunk) => {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop()!;
      lines.forEach(take);
    });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("close", (code) => {
      clearTimeout(timer);
      take(buffer);
      if (code !== 0 && s.status === "ok") { s.status = "error"; s.note = stderr.trim().slice(-500) || `exit ${code}`; }
      s.seconds = (Date.now() - started) / 1000;
      done(s);
    });
  });
}

const STATE = {
  metrics: [
    { id: "pass", label: "Task passed", kind: "binary" },
    { id: "checks", label: "Checks met", kind: "float", scale: 1 },
  ],
  perf_fields: [
    { id: "tool_calls", label: "Tool calls" }, { id: "failed_calls", label: "Failed calls" },
    { id: "turns", label: "Turns" }, { id: "cost_usd", label: "Cost", unit: "$" }, { id: "latency_s", label: "Time", unit: "s" },
  ],
};

/** Every run's map before and after on one page: the checks passed lakes that were perfect hexagons, so look. */
function pictures(out: string, resultsFile: string) {
  const text = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const rows = readFileSync(resultsFile, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as { prompt_id: string; rep: number; prompt: string; grade: { pass: number }; checks: Check[] });
  const row = (r: (typeof rows)[number]) => `<section><h2>${text(r.prompt_id)} #${r.rep} · ${r.grade.pass ? "pass" : "FAIL"}</h2><p>${text(r.prompt)}</p><p>${text(r.checks.filter((c) => !c.ok).map((c) => `${c.name} ${c.detail ?? ""}`).join("; "))}</p>${["before", "after"].map((k) => `<img src="pictures/${text(r.prompt_id)}_rep${r.rep}_${k}.png" alt="${k}">`).join("")}</section>`;
  writeFileSync(join(out, "pictures.html"), `<!doctype html><meta charset="utf-8"><title>Terrain eval</title><style>body{font:15px system-ui;background:#1c150b;color:#efe5d0;margin:24px}img{width:48%;margin-right:1%}</style>${rows.map(row).join("")}`);
}

async function main() {
  const o = options(process.argv.slice(2));
  const out = resolve(o.out), flow = resolve(out, "..");
  for (const sub of ["traces", "pictures"]) mkdirSync(join(out, sub), { recursive: true });
  // The agent's folders are outside any git repository, as a person's maps folder usually is: inside this one it
  // tried map_diff against git HEAD.
  const work = join(tmpdir(), "scmjs-terrain-eval", out.replace(/[^\w.-]+/g, "_").slice(-80));
  mkdirSync(work, { recursive: true });
  if (!existsSync(join(flow, "_state.json"))) writeFileSync(join(flow, "_state.json"), JSON.stringify(STATE, null, 2) + "\n");
  const resultsFile = join(out, "results.jsonl");
  const done = new Set(existsSync(resultsFile) ? readFileSync(resultsFile, "utf8").split("\n").filter(Boolean).map((l) => { const r = JSON.parse(l); return `${r.prompt_id}#${r.rep}`; }) : []);
  const cli = resolve("cli/dist/scmjs.mjs");
  const tasks = TASKS.filter((t) => !o.tasks || o.tasks.includes(t.id));
  const summary: string[] = [];
  let spent = 0;
  for (const task of tasks) {
    for (let rep = 0; rep < o.reps; rep++) {
      const key = `${task.id}_rep${rep}`;
      if (o.dry) {
        const dir = join(work, `${key}.dry`);
        rmSync(dir, { recursive: true, force: true });
        mkdirSync(dir, { recursive: true });
        if (!await task.setup(dir, o.starcraft)) { console.log(`${key}: skipped, no local map`); continue; }
        const map = await probe(join(dir, task.target), o.starcraft);
        const checks = [...task.check(map, map, { reply: "", calls: [] }), ...common(map, map)];
        console.log(`${key}: ${checks.map((c) => `${c.ok ? "✓" : "✗"} ${c.name}${c.detail ? ` (${c.detail})` : ""}`).join("; ")}`);
        rmSync(dir, { recursive: true, force: true });
        continue;
      }
      if (done.has(`${task.id}#${rep}`)) { summary.push(`${key}: already done`); continue; }
      const dir = join(work, key);
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      if (!await task.setup(dir, o.starcraft)) { summary.push(`${key}: skipped, no local map`); continue; }
      const target = join(dir, task.target);
      const before = await probe(target, o.starcraft);
      savePng(join(out, "pictures", `${key}_before.png`), before.png);
      // The server's settings live beside the folder, not in it: the agent sees only the maps.
      const config = join(work, `${key}.mcp.json`);
      writeFileSync(config, JSON.stringify({ mcpServers: { scmjs: { type: "stdio", command: process.execPath, args: [cli, "mcp", "--folder", dir] } } }));
      process.stdout.write(`${key} … `);
      const s = await session(o, dir, task.prompt, config);
      let after: Probe | null = null, checks: Check[];
      try {
        after = await probe(target, o.starcraft);
        savePng(join(out, "pictures", `${key}_after.png`), after.png);
        checks = [...task.check(before, after, s.run), ...common(before, after)];
      } catch (e) {
        checks = [{ name: "the map opens", ok: false, detail: e instanceof Error ? e.message : String(e) }];
      }
      const met = checks.filter((c) => c.ok).length;
      const pass = s.status === "ok" && met === checks.length;
      spent += s.cost ?? 0;
      writeFileSync(join(out, "traces", `${key}.json`), JSON.stringify({ prompt: task.prompt, status: s.status, note: s.note, checks, events: s.events }, null, 1));
      const row = {
        prompt_id: task.id, rep, prompt: task.prompt, tags: [task.group, ...(task.local ? ["local map"] : [])],
        status: s.status === "ok" ? "ok" : s.status, stop_reason: s.stopReason, model: s.model,
        grade: { pass: pass ? 1 : 0, checks: checks.length ? met / checks.length : 0 }, checks, note: s.note,
        reply: s.run.reply, tools: s.run.calls.map((c) => c.name + (c.error ? " (failed)" : "")),
        usage: s.usage, latency_s: Math.round(s.seconds), tool_calls: s.run.calls.length, failed_calls: s.run.calls.filter((c) => c.error).length,
        turns: s.turns, cost_usd: s.cost, attachment: `pictures/${key}_after.png`,
      };
      appendFileSync(resultsFile, JSON.stringify(row) + "\n");
      const failed = checks.filter((c) => !c.ok).map((c) => c.name + (c.detail ? ` (${c.detail})` : ""));
      const line = `${pass ? "PASS" : "FAIL"} ${met}/${checks.length} · ${row.tool_calls} calls, ${row.failed_calls} failed · ${row.latency_s}s · $${(s.cost ?? 0).toFixed(2)}${s.status === "ok" ? "" : ` · ${s.status}${s.note ? `: ${s.note}` : ""}`}${failed.length ? `\n    failed: ${failed.join("; ")}` : ""}`;
      console.log(line);
      summary.push(`${key}: ${line}`);
    }
  }
  if (!o.dry) pictures(out, resultsFile);
  console.log(`\n${summary.join("\n")}\n\nSpent $${spent.toFixed(2)} in this run. Results: ${resultsFile}`);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
