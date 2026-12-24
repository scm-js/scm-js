/**
 * `scmjs mcp`: the map commands as an MCP server, driven here by the SDK's own client over an in-memory transport —
 * the tool list a client sees, a read, a round trip of triggers and strings as text, a change written to another
 * file, a failure that comes back as text the model can act on, and the game tools over a stand-in for the engine's map
 * runner (tests/support/mapRunner.ts; the real one needs the lifted game and a copy of StarCraft, which CI has not got).
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { findGameCopy } from "../cli/src/engine";
import { argumentError, createMcpServer, INSTRUCTIONS, MAX_FRAMES, outsideRoot, toolSetsOf, unreadableLine, type McpOptions, type ToolSet } from "../cli/src/mcp";
import { classicCopy, FAKE_TEST_RUNNER, stagedEngine } from "./support/mapRunner";
import { TEST_MAPS_DIR } from "./support/maps";
import { emptyDat, encodeDat } from "../src/formats/dat/table";
import { encodeTblFile } from "../src/formats/dat/tblFile";

type Result = { content: { type: string; text?: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };

const text = (r: Result) => r.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n");
const tmp = () => mkdtempSync(join(tmpdir(), "scmjs-mcp-"));

/** Whether a process is still there. */
const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };
/** `get`'s first answer that is not null, asked every 25 ms for up to five seconds. */
async function until<T>(get: () => T | null): Promise<T> {
  for (let i = 0; i < 200; i++) { const v = get(); if (v !== null) return v; await new Promise((r) => setTimeout(r, 25)); }
  throw new Error("waited five seconds for nothing");
}

/** A server and the SDK's client, linked in memory. */
async function connected(options?: McpOptions) {
  const client = new Client({ name: "test", version: "0" });
  const { server } = createMcpServer(options);
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  const call = async (name: string, args: Record<string, unknown>, extra?: Parameters<Client["callTool"]>[2]) => (await client.callTool({ name, arguments: args }, undefined, extra)) as Result;
  return { client, call };
}

describe("scmjs mcp", () => {
  let client: Client, call: Awaited<ReturnType<typeof connected>>["call"];
  let dir: string, ums: string;
  beforeAll(async () => {
    ({ client, call } = await connected());
    dir = tmp();
    ums = join(dir, "ums.scx");
    copyFileSync(join(TEST_MAPS_DIR, "ums.scx"), ums);
  });
  afterAll(async () => { await client.close(); });

  it("lists the tools with what each is for, and says how they fit together", async () => {
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name).sort();
    expect(names).toEqual(["account_info", "account_login", "doctor", "editor_close", "editor_open", "editor_picture", "editor_save", "editor_show", "editor_state", "library_get", "library_list", "library_remove", "library_set", "library_unlink", "map_analyze", "map_balance", "map_build", "map_check", "map_cost", "map_coverage", "map_diff", "map_doodads", "map_dump", "map_edit", "map_find", "map_generate", "map_info", "map_locations", "map_new", "map_optimize", "map_preview", "map_resize", "map_run", "map_script_api", "map_script_export", "map_script_import", "map_set", "map_settings", "map_strings_export", "map_strings_import", "map_strings_prune", "map_terrain", "map_terrain_apply", "map_terrain_blends", "map_terrain_inspect", "map_terrain_plan", "map_terrain_preview", "map_test", "map_trace", "map_triggers_export", "map_triggers_import", "map_units", "mod_check", "mod_diff", "mod_header", "mod_info", "mod_new", "mod_pack", "mod_play", "mod_unpack", "replay_info", "replay_map", "replay_sync", "share"]);
    for (const t of tools) {
      expect(t.description?.length ?? 0, t.name).toBeGreaterThan(60);
      expect((t.inputSchema as { properties?: object }).properties, t.name).toBeDefined();
    }
    expect(tools.find((t) => t.name === "map_info")?.annotations?.readOnlyHint).toBe(true);
    expect(tools.find((t) => t.name === "map_set")?.annotations?.destructiveHint).toBe(true);
    for (const name of ["map_trace", "map_cost", "map_coverage", "doctor", "mod_info", "mod_check", "mod_diff"]) expect(tools.find((t) => t.name === name)?.annotations?.readOnlyHint, name).toBe(true);
    for (const name of ["mod_unpack", "mod_pack", "mod_new", "mod_header"]) expect(tools.find((t) => t.name === name)?.annotations?.destructiveHint, name).toBe(true);
    expect(tools.find((t) => t.name === "mod_play")?.annotations?.openWorldHint).toBe(true);
    for (const name of ["map_trace", "map_cost"]) expect(Object.keys((tools.find((t) => t.name === name)!.inputSchema.properties ?? {}) as object), name).toContain("mod");
    expect(INSTRUCTIONS).toMatch(/mod_unpack writes it as a folder of text/);
    const trace = tools.find((t) => t.name === "map_trace")!;
    expect(trace.description).toMatch(/copy of StarCraft.*about 25 MB.*doctor/);
    const most = (name: string) => (tools.find((t) => t.name === name)!.inputSchema.properties as Record<string, { maximum?: number }>).frames.maximum;
    expect([most("map_trace"), most("map_cost")]).toEqual([MAX_FRAMES.trace, MAX_FRAMES.cost]);
    expect(client.getInstructions()).toBe(INSTRUCTIONS);
    expect(INSTRUCTIONS).toMatch(/map_trace and map_cost .* copy of StarCraft .* doctor says whether/);
  });

  it("serves the map tools alone or with the sets asked for, and says which are switched off and how to switch them on", async () => {
    const served = async (sets?: readonly ToolSet[]) => {
      const { server, tools } = createMcpServer({ sets });
      const [a, b] = InMemoryTransport.createLinkedPair();
      const c = new Client({ name: "test", version: "1" });
      await Promise.all([server.connect(a), c.connect(b)]);
      const instructions = c.getInstructions() ?? "";
      await c.close();
      return { tools, instructions };
    };
    const other = (tools: string[]) => tools.filter((n) => /^(mod_|replay_|account_|library_)|^share$/.test(n));
    const all = await served();
    expect(all.tools).toHaveLength(64);
    expect(all.instructions).toBe(INSTRUCTIONS);
    expect(all.instructions).not.toMatch(/Switched off/);
    const maps = await served([]);
    expect(maps.tools).toHaveLength(45);
    expect(other(maps.tools)).toEqual([]);
    // Everything a map maker asks for is there: the map and editor tools, doctor, the game and the pictures.
    for (const name of ["map_info", "map_edit", "map_test", "map_script_import", "map_build", "map_preview", "map_analyze", "editor_open", "doctor"]) expect(maps.tools, name).toContain(name);
    expect(maps.instructions).not.toMatch(/mod_unpack writes|library_get downloads|replay_map writes/);
    expect(maps.instructions).toMatch(/Switched off on this server: the mod tools \(mod_info, .*\); the replay tools \(replay_info, replay_map\); the scmjs\.dev account tools \(account_login, .*share, replay_sync\)\. When the person asks .* Settings ▸ Desktop app ▸ Extensions ▸ scmJS, and elsewhere by starting the server with --tools all \(or --tools mods,replays,account\)\.$/);
    const some = await served(["mods", "account"]);
    expect(other(some.tools).sort()).toEqual(other(all.tools).filter((n) => n !== "replay_info" && n !== "replay_map").sort());
    expect(some.instructions).toMatch(/mod_unpack writes it as a folder of text/);
    expect(some.instructions).toMatch(/Switched off on this server: the replay tools \(replay_info, replay_map\)\. .*--tools all \(or --tools replays\)\.$/);
    // The sets in the order the server names them, whatever order they were asked in.
    expect((await served(["account", "mods"])).tools).toEqual(some.tools);
  });

  it("reads which sets to serve from --tools, else from the settings an MCP bundle hands over, else the map tools alone", () => {
    expect(toolSetsOf(undefined, {})).toEqual([]);
    expect(toolSetsOf("all", {})).toEqual(["mods", "replays", "account"]);
    expect(toolSetsOf("maps", { SCMJS_TOOLS_MODS: "true" })).toEqual([]);
    expect(toolSetsOf("account, mods", {})).toEqual(["mods", "account"]);
    expect(toolSetsOf("Replays maps", {})).toEqual(["replays"]);
    expect(toolSetsOf(undefined, { SCMJS_TOOLS_MODS: "true", SCMJS_TOOLS_REPLAYS: "false", SCMJS_TOOLS_ACCOUNT: " TRUE " })).toEqual(["mods", "account"]);
    expect(toolSetsOf(undefined, { SCMJS_TOOLS_MODS: "${user_config.mod_tools}", SCMJS_TOOLS_ACCOUNT: "" })).toEqual([]);
    const refused = (flag: string) => { try { toolSetsOf(flag, {}); } catch (e) { return [(e as CliError).exitCode, (e as Error).message]; } return null; };
    expect(refused("mod")).toEqual([2, '--tools takes all, maps, or any of mods, replays, account, not "mod"']);
    expect(refused(" ")).toEqual([2, '--tools takes all, maps, or any of mods, replays, account, not " "']);
  });

  it("reads a map: the info lines without colour, and the report as structured data", async () => {
    const r = await call("map_info", { path: ums });
    expect(r.isError).toBeFalsy();
    expect(text(r)).toMatch(/^Test Scenario\n/);
    expect(text(r)).toMatch(/ {2}Map +64 × 64 · Badlands · Brood War 1\.04/);
    expect(text(r)).not.toMatch(/\x1b\[/);
    expect(r.structuredContent?.width).toBe(64);
    expect((r.structuredContent?.statistics as { triggers: { count: number } }).triggers.count).toBe(3);
    const dump = await call("map_dump", { path: ums });
    expect(text(dump)).toMatch(/^# scmjs map dump 2\n/);
    expect(text(dump)).toContain("## Triggers (3)");
  });

  it("checks a map and says whether it failed", async () => {
    const r = await call("map_check", { path: ums });
    expect(text(r)).toMatch(/^ums\.scx  ▲ 1 warning/);
    expect(r.structuredContent?.failed).toBe(false);
    expect((r.structuredContent?.issues as unknown[]).length).toBe(1);
  });

  it("takes triggers out as text and back in, written to another file", async () => {
    const out = join(dir, "more.scx");
    const exported = await call("map_triggers_export", { path: ums });
    expect(exported.structuredContent?.count).toBe(3);
    const first = text(exported).split(/\n(?=Trigger)/)[0];
    const imported = await call("map_triggers_import", { path: ums, text: first, append: true, out });
    expect(imported.isError).toBeFalsy();
    expect(text(imported)).toContain("3 → 4 triggers (1 added)");
    expect(readFileSync(ums)).toEqual(readFileSync(join(TEST_MAPS_DIR, "ums.scx")));
    const after = await call("map_info", { path: out });
    expect((after.structuredContent?.statistics as { triggers: { count: number } }).triggers.count).toBe(4);
    const diff = await call("map_diff", { a: ums, b: out });
    expect(diff.structuredContent?.same).toBe(false);
    expect(text(diff)).toContain("Triggers");
  });

  it("sets strings by number and the header, in place", async () => {
    const strings = await call("map_strings_export", { path: ums });
    // Not the first string: that is the map's name, which the header test below sets.
    const line = text(strings).split("\n").filter((l) => /^\d+\t\S/.test(l))[2];
    const index = line.split("\t")[0];
    const set = await call("map_strings_import", { path: ums, text: `${index}\tChanged by the model` });
    expect(text(set)).toContain("1 strings replaced");
    const header = await call("map_set", { path: ums, name: "Renamed" });
    expect(text(header)).toMatch(/Name: Test Scenario → Renamed\nWritten to /);
    const again = await call("map_strings_export", { path: ums });
    expect(text(again)).toContain(`${index}\tChanged by the model`);
    expect((await call("map_info", { path: ums })).structuredContent?.name).toBe("Renamed");
  });

  it("finds across maps, and makes a new one", async () => {
    const found = await call("map_find", { text: "Marine", paths: [ums, join(TEST_MAPS_DIR, "melee.scx")] });
    expect(text(found)).toMatch(/ums\.scx  \d+ match/);
    const none = await call("map_find", { text: "no such thing anywhere", paths: [ums] });
    expect(text(none)).toContain("Nothing in the map matches");
    const fresh = join(dir, "fresh.scx");
    const made = await call("map_new", { path: fresh, size: "64x64", players: 2 });
    expect(text(made)).toContain("64 × 64");
    expect((await call("map_check", { path: fresh })).structuredContent?.failed).toBe(false);
  });

  it("says what map_optimize would drop, and writes only when asked", async () => {
    const copy = join(dir, "optimize.scx");
    copyFileSync(ums, copy);
    const before = readFileSync(copy);
    const dry = await call("map_optimize", { path: copy });
    expect(text(dry)).toMatch(/^ℹ optimize\.scx: .* if written \(--dry-run: nothing written\)/);
    expect(dry.structuredContent?.dryRun).toBe(true);
    expect(readFileSync(copy)).toEqual(before);
    const done = await call("map_optimize", { path: copy, write: true });
    expect(text(done)).toMatch(/Written to /);
    expect(readFileSync(copy).length).toBeLessThan(before.length);
  });

  it("a failure is a result the model can read, with the hint", async () => {
    const missing = await call("map_info", { path: join(dir, "nowhere.scx") });
    expect(missing.isError).toBe(true);
    expect(text(missing)).toMatch(/^No file .*nowhere\.scx\nCheck the name/);
    const wrong = await call("map_triggers_import", { path: ums, text: "Trigger(\"Player 1\"){\nConditions:\n\tNo such condition();\nActions:\n}" });
    expect(wrong.isError).toBe(true);
    expect(text(wrong)).toMatch(/line \d+/);
    const nothing = await call("map_set", { path: ums });
    expect(nothing.isError).toBe(true);
    expect(text(nothing)).toContain("Nothing to set");
  });

  it("refuses `-`, which is the protocol here, not standard input or output", async () => {
    for (const [name, args] of [["map_info", { path: "-" }], ["map_strings_prune", { path: ums, out: "-" }], ["map_diff", { a: "-", b: ums }], ["map_find", { text: "x", paths: [ums, "-"] }]] as const) {
      const r = await call(name, args);
      expect(r.isError, name).toBe(true);
      expect(text(r), name).toMatch(/^`-` \(standard input or output\) is not a file here/);
    }
  });

  it("doctor says what this computer has, as text and as checks", async () => {
    // newestVersion asks npm; offline it says it could not.
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
    try {
      const r = await call("doctor", {});
      expect(r.isError).toBeFalsy();
      expect(text(r)).toMatch(/^scmjs (doctor|\S+ ·).*Node v/);
      expect(text(r)).not.toMatch(/\x1b\[/);
      const checks = r.structuredContent?.checks as { what: string; state: string; detail: string }[];
      expect(checks.map((c) => c.what)).toEqual(expect.arrayContaining(["Node", "StarCraft", "Game engine"]));
      expect(typeof r.structuredContent?.blocked).toBe("boolean");
    } finally { vi.unstubAllGlobals(); }
    // doctor starts the browser it finds to see that it runs, and gives it 5 seconds: room for a machine where it is slow.
  }, 30_000);
});

describe("scmjs mcp: map_check with a baseline, map_coverage", () => {
  it("map_check lists only the findings a baseline does not hold", async () => {
    const { client, call } = await connected();
    const dir = tmp(), map = join(dir, "ums.scx"), file = join(dir, "known.json");
    copyFileSync(join(TEST_MAPS_DIR, "ums.scx"), map);
    try {
      expect(text(await call("map_check", { path: map, baseline: file }))).toMatch(/^No baseline .*known\.json/);
      writeFileSync(file, JSON.stringify({ maps: { "ums.scx": [{ level: "warn", where: "Triggers", text: "Nothing makes Player 1 lose: no Defeat, and no Victory or Draw for another player. A scenario does not end when a player's units are gone." }, { level: "warn", where: "Units", text: "Gone since." }] } }));
      const r = await call("map_check", { path: map, baseline: file });
      expect(text(r)).toBe("ums.scx  ✔ no new problems · 1 known, 1 fixed since the baseline");
      expect(r.structuredContent).toMatchObject({ issues: [], failed: false, baseline: { file, suppressed: 1, fixed: 1, new: 0 } });
      expect((await call("map_check", { path: map, baseline: "-" })).isError).toBe(true);
    } finally { await client.close(); }
  });

  it("map_coverage plays the replays and counts the triggers, its lines on standard error", async () => {
    const { client, call } = await connected({ engine: stagedEngine(tmp()).dir });
    const { writeReplay, cmds } = await import("@scm-js/replay/write");
    const { readArchive } = await import("../src/editor/mapFile");
    const map = join(TEST_MAPS_DIR, "ums.scx"), reps = tmp();
    const chk = (await readArchive(new Uint8Array(readFileSync(map)))).chk;
    for (const n of ["a.rep", "parted.rep"]) writeFileSync(join(reps, n), writeReplay({ format: "legacy", gameType: 10, players: [{ index: 0, id: 0, name: n, type: 2 }], commands: cmds([]), chk }));
    const stdout = vi.spyOn(process.stdout, "write");
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    try {
      const r = await call("map_coverage", { path: map, replays: [reps], starcraft: classicCopy(tmp()) });
      expect(r.isError).toBeFalsy();
      expect(stdout).not.toHaveBeenCalled();
      expect(stderr.mock.calls.map((c) => String(c[0]))).toEqual(expect.arrayContaining([expect.stringMatching(/^ums\.scx · 3 triggers · 2 replays to play/)]));
      expect(text(r).split("\n")[0]).toMatch(/^▲ (.*\/)?ums\.scx: 2 of 3 triggers fired in 2 games; 1 never fired$/);
      expect(text(r)).toMatch(/1 game went out of step with the map: parted\.rep at 0:21/);
      const data = r.structuredContent as { games: { name: string }[]; rows: { number: number; fired: number; why?: string }[] };
      expect(data.games).toHaveLength(2);
      expect(data.rows.map((x) => x.fired)).toEqual([49, 2, 0]);
      expect(data.rows[2].why).toMatch(/^Bring \(condition 1\) was the last to fail/);
      expect((await call("map_coverage", { path: map, replays: ["-"] })).isError).toBe(true);
    } finally { stdout.mockRestore(); stderr.mockRestore(); await client.close(); }
  });
});

describe("scmjs mcp: the game tools", () => {
  const ums = join(TEST_MAPS_DIR, "ums.scx");
  let weigh: string;
  beforeAll(() => {
    weigh = join(tmp(), "weigh.mjs");
    writeFileSync(weigh, "export const weigher = () => ({ trigger: () => 0, record: () => 0 });\n");
  });

  it("map_trace runs the map: the command's lines, its --json data, progress to the client and nothing on standard output", async () => {
    const { client, call } = await connected({ engine: stagedEngine(tmp()).dir });
    const copy = classicCopy(tmp());
    const progress: number[] = [];
    const stdout = vi.spyOn(process.stdout, "write");
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    try {
      const r = await call("map_trace", { path: ums, frames: 1300, seed: 5, starcraft: copy }, { onprogress: (p) => progress.push(p.progress) });
      expect(r.isError).toBeFalsy();
      expect(stdout).not.toHaveBeenCalled();
      // The runner's live lines (the start, a progress line each 600 frames) went to standard error.
      expect(stderr.mock.calls.map((c) => String(c[0]))).toEqual(expect.arrayContaining([expect.stringMatching(/^ums\.scx 64 × 64, badlands · 3 triggers · seed 5/), expect.stringMatching(/frame +600 +19 passes/)]));
      expect(progress).toEqual([600, 1200]);
      const lines = text(r).split("\n");
      expect(lines[0]).toMatch(/^✔ ums\.scx: 3 triggers · 1,300 frames \(0:54 of play\) · 41 passes · 2 fired · 1 never/);
      expect(lines).toContain("  Never fired (1 of 3)");
      expect(text(r)).toMatch(/Bring \(condition 1\) was the last to fail, at frame 1,242/);
      expect(text(r)).not.toMatch(/\x1b\[/);
      const data = r.structuredContent as { file: string; rows: { fired: number }[]; copies: unknown[]; engine: { build: string }; game: { kind: string }; frame: number };
      expect(data.file).toBe("ums.scx");
      expect(data.rows.map((x) => x.fired)).toEqual([41, 1, 0]);
      expect(data.copies).toHaveLength(3);
      expect(data.engine.build).toBe("abcdef123456");
      expect(data.game.kind).toBe("classic");
    } finally { stdout.mockRestore(); stderr.mockRestore(); await client.close(); }
  });

  it("map_cost weighs it, the frame-by-frame series as data", async () => {
    const { client, call } = await connected({ engine: stagedEngine(tmp()).dir, weigh });
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    try {
      const r = await call("map_cost", { path: ums, frames: 310, starcraft: classicCopy(tmp()) });
      expect(r.isError).toBeFalsy();
      expect(text(r)).toMatch(/^✔ ums\.scx: triggers cost 0\.024 ms a frame on average where they ran \(10 of 308 frames\)/);
      expect(text(r)).toContain("Costliest triggers, a frame they ran in");
      const data = r.structuredContent as { averageMs: number; rows: unknown[]; series: { ns: number[]; weighed: boolean } };
      expect(data.averageMs).toBeCloseTo(0.024, 5);
      expect(data.rows).toHaveLength(2);
      expect(data.series.ns).toHaveLength(308);
      expect(data.series.weighed).toBe(true);
    } finally { stderr.mockRestore(); await client.close(); }
  });

  it("a cancelled request stops the game: the runner is killed, and the server goes on answering", async () => {
    const { client, call } = await connected({ engine: stagedEngine(tmp()).dir });
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const slow = join(tmp(), "slow.scx");    // the stand-in starts it and waits to be killed
    copyFileSync(ums, slow);
    try {
      const stop = new AbortController();
      const run = call("map_trace", { path: slow, starcraft: classicCopy(tmp()) }, { signal: stop.signal });
      const pid = await until(() => (existsSync(`${slow}.pid`) ? Number(readFileSync(`${slow}.pid`, "utf8")) : null));
      expect(alive(pid)).toBe(true);
      stop.abort();
      await expect(run).rejects.toThrow();
      // The client gives up at once; the server hears the cancellation and kills the runner.
      expect(await until(() => (alive(pid) ? null : true))).toBe(true);
      const after = await call("map_info", { path: ums });
      expect(after.isError).toBeFalsy();
    } finally { stderr.mockRestore(); await client.close(); }
  });

  it("no copy of the game, no map runner, no weigher, a map the game refused: text the model can act on", async () => {
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const staged = await connected({ engine: stagedEngine(tmp()).dir });
    const older = await connected({ engine: stagedEngine(tmp(), false).dir });
    try {
      const noCopy = await staged.call("map_trace", { path: ums, starcraft: tmp() });
      expect(noCopy.isError).toBe(true);
      expect(text(noCopy)).toMatch(/is not a copy of StarCraft\.\nA Remastered installation/);
      const noRunner = await older.call("map_trace", { path: ums, starcraft: classicCopy(tmp()) });
      expect(noRunner.isError).toBe(true);
      expect(text(noRunner)).toMatch(/has no map runner\.\nscmjs map trace \(and map cost, rush and test\) needs a play page deployed with one; .* must hold a map-<hash>\.mjs\.$/);
      // The weigher is built beside the command; the source tree has none.
      const noWeigher = await staged.call("map_cost", { path: ums, starcraft: classicCopy(tmp()) });
      expect(noWeigher.isError).toBe(true);
      expect(text(noWeigher)).toContain("The weigher is not beside the command");
      const bad = join(tmp(), "bad.scx");
      copyFileSync(ums, bad);
      const refused = await staged.call("map_trace", { path: bad, starcraft: classicCopy(tmp()) });
      expect(refused.isError).toBe(true);
      expect(text(refused)).toMatch(/^the game did not take this map\n/);
      const tooLong = await staged.call("map_trace", { path: ums, frames: MAX_FRAMES.trace + 1 });
      expect(tooLong.isError).toBe(true);
      // `mod` (the command's --mod) on an engine whose runners take no mod: the version it needs, nothing written
      const modDir = join(tmp(), "mod");
      mkdirSync(join(modDir, "arr"), { recursive: true });
      writeFileSync(join(modDir, "arr", "units.dat"), new Uint8Array(8));
      const noMods = await staged.call("map_trace", { path: ums, starcraft: classicCopy(tmp()), mod: modDir });
      expect(noMods.isError).toBe(true);
      expect(text(noMods)).toMatch(/cannot lay a mod over the game: --mod needs runners of mod overlay version 1/);
    } finally { stderr.mockRestore(); await staged.client.close(); await older.client.close(); }
  });
});

const copy = (() => { try { return findGameCopy(process.env.SCMJS_STARCRAFT); } catch { return null; } })();
/** A real replay, where one is at hand (none is committed): a path in SCMJS_TEST_REPLAY, else scm-sim's test replay beside this clone. */
const REPLAY = process.env.SCMJS_TEST_REPLAY ?? join(homedir(), "github", "scm-sim", "data", "replays", "legacy_cp949.rep");

describe("scmjs mcp: map_test", () => {
  const answer = join(tmp(), "answer.json");
  const fired = (row: number, n: number, first: number | null) => ({ player: 0, row, fired: n, continued: 0, failed: 0, firstFired: first, lastFired: first, lastFail: null, flags: 0 });
  beforeAll(() => {
    process.env.SCMJS_TEST_ANSWER = answer;
    writeFileSync(answer, JSON.stringify({ frame: 240, ended: true, trace: [fired(0, 1, 2), fired(2, 1, 95)], observed: { switches: [0], resources: [[150, 0]], outcomes: ["victory", null, null, null, null, null, null, null], texts: [{ frame: 2, text: "Hold the base." }, { frame: 95, text: "The alarm is raised." }] } }));
  });
  afterAll(() => { delete process.env.SCMJS_TEST_ANSWER; });
  /** The server kept to a folder with a copy of the test map in it, over the test runner's stand-in. */
  async function staged() {
    const dir = tmp(), map = join(dir, "ums.scx");
    copyFileSync(join(TEST_MAPS_DIR, "ums.scx"), map);
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const c = await connected({ engine: stagedEngine(tmp(), true, FAKE_TEST_RUNNER).dir, root: dir });
    return { ...c, dir, map, starcraft: classicCopy(tmp()), done: async () => { stderr.mockRestore(); await c.client.close(); } };
  }

  it("plays scenarios given inline and says what held, how the game ended, what was shown and which triggers fired", async () => {
    const { call, map, dir, starcraft, done } = await staged();
    try {
      const r = await call("map_test", { path: map, starcraft, scenarios: [
        { name: "the alarm", frames: "0:10", steps: [{ at: 24, order: "move", to: [10, 12] }], expect: [{ switch: "Alarm raised" }, { outcome: "victory", player: 1 }, { text: "alarm" }, { minerals: ">= 500", player: 1 }] },
        { name: "look" },
      ] });
      expect(r.isError).toBeFalsy();
      const lines = text(r).split("\n");
      expect(lines[0]).toBe("ums.scx: 3 triggers, 2 scenarios played");
      expect(lines.slice(1, 6)).toEqual([
        "  ✖ the alarm  3 of 4 expectations held",
        '      ✔ switch "Alarm raised" is set: it is set',
        "      ✔ Player 1's game ended in victory: it ended in victory",
        '      ✔ "alarm" was shown: shown at frame 95',
        "      ✖ Player 1 has at least 500 minerals: it has 150",
      ]);
      expect(lines[6]).toMatch(/^      replay of this game: .*ums\.tests.the-alarm\.rep \(map_trace takes it as `replay`/);
      expect(lines.slice(7, 14)).toEqual([
        "      ran to 0:10 (frame 240): the game ended, Player 1 victory; Player 1 has 150 minerals and 0 gas",
        "      shown (2 lines):",
        '        0:00  "Hold the base."',
        '        0:04  "The alarm is raised."',
        "      fired (2 triggers), by when first:",
        '        0:00  #1 "Opening"',
        "        0:04  #3",
      ]);
      expect(lines).toContain("  · look  expects nothing");
      expect(lines.at(-1)).toBe("✖ 1 failed, 1 expected nothing");
      const data = r.structuredContent as { passed: number; failed: number; scenarios: { name: string; ok: boolean; happened: { ended: boolean; outcomes: unknown[]; texts: unknown[] } }[] };
      expect([data.failed, data.scenarios.map((x) => x.name)]).toEqual([1, ["the alarm", "look"]]);
      expect(data.scenarios[0].happened).toMatchObject({ ended: true, minerals: 150, outcomes: [{ player: 0, outcome: "victory" }] });
      // The failed game's replay is kept beside the map; nothing else was written, the map least of all.
      expect(existsSync(join(dir, "ums.tests", "ums.tests.the-alarm.rep"))).toBe(true);
      expect(existsSync(join(dir, "ums.tests.json"))).toBe(false);
      expect(readFileSync(map)).toEqual(readFileSync(join(TEST_MAPS_DIR, "ums.scx")));
    } finally { await done(); }
  });

  it("keeps scenarios with `save`, plays the file with the path alone, and picks scenarios by name", async () => {
    const { call, map, dir, starcraft, done } = await staged();
    try {
      const none = await call("map_test", { path: map, starcraft });
      expect([none.isError, text(none)]).toEqual([true, `No tests file ${join(dir, "ums.tests.json")}\nGive the scenarios to play in \`scenarios\`; with \`save\` they are written to that file.`]);
      const kept = await call("map_test", { path: map, starcraft, save: true, scenarios: [{ name: "wins", expect: [{ outcome: "victory", player: 1 }] }, { name: "ends", expect: [{ ended: true }] }] });
      expect(text(kept)).toMatch(/✔ 2 passed\nKept in .*ums\.tests\.json: 2 added\. map_test with the path alone plays the file\.$/);
      expect(JSON.parse(readFileSync(join(dir, "ums.tests.json"), "utf8")).scenarios.map((x: { name: string }) => x.name)).toEqual(["wins", "ends"]);
      expect(text(await call("map_test", { path: map, starcraft })).split("\n")[0]).toBe("ums.scx: 3 triggers, 2 scenarios played");
      const one = await call("map_test", { path: map, starcraft, only: ["Ends"] });
      expect(text(one).split("\n").slice(0, 2)).toEqual(["ums.scx: 3 triggers, 1 scenario played", "  ✔ ends  1 of 1 expectation held"]);
      expect(text(await call("map_test", { path: map, starcraft, only: ["nope"] }))).toMatch(/^No scenario is named "nope" in /);
      // A scenario that expects nothing is played but not kept: a tests file's scenarios all expect something.
      const open = await call("map_test", { path: map, starcraft, save: true, scenarios: [{ name: "look" }] });
      expect([open.isError, text(open)]).toEqual([true, 'ums.tests.json: "look": expects nothing, so it would pass whatever the game did: give it an "expect" list']);
      expect((await call("map_test", { path: map, starcraft, save: true })).isError).toBe(true);
    } finally { await done(); }
  });

  it("refuses what it cannot play before any game starts: a misspelt key, a path outside the folder, a run too long", async () => {
    const { call, map, starcraft, done } = await staged();
    try {
      expect(text(await call("map_test", { path: map, starcraft, scenarios: [{ name: "a", expect: [{ trigger: 1, fird: true }] }] }))).toBe('ums.tests.json: "a": expect[0]: "fird" is not something the tests know: did you mean "fired"?');
      expect(text(await call("map_test", { path: map, starcraft, tests: ["../other.tests.json"] }))).toMatch(/^\.\.\/other\.tests\.json is outside the folder the tools work in/);
      expect(text(await call("map_test", { path: map, starcraft, scenarios: [{ name: "a", replay: "../../game.rep", expect: [{ ended: true }] }] }))).toMatch(/^\.\.\/\.\.\/game\.rep is outside the folder the tools work in/);
      expect(text(await call("map_test", { path: map, starcraft, scenarios: [{ name: "a", frames: MAX_FRAMES.test + 1 }] }))).toMatch(/^"a" runs 86,401 frames: a scenario here runs 86,400 at most/);
    } finally { await done(); }
  });
});

describe("scmjs mcp: the picture and the replay's map", () => {
  it("lists map_preview and replay_map with their annotations", async () => {
    const { client } = await connected();
    const { tools } = await client.listTools();
    expect(tools.find((t) => t.name === "map_preview")?.annotations?.readOnlyHint).toBe(true);
    expect(tools.find((t) => t.name === "replay_map")?.annotations?.destructiveHint).toBe(true);
    expect((tools.find((t) => t.name === "map_preview")?.inputSchema as { properties: Record<string, { maximum?: number }> }).properties.scale.maximum).toBe(8);
    await client.close();
  });

  it("map_preview without a copy of the game is a readable failure", async () => {
    const { client, call } = await connected();
    const r = await call("map_preview", { path: join(TEST_MAPS_DIR, "ums.scx"), starcraft: mkdtempSync(join(tmpdir(), "scmjs-no-game-")) });
    expect(r.isError).toBe(true);
    expect(r.content[0].text).toMatch(/StarCraft/);
    const odd = await call("map_preview", { path: join(TEST_MAPS_DIR, "ums.scx"), scale: 3 });
    expect(odd.isError).toBe(true);
    expect(odd.content[0].text).toContain("scale takes 1, 2, 4 or 8");
    await client.close();
  });

  it.skipIf(!copy)("map_preview answers with a PNG of the map and its facts", async () => {
    const { client, call } = await connected();
    const r = await call("map_preview", { path: join(TEST_MAPS_DIR, "ums.scx"), scale: 2 });
    expect(r.isError).toBeFalsy();
    const image = r.content.find((c) => c.type === "image") as { data: string; mimeType: string };
    expect(image.mimeType).toBe("image/png");
    const png = Buffer.from(image.data, "base64");
    expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    expect(png.readUInt32BE(16)).toBe(128);
    expect(r.structuredContent?.picture).toMatchObject({ width: 128, height: 128, scale: 2 });
    expect(r.content.find((c) => c.type === "text")?.text).toMatch(/^ums\.scx: 64 × 64, badlands, drawn at 2 px a tile/);
    await client.close();
  });

  it("map_analyze is read-only, checks its scale and says when there is no copy of the game", async () => {
    const { client, call } = await connected();
    const { tools } = await client.listTools();
    expect(tools.find((t) => t.name === "map_analyze")?.annotations?.readOnlyHint).toBe(true);
    const none = await call("map_analyze", { path: join(TEST_MAPS_DIR, "melee.scx"), starcraft: mkdtempSync(join(tmpdir(), "scmjs-no-game-")) });
    expect(none.isError).toBe(true);
    expect(none.content[0].text).toMatch(/StarCraft/);
    const odd = await call("map_analyze", { path: join(TEST_MAPS_DIR, "melee.scx"), scale: 3 });
    expect(odd.content[0].text).toContain("scale takes 1, 2, 4 or 8");
    await client.close();
  });

  it.skipIf(!copy)("map_analyze answers with the layout, and the picture when asked", async () => {
    const { client, call } = await connected();
    const r = await call("map_analyze", { path: join(TEST_MAPS_DIR, "melee.scx"), picture: true, scale: 2 });
    expect(r.isError).toBeFalsy();
    expect(r.content.find((c) => c.type === "image")).toBeTruthy();
    expect((r.structuredContent as { starts: unknown[] }).starts).toHaveLength(2);
    expect(r.content.find((c) => c.type === "text")?.text).toMatch(/Start/);
    await client.close();
  });

  it.skipIf(!existsSync(REPLAY))("replay_map writes the replay's map, and refuses a file that is there", async () => {
    const { client, call } = await connected();
    const out = join(mkdtempSync(join(tmpdir(), "scmjs-replay-map-")), "game.scx");
    const r = await call("replay_map", { path: REPLAY, out });
    expect(r.isError).toBeFalsy();
    expect(r.content[0].text).toMatch(/: \d+ × \d+, from legacy_cp949\.rep\nWritten to /);
    expect((await call("map_info", { path: out })).isError).toBeFalsy();
    const again = await call("replay_map", { path: REPLAY, out });
    expect(again.isError).toBe(true);
    expect(again.content[0].text).toContain("already exists");
    await client.close();
  });
});

describe("scmjs mcp: the mod tools", () => {
  it("starts a mod, packs it, reads it back, unpacks, checks and compares it", { timeout: 60_000 }, async () => {
    const { client, call } = await connected();
    const dir = tmp();
    const mod = join(dir, "mymod");
    const made = await call("mod_new", { path: mod, name: "My Mod" });
    expect(made.isError).toBeFalsy();
    expect(text(made)).toMatch(/^My Mod: mod\.json, README\.md in /);
    mkdirSync(join(mod, "files", "glue"), { recursive: true });
    writeFileSync(join(mod, "files", "glue", "title.txt"), "a mod's own file");
    const packed = await call("mod_pack", { path: mod, out: join(dir, "mymod.mpq") });
    expect(packed.isError).toBeFalsy();
    expect(text(packed)).toMatch(/^Written .*mymod\.mpq: 1 files, \d+ bytes, zlib/);
    expect(packed.structuredContent).toMatchObject({ form: "mpq", members: 1, compression: "zlib" });
    const info = await call("mod_info", { path: join(dir, "mymod.mpq") });
    expect(text(info)).toMatch(/^mymod\nA mod for StarCraft/);
    expect(info.structuredContent).toMatchObject({ files: 1, kind: "archive" });
    const unpacked = await call("mod_unpack", { path: join(dir, "mymod.mpq"), out: join(dir, "again") });
    expect(unpacked.isError).toBeFalsy();
    expect(readFileSync(join(dir, "again", "files", "glue", "title.txt"), "utf8")).toBe("a mod's own file");
    expect(unpacked.structuredContent).toMatchObject({ members: 1, kept: [] });
    expect(unpacked.structuredContent).not.toHaveProperty("manifest");
    const checked = await call("mod_check", { path: join(dir, "again") });
    expect(checked.structuredContent).toMatchObject({ failed: false, findings: [] });
    writeFileSync(join(dir, "again", "files", "glue", "title.txt"), "changed");
    const diff = await call("mod_diff", { a: mod, b: join(dir, "again") });
    expect(text(diff)).toMatch(/1 other file changed/);
    const refused = await call("mod_unpack", { path: join(dir, "mymod.mpq"), out: "-" });
    expect(refused.isError).toBe(true);
    const missing = await call("mod_pack", { path: join(dir, "nowhere") });
    expect(text(missing)).toMatch(/No folder .*nowhere/);
    await client.close();
  });
});

describe("scmjs mcp: mod_header and mod_play", () => {
  /** A mod folder with every table the header names: units by unitnames.tbl, the rest by stat_txt.tbl's labels. */
  function testMod(): string {
    const folder = join(tmp(), "Test Mod");
    const stat = [...Array.from({ length: 228 }, () => "\0"), "Gauss Rifle\0", "Stim Packs\0", "U-238 Shells\0"];
    const label = (x: string) => stat.indexOf(`${x}\0`) + 1;
    const names = Array.from({ length: 228 }, () => "\0");
    names[7] = "Terran Mason\0";
    const weapons = emptyDat("weapons"); weapons.columns.label[0] = label("Gauss Rifle");
    const upgrades = emptyDat("upgrades"); upgrades.columns.label[16] = label("U-238 Shells");
    const techs = emptyDat("techdata"); techs.columns.label[0] = label("Stim Packs");
    const files: [string, Uint8Array][] = [
      ["arr/units.dat", encodeDat(emptyDat("units"))], ["arr/weapons.dat", encodeDat(weapons)], ["arr/upgrades.dat", encodeDat(upgrades)], ["arr/techdata.dat", encodeDat(techs)],
      ["rez/unitnames.tbl", encodeTblFile({ strings: names, encoding: "windows-1252" })], ["rez/stat_txt.tbl", encodeTblFile({ strings: stat, encoding: "windows-1252" })],
    ];
    for (const [name, bytes] of files) { mkdirSync(join(folder, name, ".."), { recursive: true }); writeFileSync(join(folder, name), bytes); }
    return folder;
  }

  it("mod_header writes the header and ids, and with `bot` the mod into the bot's scmbot.json", async () => {
    const { client, call } = await connected();
    try {
      const mod = testMod(), bot = tmp();
      writeFileSync(join(bot, "scmbot.json"), JSON.stringify({ key: "mine", name: "Mine" }, null, 2));
      const r = await call("mod_header", { path: mod, out: bot, bot: true });
      expect(r.isError).toBeFalsy();
      const lines = text(r).split("\n");
      expect(lines[0]).toMatch(/^Test Mod: \d+ units, 1 weapons, 1 upgrades, 1 techs named · hash [0-9a-f]{16}$/);
      expect(lines).toContain(`Header: ${join(bot, "Test_Mod.h")}`);
      expect(text(r)).toMatch(/scmbot\.json now names the mod: build the bot again \(scmjs bot build\)/);
      const data = r.structuredContent as { mod: { name: string; hash: string }; counts: { units: number }; files: { header: string; scmbot: string | null } };
      expect(data.mod.name).toBe("Test Mod");
      expect(readFileSync(join(bot, "Test_Mod.h"), "utf8")).toContain("Terran_Mason");
      expect(JSON.parse(readFileSync(join(bot, "scmbot.json"), "utf8")).mod).toEqual({ name: "Test Mod", hash: data.mod.hash });
      const notABot = await call("mod_header", { path: mod, out: tmp(), bot: true });
      expect(notABot.isError).toBe(true);
      expect(text(notABot)).toMatch(/has no scmbot\.json: --bot writes into a bot's folder/);
    } finally { await client.close(); }
  });

  it("mod_play hands the mod over and returns the link and what the page said; a page never reached is said", { timeout: 30_000 }, async () => {
    const { client, call } = await connected();
    const was = { browser: process.env.BROWSER, play: process.env.SCMJS_PLAY_URL };
    process.env.BROWSER = "none";
    process.env.SCMJS_PLAY_URL = "http://play.test/";
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const linkOf = () => { for (const c of stderr.mock.calls) { const m = /http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]+/.exec(String(c[0])); if (m) return m[0]; } return null; };
    try {
      const mod = testMod(), map = join(tmp(), "ums.scx");
      copyFileSync(join(TEST_MAPS_DIR, "ums.scx"), map);
      const noMap = await call("mod_play", { path: mod, bot: "cosmonarchy-example" });
      expect(text(noMap)).toMatch(/`bot` needs `map`/);
      const pending = call("mod_play", { path: mod, map, bot: "cosmonarchy-example", race: "terran" });
      const link = await until(linkOf);
      const manifest = await (await fetch(`${link}/manifest`)).json();
      expect(manifest.handoff).toEqual({ setup: true, useMapSettings: null, bot: { key: "cosmonarchy-example", race: 1 } });
      await fetch(`${link}/message`, { method: "POST", body: JSON.stringify({ type: "scmjs.play.ready" }) });
      await fetch(`${link}/message`, { method: "POST", body: JSON.stringify({ type: "scmjs.play.shown", name: "ums.scx", bot: "Cosmonarchy Example — made for Cosmonarchy BW" }) });
      const r = await pending;
      expect(r.isError).toBeFalsy();
      expect(text(r).split("\n")).toEqual([
        "Test Mod is on the play page's setup screen, the bot's row: Cosmonarchy Example — made for Cosmonarchy BW. The person presses Start Game.",
        `Hand-over page: ${link}`, "The page said: scmjs.play.ready, scmjs.play.shown",
      ]);
      expect(r.structuredContent).toMatchObject({ link, name: "Test Mod", shown: true, started: false, error: null, bot: "Cosmonarchy Example — made for Cosmonarchy BW" });
      stderr.mockClear();
      const unanswered = await call("mod_play", { path: mod, wait: 10 });
      expect(unanswered.isError).toBe(true);
      expect(text(unanswered)).toMatch(/^The play page did not take the mod\. The hand-over page was http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]+; the person can open it/);
    } finally {
      stderr.mockRestore();
      for (const [k, v] of [["BROWSER", was.browser], ["SCMJS_PLAY_URL", was.play]] as const) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
      await client.close();
    }
  });
});

describe("scmjs mcp: map_units, map_locations, map_edit", () => {
  type Edited = { edits: Record<string, unknown>[]; modified: boolean; dryRun: boolean; written: { path: string; bytes: number } | null; diff: { units: { change: string; text: string }[]; locations: { change: string; number: number }[]; sections: { name: string }[] } | null };
  let client: Client, call: Awaited<ReturnType<typeof connected>>["call"];
  let dir: string, map: string, original: Buffer;
  beforeAll(async () => {
    ({ client, call } = await connected());
    dir = tmp();
    map = join(dir, "ums.scx");
    copyFileSync(join(TEST_MAPS_DIR, "ums.scx"), map);
    original = readFileSync(map);
  });
  afterAll(async () => { await client.close(); });

  it("lists them: the two readers read only, the editor writes, and an edit is one flat object", async () => {
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(64);
    for (const name of ["map_units", "map_locations"]) expect(tools.find((t) => t.name === name)?.annotations?.readOnlyHint, name).toBe(true);
    const edit = tools.find((t) => t.name === "map_edit")!;
    expect(edit.annotations?.destructiveHint).toBe(true);
    const item = (edit.inputSchema.properties as { edits: { items: { properties: Record<string, { enum?: string[] }>; required: string[]; additionalProperties: boolean; oneOf?: unknown } } }).edits.items;
    expect(item.properties.op.enum).toEqual(["place_unit", "move_units", "update_units", "remove_units", "add_location", "edit_location", "remove_locations", "place_sprite", "remove_sprites", "set_fog", "heal_terrain", "pin_terrain", "paint_terrain", "place_doodad", "scatter_doodads", "remove_doodads", "stamp_blend"]);
    expect([item.required, item.additionalProperties, item.oneOf]).toEqual([["op"], false, undefined]);
    // Every kind is in the description with its fields, since the schema does not say which kind takes which.
    for (const op of item.properties.op.enum!) expect(edit.description, op).toContain(`- ${op}: `);
    expect(JSON.stringify(edit).length).toBeLessThan(12000);
    expect(INSTRUCTIONS).toMatch(/map_units and map_locations list .* map_edit changes all of these .* paints terrain by type .* places, moves, changes and removes units/);
  });

  it("map_units gives the rows with their indices, filtered; map_locations the numbers and names", async () => {
    const units = await call("map_units", { path: map, player: 1, location: "Base" });
    expect(text(units)).toMatch(/^ums\.scx {2}4 of 21 units\n\s+index\s+unit\s+player\s+x,y\s+tile\n\s+0\s+Start Location\s+Player 1\s+336,1744\s+10,54\n/);
    expect(text(units)).toMatch(/\n\s+18\s+Terran Ghost\s+Player 1\s+496,1616\s+15,50\s+energy 75%, cloaked$/);
    const data = units.structuredContent as { total: number; matched: number; units: { index: number; unit: string; player: number; x: number; y: number }[] };
    expect([data.total, data.matched, data.units.map((u) => u.index)]).toEqual([21, 4, [0, 16, 17, 18]]);
    expect(data.units[2]).toEqual({ index: 17, id: 0, unit: "Terran Marine", player: 1, x: 464, y: 1616, tileX: 14, tileY: 50, hitPoints: 50 });
    const byType = (await call("map_units", { path: map, unit: 176, tiles: { x0: 0, y0: 40, x1: 20, y1: 64 } })).structuredContent as { units: { index: number }[] };
    expect(byType.units.map((u) => u.index)).toEqual([1, 2, 3, 4, 5, 6]);
    const none = await call("map_units", { path: map, unit: "Terran Wraith" });
    expect(text(none)).toBe("ums.scx  0 of 21 units");
    const bad = await call("map_units", { path: map, location: "Nope" });
    expect([bad.isError, text(bad)]).toEqual([true, 'No location is called "Nope"\nThe map has 1 "Base", 2 "Nest", 3 "Middle", 64 "Anywhere".']);

    const locations = await call("map_locations", { path: map });
    expect(text(locations)).toMatch(/^ums\.scx {2}3 locations, and Anywhere\n\s+number\s+name\s+pixels\s+tiles\s+units\n\s+1\s+Base\s+192,1600–512,1856\s+6,50–16,58\s+4\n/);
    expect((locations.structuredContent as { locations: { number: number; index: number; name: string }[] }).locations.map((l) => [l.number, l.index, l.name])).toEqual([[1, 0, "Base"], [2, 1, "Nest"], [3, 2, "Middle"], [64, 63, "Anywhere"]]);
  });

  it("map_edit applies every kind of edit as one step, to another file, and says what each did", async () => {
    const out = join(dir, "edited.scx");
    const r = await call("map_edit", { path: map, out, edits: [
      { op: "place_unit", unit: "Terran Marine", player: 1, x: 400, y: 1700 },
      { op: "place_unit", unit: "Zergling", player: 2, tileX: 52, tileY: 12, burrowed: true },
      { op: "move_units", indices: [17], tileX: 15, tileY: 51 },
      { op: "update_units", where: { unit: "Terran Ghost", player: 1, location: "Base" }, energy: 100, invincible: true },
      { op: "update_units", indices: [19], player: 2, hitPoints: 50 },
      { op: "remove_units", indices: [20] },
      { op: "add_location", name: "Ramp", tiles: { x0: 20, y0: 40, x1: 24, y1: 44 } },
      { op: "edit_location", location: "Middle", name: "Centre", rect: { left: 864, top: 864, right: 1184, bottom: 1184 } },
      { op: "remove_locations", locations: ["Nest"] },
      { op: "place_sprite", sprite: 318, x: 1000, y: 1000 },
      { op: "remove_sprites", where: { unit: "Terran Marine" } },
      { op: "set_fog", players: [1], mode: "clear", location: "Ramp" },
    ] });
    expect(r.isError).toBeFalsy();
    const lines = text(r).split("\n");
    expect(lines.slice(0, 12)).toEqual([
      "   0  place_unit        Terran Marine · Player 1 · 400,1700 · unit 20",
      "   1  place_unit        Zerg Zergling · Player 2 · 1680,400 · unit 21",
      "   2  move_units        1 unit moved",
      "   3  update_units      1 unit changed",
      "   4  update_units      1 unit changed",
      "   5  remove_units      1 unit removed",
      "   6  add_location      4  Ramp · 640,1280–768,1408",
      "   7  edit_location     3  Centre · 864,864–1184,1184",
      "   8  remove_locations  2  Nest",
      "   9  place_sprite      sprite 318 · Player 1 · 1000,1000 · sprite 1",
      "  10  remove_sprites    1 sprite removed",
      "  11  set_fog           16 tiles cleared · Player 1",
    ]);
    expect(lines[12]).toMatch(/^✔ ums\.scx: 12 edits · .*5 units added, 4 units removed, 1 location added, 1 location removed, 1 location changed, 2 strings added · written to .*edited\.scx · /);
    const data = r.structuredContent as Edited;
    expect(data.edits[0]).toEqual({ op: "place_unit", unit: "Terran Marine", player: 1, x: 400, y: 1700, index: 20 });
    expect(data.edits[6]).toEqual({ op: "add_location", number: 4, index: 3, name: "Ramp", left: 640, top: 1280, right: 768, bottom: 1408 });
    expect([data.modified, data.dryRun, data.written?.path]).toEqual([true, false, out]);
    expect(data.diff!.locations.map((l) => [l.change, l.number])).toEqual([["removed", 2], ["changed", 3], ["added", 4]]);
    // The map named is as it was; the other file holds the change, as the readers see it.
    expect(readFileSync(map).equals(original)).toBe(true);
    const after = (await call("map_units", { path: out, player: 2 })).structuredContent as { units: { index: number; unit: string; states?: string[]; hitPoints?: number }[] };
    expect(after.units.map((u) => [u.index, u.unit])).toEqual([[8, "Start Location"], [19, "Protoss Carrier"], [21, "Zerg Zergling"]]);
    expect([after.units[1].hitPoints, after.units[2].states]).toEqual([50, ["burrowed"]]);
    expect(text(await call("map_locations", { path: out }))).toMatch(/\n\s+3\s+Centre\s+864,864–1184,1184\s.*\n\s+4\s+Ramp\s+640,1280–768,1408\s/);
  });

  it("a dry run lists the change as map_diff does and writes nothing", async () => {
    const r = await call("map_edit", { path: map, dryRun: true, edits: [{ op: "remove_units", where: { unit: "Zergling" } }, { op: "add_location", name: "Ramp", tiles: { x0: 20, y0: 40, x1: 24, y1: 44 } }] });
    expect(text(r)).toContain("Units −1\n  − Zerg Zergling (Player 2) at 1616,464");
    expect(text(r)).toContain("Locations +1\n  + 4  Ramp 640,1280–768,1408");
    expect(text(r)).toMatch(/ℹ ums\.scx: 2 edits · .* · not written \(--dry-run\)$/);
    expect(r.structuredContent as Edited).toMatchObject({ dryRun: true, modified: true, written: null });
    expect(readFileSync(map).equals(original)).toBe(true);
  });

  it("one edit that cannot be done fails them all: the error names it, nothing is written", async () => {
    const out = join(dir, "never.scx");
    const r = await call("map_edit", { path: map, out, edits: [{ op: "place_unit", unit: "Terran Marine", player: 1, x: 400, y: 1700 }, { op: "add_location", name: "Ramp", tiles: { x0: 20, y0: 40, x1: 24, y1: 44 } }, { op: "remove_units", indices: [99] }] });
    expect(r.isError).toBe(true);
    expect(text(r)).toBe("edits[2] (remove_units): there is no unit 99: the map's units are 0 to 20\nNothing was changed: the edits are applied together or not at all.");
    expect(existsSync(out)).toBe(false);
    expect(readFileSync(map).equals(original)).toBe(true);
    const name = await call("map_edit", { path: map, edits: [{ op: "place_unit", unit: "Siege Tank", player: 1, x: 1, y: 1 }] });
    expect(text(name)).toMatch(/^edits\[0\] \(place_unit\): "Siege Tank" could be "Terran Siege Tank \(Tank Mode\)" \(5\)/);
    expect(readFileSync(map).equals(original)).toBe(true);
  });

  it("refuses arguments and fields it does not take, each with the ones it does", async () => {
    const edits = [{ op: "remove_units", indices: [20] }];
    const cases: [Record<string, unknown>, string | RegExp][] = [
      [{ path: map, edits, dry_run: true }, "map_edit: `dry_run` is not an argument of map_edit: it takes `path`, `edits`, `out`, `dryRun`, `all`, `starcraft`, `blendFrom`"],
      [{ path: map, edits: [{ op: "remove_units", indices: [20], colour: 1 }] }, "map_edit: `colour` is not a field of an edit at edits[0]"],
      [{ path: map, edits: [{ op: "remove_units", indices: [20], dx: 1 }] }, "edits[0] (remove_units): `dx` is not a field of remove_units: it takes `indices`, `where`\nNothing was changed."],
      [{ path: map, edits: [{ op: "raise_ground", x: 1, y: 1 }] }, /^map_edit: `op` is one of place_unit, .*set_fog, heal_terrain, pin_terrain, paint_terrain, place_doodad, scatter_doodads, remove_doodads, stamp_blend at edits\[0\]\.op$/],
      [{ path: map, edits: [{ op: "place_unit", unit: "Terran Marine", player: 1, x: "4", y: 3 }] }, "map_edit: `edits[0].x` takes a number, not a string"],
      [{ path: map, edits: [{ op: "place_unit", unit: "Terran Marine", x: 4, y: 3 }] }, "edits[0] (place_unit): `player`: expected number, received undefined\nNothing was changed."],
      [{ path: map, edits: [] }, /edits/],
      [{ path: map }, "map_edit: `edits` is missing (an array)"],
      [{ path: "-", edits }, /standard input or output\) is not a file here/],
    ];
    for (const [args, said] of cases) {
      const r = await call("map_edit", args);
      expect(r.isError, JSON.stringify(args)).toBe(true);
      if (typeof said === "string") expect(text(r), JSON.stringify(args)).toBe(said); else expect(text(r), JSON.stringify(args)).toMatch(said);
    }
    expect((await call("map_units", { path: map, owner: 1 })).isError).toBe(true);
    expect(text(await call("map_locations", { path: map, all: true }))).toBe("map_locations: `all` is not an argument of map_locations: it takes `path`");
    expect(readFileSync(map).equals(original)).toBe(true);
  });
});

describe("scmjs mcp: the arguments a tool takes", () => {
  it("refuses an argument it does not take, naming those it does, and writes nothing", async () => {
    const { client, call } = await connected();
    const dir = tmp(), map = join(dir, "prune.scx");
    copyFileSync(join(TEST_MAPS_DIR, "ums.scx"), map);
    const before = readFileSync(map);
    const r = await call("map_strings_prune", { path: map, dry_run: true });
    expect(r.isError).toBe(true);
    expect(text(r)).toBe("map_strings_prune: `dry_run` is not an argument of map_strings_prune: it takes `path`, `dryRun`, `out`");
    expect(readFileSync(map).equals(before)).toBe(true);
    // The schema the client is shown says so too.
    const { tools } = await client.listTools();
    for (const t of tools) expect((t.inputSchema as { additionalProperties?: boolean }).additionalProperties, t.name).toBe(false);
    const missing = await call("map_info", {});
    expect(text(missing)).toBe("map_info: `path` is missing (a string)");
    await client.close();
  });

  it("takes the command's spellings too, and dryRun wherever the command has --dry-run", async () => {
    const { client, call } = await connected();
    const dir = tmp(), map = join(dir, "ums.scx");
    copyFileSync(join(TEST_MAPS_DIR, "ums.scx"), map);
    const found = await call("map_find", { text: "force", paths: [map], in: ["strings"], case: true });
    expect(text(found)).toContain("Nothing in the map matches");
    expect(text(await call("map_find", { text: "Force", paths: [map], in: ["strings"] }))).toContain("matches");
    const before = readFileSync(map);
    expect(text(await call("map_optimize", { path: map, dryRun: true }))).toContain("nothing written");
    expect(readFileSync(map).equals(before)).toBe(true);
    expect((await call("map_optimize", { path: map, write: true, dryRun: true })).isError).toBe(true);
    expect(text(await call("map_optimize", { path: map, dryRun: false }))).toContain("Written to");
    expect(readFileSync(map).equals(before)).toBe(false);
    expect(text(await call("map_run", { plugin: "x", path: map, arg: ["a"] }))).toContain("args are for `command`");
    expect(text(await call("map_trace", { path: map, order: true }))).toContain("`order` lists the firings of a replay's game");
    // A missing file says what is wrong, without a shell's advice about quotes.
    expect(text(await call("map_info", { path: join(dir, "nope.scx") }))).not.toContain("quotes");
    await client.close();
  });

  it("keeps to the folder it was started in, unless told otherwise", async () => {
    const root = tmp(), inside = join(root, "ums.scx");
    copyFileSync(join(TEST_MAPS_DIR, "ums.scx"), inside);
    const { client, call } = await connected({ root });
    const inRoot = await call("map_info", { path: inside });
    expect(inRoot.isError).toBeFalsy();
    for (const args of [{ path: join(TEST_MAPS_DIR, "melee.scx") }, { path: "../x.scx" }, { path: "/etc/passwd" }]) {
      const r = await call("map_info", args);
      expect(r.isError, args.path).toBe(true);
      expect(text(r)).toContain("outside the folder the tools work in");
    }
    expect(text(await call("map_strings_prune", { path: inside, out: join(TEST_MAPS_DIR, "x.scx") }))).toContain("outside the folder");
    expect(text(await call("map_find", { text: "x", paths: [inside, "../a.scx"] }))).toContain("outside the folder");
    expect(outsideRoot({ plugin: "github:scm-js/x", bot: "mcrave", starcraft: "/games/StarCraft" }, root)).toBeNull();
    await client.close();
  });

  it("answers a line that is not JSON-RPC as JSON-RPC says", () => {
    let parsed: unknown;
    try { JSON.parse("{not json"); } catch (e) { parsed = e; }
    expect(unreadableLine(parsed)?.error.code).toBe(-32700);
    expect(unreadableLine({ issues: [] })?.error.code).toBe(-32600);
    expect(unreadableLine(new Error("other"))).toBeNull();
    expect(argumentError("Input validation error: Invalid arguments for tool map_new: Invalid input: expected number, received string at players")).toBe("map_new: `players` takes a number, not a string");
  });
});
