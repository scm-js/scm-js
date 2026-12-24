/** Exercise the whole MCP workflow with a tiny tileset and a real map archive, even on CI without a game. */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { Creator } from "mopaq";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMcpServer } from "../cli/src/mcp";
import { openMapBytes, writeMapBytes } from "../src/editor/mapFile";
import { pinsOf } from "../src/editor/pins";
import { createScenario } from "../src/formats/chk/create";
import { DDDATA_SIZE } from "../src/formats/tileset/doodads";
import { patchTilesetFiles, seamTilesetFiles } from "./support/seamTileset";

const tiles = { x0: 15, y0: 8, x1: 16, y1: 12 };
const heal = { op: "heal_terrain", tiles };
const pin = { op: "pin_terrain", tiles: { ...tiles, y1: 9 } };
let client: Client, path: string, starcraft: string, original: Buffer;
const call = async (name: string, args: Record<string, unknown>) => await client.callTool({ name, arguments: { path, ...args } }) as CallToolResult;
const text = (r: CallToolResult) => r.content.map((c) => c.type === "text" ? c.text : "").join("");
const images = (r: CallToolResult) => r.content.flatMap((c) => c.type === "image" ? [c.data] : []);
async function plan(edits: unknown[] = [pin, heal]) {
  const r = await call("map_terrain_plan", { starcraft, edits });
  expect(r.isError, text(r)).toBeFalsy();
  return r.structuredContent!.planId as string;
}

beforeEach(async () => {
  starcraft = mkdtempSync(join(tmpdir(), "scmjs-test-terrain-"));
  const archive = new Creator({});
  // One synthetic two-tile decoration (id 0) that requires group 2 on both cells.
  const jungle = seamTilesetFiles();
  const cv5 = new Uint8Array(5 * 52), dd = new Uint8Array(DDDATA_SIZE);
  cv5.set(jungle.cv5);
  const group = cv5.subarray(4 * 52);
  group[0] = 1;
  group[14] = 2; group[16] = 1;
  group[20] = 3; group[22] = 3;
  dd[0] = 2; dd[2] = 2;
  archive.addFile("tileset\\jungle\\dddata.bin", dd);
  for (const [ext, data] of Object.entries({ ...jungle, cv5 })) archive.addFile(`tileset\\jungle.${ext}`, data);
  for (const [ext, data] of Object.entries(patchTilesetFiles())) archive.addFile(`tileset\\badlands.${ext}`, data);
  writeFileSync(join(starcraft, "StarDat.mpq"), archive.write());
  writeFileSync(join(starcraft, "BrooDat.mpq"), new Creator({}).write());
  // Vertical seam between red and green. Only the red side has a matching end tile.
  const ground = Uint16Array.from({ length: 1024 }, (_, i) => i % 32 < 16 ? 0x20 : 0x21);
  const scenario = createScenario({ width: 32, height: 32, era: 4, name: "Test", tiles: ground });
  path = join(starcraft, "test.scx");
  original = Buffer.from(await writeMapBytes(scenario, { format: "scx" }));
  writeFileSync(path, original);
  const { server } = createMcpServer({ sets: [], root: starcraft });
  client = new Client({ name: "test", version: "1" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
});
afterEach(async () => { vi.restoreAllMocks(); await client.close(); });

it("respects a pin under the second tile of a decoration and reports a crowded area's shortfall", async () => {
  const scatter = { op: "scatter_doodads", doodad: 0, tiles: { x0: 14, y0: 8, x1: 20, y1: 9 },
    count: 4, decoration: { spacing: 0, clusters: 1 }, seed: 2 };
  const result = await call("map_terrain_plan", { starcraft, edits: [pin, scatter] });
  expect(result.isError, text(result)).toBeFalsy();
  expect(result.structuredContent).toMatchObject({
    edits: [{ tiles: 1 }, { decoration: { target: 4, eligibleSites: 3, clusters: 1, protectedWalks: 0 } }],
    validation: { failures: [] },
  });
  const r = (result.structuredContent!.edits as { placed: { tileX: number }[]; decoration: { shortfall: number } }[])[1];
  expect(r.placed.length).toBeGreaterThan(0);
  expect(r.placed.every((d) => d.tileX >= 16 && d.tileX <= 18)).toBe(true);
  expect(r.decoration.shortfall).toBe(4 - r.placed.length);
  const dry = await call("map_edit", { starcraft, edits: [pin, scatter], dryRun: true });
  expect(dry.structuredContent!.edits).toEqual(result.structuredContent!.edits);
  expect(readFileSync(path)).toEqual(original);
});

it("counts joins crossing a crop once, renders the area at native scale and bounds the details", async () => {
  const result = await call("map_terrain_inspect", { starcraft, tiles, limit: 2 });
  expect(result.isError, text(result)).toBeFalsy();
  expect(result.structuredContent).toMatchObject({ rect: tiles, seams: 4, scale: 32, overlay: "seams", tiles: 4, pinned: 0 });
  expect(result.structuredContent!.worst).toHaveLength(2);
  expect(result.structuredContent!.worst).toMatchObject([
    { from: { x: 15, y: 8, id: 0x20 }, side: "right", to: { x: 16, id: 0x21 } },
    { from: { y: 9 }, side: "right" },
  ]);
  const png = Buffer.from(images(result)[0], "base64");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([32, 128]);
  const wide = await call("map_terrain_inspect", { starcraft, tiles: { ...tiles, x1: 17 }, overlay: "walkability" });
  expect(wide.structuredContent).toMatchObject({ seams: 4, walkableMinitiles: 0 });
  expect(readFileSync(path)).toEqual(original);
});

it("compares alternatives without writing, then applies the chosen tiles and pins exactly once", async () => {
  const planId = await plan();
  const alternative = await plan([heal]);
  const preview = await call("map_terrain_preview", { planId, tiles, overlay: "seams" });
  expect(preview.isError, text(preview)).toBeFalsy();
  expect(preview.structuredContent).toMatchObject({
    before: { seams: 4, pinned: 0 }, after: { seams: 1, pinned: 1 },
    delta: { tiles: 3, pins: 1, gameplayTiles: 0, walkabilityMinitiles: 0, bounds: tiles, seams: { before: 32, after: 29 } },
  });
  expect(images(preview)).toHaveLength(2);
  expect(images(preview)[0]).not.toBe(images(preview)[1]);
  expect((await call("map_terrain_preview", { planId: alternative, tiles })).structuredContent).toMatchObject({ after: { seams: 0 } });
  expect(readFileSync(path)).toEqual(original);
  const applied = await call("map_terrain_apply", { planId });
  expect(applied.isError, text(applied)).toBeFalsy();
  const saved = await openMapBytes(readFileSync(path), "test.scx");
  expect(pinsOf(saved.extras, saved.scenario)![8 * 32 + 15]).toBe(1);
  for (let y = 0; y < 32; y++) expect(saved.scenario.tiles[y * 32 + 15]).toBe(y > 8 && y < 12 ? 0x23 : 0x20);
  const after = await call("map_terrain_inspect", { starcraft, tiles });
  expect(images(after)[0]).toBe(images(preview)[1]);
  expect(text(await call("map_terrain_apply", { planId }))).toMatch(/already applied/);
  const now = readFileSync(path);
  for (const name of ["map_terrain_preview", "map_terrain_apply"]) {
    expect(text(await call(name, { planId: alternative }))).toMatch(/changed/);
  }
  expect(readFileSync(path)).toEqual(now);
});

it("compares single and multi-tile healing, keeps a pinned corner and applies the exact preview", async () => {
  const square = { ...tiles, x1: 17, y1: 10 };
  const area = { op: "heal_terrain", tiles: square };
  const ground = Uint16Array.from({ length: 1024 }, (_, i) => (i < 9 * 32 ? 0x20 : 0x30) + Number(i % 32 >= 16));
  const scenario = createScenario({ width: 32, height: 32, era: 0, name: "Corners", tiles: ground });
  const source = Buffer.from(await writeMapBytes(scenario, { format: "scx" }));
  writeFileSync(path, source);
  const single = await call("map_terrain_plan", { starcraft, edits: [{ ...area, strategy: "single" }] });
  expect(single.structuredContent).toMatchObject({ modified: false, edits: [{ strategy: "single", tiles: 0, before: 2, after: 2 }] });
  const protectedEdit = await call("map_terrain_plan", { starcraft, edits: [pin, area] });
  expect(protectedEdit.structuredContent).toMatchObject({ delta: { pins: 1, tiles: 0 }, edits: [{}, { pinned: 1, patches: 0 }] });
  const multi = await call("map_terrain_plan", { starcraft, edits: [area] });
  expect(multi.structuredContent).toMatchObject({
    edits: [{ strategy: "multi", before: 2, after: 0, patches: 1, extraSeamsRemoved: 2, tiles: 4 }],
    delta: { tiles: 4, bounds: square, gameplayTiles: 0, walkabilityMinitiles: 0 },
  });
  const direct = await call("map_edit", { starcraft, edits: [{ ...area, strategy: "multi" }], dryRun: true });
  expect(direct.structuredContent!.edits).toEqual(multi.structuredContent!.edits);
  expect((await call("map_terrain_plan", { starcraft, edits: [{ ...area, strategy: "other" }] })).isError).toBe(true);
  expect((await call("map_edit", { starcraft, edits: [{ ...pin, strategy: "multi" }] })).isError).toBe(true);
  const planId = multi.structuredContent!.planId;
  const preview = await call("map_terrain_preview", { planId, tiles: square, overlay: "seams" });
  expect(readFileSync(path)).toEqual(source);
  expect((await call("map_terrain_apply", { planId })).isError).toBeFalsy();
  const after = await call("map_terrain_inspect", { starcraft, tiles: square });
  expect(after.structuredContent).toMatchObject({ seams: 0 });
  expect(images(after)[0]).toBe(images(preview)[1]);
});

it("keeps a failed requirement attached to its plan, including for a separate output", async () => {
  const routes = [{ from: { x: 5, y: 4 }, to: { x: 19, y: 10 } }];
  const proposal = await call("map_terrain_plan", { starcraft, edits: [heal], routes });
  expect(proposal.isError, text(proposal)).toBeFalsy();
  expect(proposal.structuredContent).toMatchObject({ validation: { failures: ["Route 1 is blocked: its start tile 5,4 has no walkable ground."] } });
  const planId = proposal.structuredContent!.planId;
  const preview = await call("map_terrain_preview", { planId });
  expect(preview.structuredContent!.validation).toEqual(proposal.structuredContent!.validation);
  expect(images(preview)).toHaveLength(2);
  const out = join(starcraft, "copy.scx");
  expect(text(await call("map_terrain_apply", { planId, out }))).toContain("Route 1 is blocked");
  expect(text(await call("map_terrain_apply", { planId }))).toContain("Route 1 is blocked");
  expect(readFileSync(path)).toEqual(original);
  expect(() => readFileSync(out)).toThrow(/ENOENT/);
});

it("refines a cached plan without replaying its edits, preserving pins, exact previews and source checks", async () => {
  const basePlanId = await plan([pin]);
  const args = { basePlanId, edits: [heal] };
  const child = await call("map_terrain_plan", args);
  expect(child.isError, text(child)).toBeFalsy();
  expect(child.structuredContent).toMatchObject({
    delta: { tiles: 3, pins: 1 }, refinement: { basePlanId, delta: { tiles: 3, pins: 0 } },
    edits: [{ op: "heal_terrain", pinned: 1 }],
  });
  const planId = child.structuredContent!.planId;
  const view = { tiles, overlay: "protection" };
  const a = await call("map_terrain_preview", { ...view, planId: basePlanId });
  const b = await call("map_terrain_preview", { ...view, planId, compareToBase: true });
  const c = await call("map_terrain_preview", { ...view, planId });
  expect(images(b)).toEqual([images(a)[1], images(c)[1]]);
  expect(b.structuredContent).toMatchObject({ delta: { tiles: 3, pins: 0 } });
  expect((await call("map_terrain_preview", { planId: basePlanId, compareToBase: true })).isError).toBe(true);
  const noop = await call("map_terrain_plan", { basePlanId: planId, edits: [pin] });
  expect(noop.structuredContent).toMatchObject({ modified: true, refinement: { delta: { tiles: 0, pins: 0 } } });
  expect(readFileSync(path)).toEqual(original);
  expect((await call("map_terrain_apply", { planId: noop.structuredContent!.planId })).isError).toBeFalsy();
  expect(images(await call("map_terrain_inspect", { starcraft, ...view }))[0]).toBe(images(c)[1]);
  expect(text(await call("map_terrain_plan", args))).toMatch(/changed/);
});

it("keeps a refined plan's parent cached and renewed while its children need it", async () => {
  const start = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(start);
  try {
    const basePlanId = await plan([pin]);
    const others = [];
    for (let i = 0; i < 7; i++) others.push(await plan([{ ...pin, tiles: { x0: i, y0: 0, x1: i + 1, y1: 1 } }]));
    // The cache is full and the parent is the oldest entry. Refining it, 14 minutes on, keeps and renews it.
    clock.mockReturnValue(start + 14 * 60_000);
    const child = await call("map_terrain_plan", { basePlanId, edits: [heal] });
    expect(child.isError, text(child)).toBeFalsy();
    expect((await call("map_terrain_preview", { planId: others[0] })).isError).toBe(true);
    clock.mockReturnValue(start + 28 * 60_000);
    const step = await call("map_terrain_preview", { planId: child.structuredContent!.planId, compareToBase: true });
    expect(step.isError, text(step)).toBeFalsy();
    expect(step.structuredContent).toMatchObject({ delta: { pins: 0 } });
  } finally { clock.mockRestore(); }
});

it("keeps failed checks and connectivity when branching from a preview-only result", async () => {
  const route = { from: { x: 5, y: 4 }, to: { x: 19, y: 10 }, minWidth: 2 };
  const p = await call("map_terrain_plan", { starcraft, edits: [pin], requireConnected: true, routes: [route] });
  const basePlanId = p.structuredContent!.planId;
  const child = await call("map_terrain_plan", { basePlanId, edits: [heal], routes: [{ ...route, minWidth: 1 }], requireConnected: false });
  expect(child.structuredContent).toMatchObject({ validation: { requireConnected: true, routes: [route],
    failures: expect.arrayContaining(["Route 1 is blocked: its start tile 5,4 has no walkable ground."]) } });
  expect((await call("map_terrain_apply", { planId: child.structuredContent!.planId })).isError).toBe(true);
  expect(readFileSync(path)).toEqual(original);
});

it("confines and deduplicates blend examples, leaving the original and examples untouched", async () => {
  const sample = join(starcraft, "example.scx");
  writeFileSync(sample, original);
  const args = { starcraft, edits: [pin, { ...heal, strategy: "context" }] };
  const proposal = await call("map_terrain_plan", { ...args, blendFrom: [sample, path, sample] });
  expect(proposal.isError, text(proposal)).toBeFalsy();
  expect(proposal.structuredContent).toMatchObject({
    // The lattice describes none of this ground, so nothing can be told apart as hand-laid: it is all healed.
    edits: [{}, { strategy: "context", pinned: 1, context: { references: 1, joins: expect.any(Number), handLaidSkipped: null, decided: { byContext: expect.any(Number), byReferences: expect.any(Number) } } }],
    delta: { tiles: 3, pins: 1, gameplayTiles: 0 },
  });
  for (const name of ["-", join(starcraft, "..", "outside.scx"), "https://scmjs.dev/m/abc"]) {
    expect((await call("map_terrain_plan", { ...args, blendFrom: [name] })).isError).toBe(true);
  }
  expect(readFileSync(path)).toEqual(original);
  expect(readFileSync(sample)).toEqual(original);
  const wrong = createScenario({ name: "Badlands", era: 0, width: 32, height: 32 });
  writeFileSync(sample, await writeMapBytes(wrong, { format: "scx" }));
  expect(text(await call("map_terrain_plan", { ...args, blendFrom: [sample] }))).toMatch(/same tileset/);
});

it("collapses equivalent alternatives without expanding an explicit heal or changing the file", async () => {
  const proposal = await call("map_terrain_plan", { starcraft, edits: [pin, heal], explore: { attempts: 6, overlay: "seams" } });
  expect(proposal.isError, text(proposal)).toBeFalsy();
  const planId = proposal.structuredContent!.planId;
  expect(proposal.structuredContent).toMatchObject({
    attempts: 6, duplicates: 5, refused: [], comparison: { overlay: "seams" },
    alternatives: [{ rank: 1, attempt: 1, planId, applicable: true, repairs: [], delta: { pins: 1, tiles: 3 } }],
  });
  const preview = await call("map_terrain_preview", { planId, overlay: "seams" });
  expect(images(proposal)).toEqual([images(preview)[1]]);
  expect(readFileSync(path)).toEqual(original);
});

it("keeps a failed search preview-only, validates search bounds and reports impossible requests", async () => {
  const args = { starcraft, edits: [heal], requireConnected: true };
  const result = await call("map_terrain_plan", { ...args, explore: {} });
  expect(result.structuredContent).toMatchObject({
    alternatives: [{ applicable: false, score: { failures: 1 } }], attempts: 4, duplicates: 3,
  });
  const planId = result.structuredContent!.planId;
  expect((await call("map_terrain_preview", { planId })).isError).toBeFalsy();
  expect((await call("map_terrain_apply", { planId })).isError).toBe(true);
  for (const explore of [{ attempts: 1 }, { attempts: 7 }, { bend: -2 }, { crossingTerrain: "Dirt" }, { heall: false }]) {
    expect((await call("map_terrain_plan", { ...args, explore })).isError).toBe(true);
  }
  const bad = await call("map_terrain_plan", { ...args, edits: [{ op: "remove_doodads", indices: [99] }], explore: {} });
  expect(bad.isError).toBe(true);
  expect(text(bad)).toContain("edits[0]");
  expect(readFileSync(path)).toEqual(original);
});

it("shows protection for a pin-only proposal and leaves the file untouched for a no-op", async () => {
  const planId = await plan([pin]);
  const preview = await call("map_terrain_preview", { planId });
  expect(preview.structuredContent).toMatchObject({
    before: { overlay: "protection", pinned: 0, rect: { x0: 13, y0: 6, x1: 18, y1: 11 } },
    after: { overlay: "protection", pinned: 1 },
  });
  expect(images(preview)[0]).not.toBe(images(preview)[1]);
  expect((await call("map_terrain_apply", { planId })).isError).toBeFalsy();
  const held = readFileSync(path);
  const again = await plan([pin]);
  expect((await call("map_terrain_apply", { planId: again })).structuredContent).toMatchObject({ written: null });
  expect(readFileSync(path)).toEqual(held);
});

it("handles pins without a game, explains a blocked heal, and rolls back a bad edit list", async () => {
  const pinned = await call("map_edit", { edits: [pin] });
  expect(pinned.structuredContent).toMatchObject({ modified: true, game: null, edits: [{ tiles: 1, total: 1 }] });
  const held = readFileSync(path);
  const blocked = await call("map_edit", { starcraft, edits: [{ ...heal, tiles: pin.tiles }] });
  expect(blocked.structuredContent).toMatchObject({ modified: false, edits: [{ why: "pinned", before: 1, after: 1, pinned: 1 }] });
  const edits = [{ ...pin, on: false }, heal];
  expect((await call("map_edit", { starcraft, edits, dryRun: true })).structuredContent).toMatchObject({ written: null, edits: [{ total: 0 }, { tiles: 4, after: 0 }] });
  expect((await call("map_edit", { starcraft, edits: [...edits, { op: "remove_doodads", indices: [99] }] })).isError).toBe(true);
  expect(readFileSync(path)).toEqual(held);
  expect((await call("map_edit", { edits: [pin], out: join(starcraft, "lost.chk") })).isError).toBe(true);
});

it("checks source path, server root, output, expiry, operation fields and single-use semantics", async () => {
  const planId = await plan();
  const out = join(starcraft, "result.scx");
  expect((await call("map_terrain_plan", { edits: [{ op: "remove_units", indices: [0] }] })).isError).toBe(true);
  expect((await call("map_terrain_plan", { edits: [{ ...heal, seed: 3 }] })).isError).toBe(true);
  expect(text(await call("map_terrain_apply", { path: out, planId }))).toMatch(/another map/);
  expect(text(await call("map_terrain_apply", { out: join(starcraft, "..", "escape.scx"), planId }))).toMatch(/outside/);
  const results = await Promise.all([1, 2].map(() => call("map_terrain_apply", { out, planId })));
  expect(results.filter((r) => !r.isError)).toHaveLength(1);
  const copy = readFileSync(out);
  expect(copy).not.toEqual(original);
  expect(readFileSync(path)).toEqual(original);
  expect(text(await call("map_terrain_apply", { out, planId: await plan([heal]) }))).toMatch(/already exists/);
  expect(readFileSync(out)).toEqual(copy);
  const expired = await plan();
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 16 * 60_000);
  expect(text(await call("map_terrain_apply", { planId: expired }))).toMatch(/expired/);
});

/** A palette map: empty ground with one piece of doodad tiles laid as terrain, three by two, at 4,4. */
async function palette(name = "palette.scx", tile = 0x40) {
  const ground = new Uint16Array(256);
  for (const at of [4 * 16 + 4, 4 * 16 + 5, 4 * 16 + 6, 5 * 16 + 4, 5 * 16 + 5, 5 * 16 + 6]) ground[at] = tile;
  const file = join(starcraft, name);
  writeFileSync(file, Buffer.from(await writeMapBytes(createScenario({ width: 16, height: 16, era: 4, name: "Palette", tiles: ground }), { format: "scx" })));
  return file;
}

it("lists the blends of a map or a folder with a numbered picture", async () => {
  const from = await palette();
  const one = await call("map_terrain_blends", { starcraft, paths: [from] });
  expect(one.isError, text(one)).toBeFalsy();
  expect(one.structuredContent).toMatchObject({
    total: 1, maps: [{ name: from, blends: 1, fields: [] }],
    rows: [{ n: 1, map: from, x: 4, y: 4, cols: 3, rows: 2, cells: 6, made: "doodads", blocked: 6, ground: null, copies: 0 }],
  });
  expect(text(one)).toContain((one.structuredContent!.rows as { id: string }[])[0].id);
  const png = Buffer.from(images(one)[0], "base64");
  expect(png.readUInt32BE(16)).toBe(1024);
  // A folder is its maps: the map under test is one of them, and all of it is hand-laid in this tileset.
  const folder = await call("map_terrain_blends", { starcraft, paths: [starcraft] });
  expect(folder.structuredContent).toMatchObject({ total: 1, maps: [{ blends: 1 }, { blends: 0, fields: [{ cells: 1024 }] }] });
  expect(text(folder)).toContain("too large for one blend");
  expect((await call("map_terrain_blends", { starcraft, paths: [from], minCells: 7 })).structuredContent).toMatchObject({ total: 0, rows: [] });
});

it("lays a blend from another map as it was made, pins it on request and applies exactly that", async () => {
  const from = await palette();
  const listed = await call("map_terrain_blends", { starcraft, paths: [from] });
  const blend = (listed.structuredContent!.rows as { id: string }[])[0].id;
  const stamp = { op: "stamp_blend", blend, tileX: 2, tileY: 3, pin: true };
  const planned = await call("map_terrain_plan", { starcraft, edits: [stamp], blendFrom: [from] });
  expect(planned.isError, text(planned)).toBeFalsy();
  // Near-red doodad tiles on red ground: none of the ten joins shows, so nothing beside it is healed.
  expect(planned.structuredContent!.edits).toMatchObject([{ op: "stamp_blend", blend, from, cols: 3, rows: 2, cells: 6, tiles: 6, blocked: 6, joins: 10, rimSeams: { before: 0, after: 0 }, healed: 0, pinned: 6 }]);
  expect(readFileSync(path)).toEqual(original);
  expect((await call("map_terrain_apply", { planId: planned.structuredContent!.planId })).isError).toBeFalsy();
  const saved = await openMapBytes(readFileSync(path), "test.scx");
  const laid = [3 * 32 + 2, 3 * 32 + 3, 3 * 32 + 4, 4 * 32 + 2, 4 * 32 + 3, 4 * 32 + 4];
  expect(laid.map((at) => saved.scenario.tiles[at])).toEqual([0x40, 0x40, 0x40, 0x40, 0x40, 0x40]);
  expect(laid.every((at) => pinsOf(saved.extras, saved.scenario)![at] === 1)).toBe(true);
  expect(saved.scenario.tiles[3 * 32 + 5]).toBe(0x20);
});

it("takes part of a map by its file name, and names what cannot be laid", async () => {
  const from = await palette();
  const window = { op: "stamp_blend", from: "palette.scx", tiles: { x0: 4, y0: 4, x1: 6, y1: 6 }, tileX: 20, tileY: 20 };
  const dry = async (edits: unknown[], blendFrom: string[] | undefined = [from]) => await call("map_edit", { starcraft, edits, dryRun: true, blendFrom });
  const taken = await dry([window]);
  expect(taken.isError, text(taken)).toBeFalsy();
  // On green ground every join of the near-red piece shows, and no look-alike mends it.
  expect(taken.structuredContent!.edits).toMatchObject([{ op: "stamp_blend", cols: 2, rows: 2, cells: 4, joins: 8, rimSeams: { before: 8 } }]);
  const blend = (taken.structuredContent!.edits as { blend: string }[])[0].blend;
  expect(text(await dry([{ op: "stamp_blend", blend, tileX: 2, tileY: 2 }], undefined))).toContain("blendFrom");
  expect(text(await dry([{ op: "stamp_blend", blend: "00000000", tileX: 2, tileY: 2 }]))).toContain("no blend 00000000");
  expect(text(await dry([{ ...window, tileX: 31 }]))).toContain("fall off the map");
  expect(text(await dry([{ ...window, from: "other.scx" }]))).toContain("palette.scx");
  expect(text(await dry([{ ...window, tiles: { x0: 10, y0: 10, x1: 12, y1: 12 } }]))).toContain("is hand-laid");
  expect(text(await dry([{ ...window, blend }]))).toContain("one of the two");
  // A placed doodad keeps its tiles: the blend is refused over it, with what clears the way.
  const over = await dry([{ op: "place_doodad", doodad: 0, tileX: 20, tileY: 20, force: true }, window]);
  expect(over.isError).toBe(true);
  expect(text(over)).toContain("remove_doodads");
  expect(readFileSync(path)).toEqual(original);
});

it("says when a blend cuts into another, with the nearest clear place, and that place is clear", async () => {
  const blendFrom = [await palette(), await palette("other.scx", 0x41)];
  const tiles = { x0: 4, y0: 4, x1: 7, y1: 6 };
  const lay = async (tileX: number, tileY: number) => {
    const edits = [{ op: "stamp_blend", from: "palette.scx", tiles, tileX: 2, tileY: 3 }, { op: "stamp_blend", from: "other.scx", tiles, tileX, tileY }];
    const r = await call("map_edit", { starcraft, edits, dryRun: true, blendFrom });
    expect(r.isError, text(r)).toBeFalsy();
    return { said: text(r), edit: (r.structuredContent!.edits as { collision: { covers: number; clear: { tileX: number; tileY: number } } | null }[])[1] };
  };
  const over = await lay(3, 3);
  expect(over.edit.collision).toMatchObject({ covers: 4 });
  expect(over.said).toContain("it covers 4 tiles that are not plain ground");
  const { tileX, tileY } = over.edit.collision!.clear;
  expect(over.said).toContain(`nearest clear place ${tileX},${tileY}`);
  expect((await lay(tileX, tileY)).edit.collision).toBeNull();
});
