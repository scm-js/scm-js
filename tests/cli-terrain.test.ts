/**
 * Terrain and doodads from the command line (cli/src/terrain.ts, the terrain and doodad edits of mapedit.ts) and the
 * plugin host given a copy of the game (src/plugins/headless.ts#loadGameCopy, cli/src/run.ts#giveHostGame).
 *
 * The first suites need no game: the list's shape, what a list needs, the failure without a copy, a host given a
 * copy that holds nothing. The last one lays real terrain and needs a copy of StarCraft on this computer (the one in
 * SCMJS_STARCRAFT, else the first in the usual places); CI has none, and it is skipped there.
 */
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { openMapBytes, writeMapBytes } from "../src/editor/mapFile";
import { markDirty } from "../src/formats/chk/scenario";
import { buildAtlas } from "../src/formats/tileset/atlas";
import { headlessApi, loadGameCopy } from "../src/plugins/headless";
import { writeNewMap } from "../cli/src/create";
import { findGameCopy } from "../cli/src/engine";
import { loadMapInput, readInput } from "../cli/src/files";
import { editMap, needsGame, parseEdits, printEdits } from "../cli/src/mapedit";
import { createMcpServer } from "../cli/src/mcp";
import { runOnMap } from "../cli/src/run";
import { freeformStroke, listDoodads, listTerrain, naturalRoughness, printDoodads, printTerrain, seeded } from "../cli/src/terrain";
import { compareScores, crossings, explainRank, variant } from "../cli/src/terrainsearch";
import { CliError, visible } from "../cli/src/ui";
import { testMap } from "./support/maps";

const tmp = () => mkdtempSync(join(tmpdir(), "scmjs-terrain-"));
const failure = async (p: Promise<unknown>): Promise<CliError> => p.then(() => { throw new Error("did not fail"); }, (e: unknown) => e as CliError);
const open = async (path: string) => { const input = await readInput(path); return { input, doc: await loadMapInput(input) }; };

describe("terrain and doodad edits: the list", () => {
  it("keeps supplied path points and widths, varies extra bends reproducibly and leaves pins alone", () => {
    const points = [{ x: 0, y: 4, width: 2 }, { x: 32, y: 4 }, { x: 64, y: 4, width: 10 }];
    const list = parseEdits([{ op: "paint_terrain", shape: "path", points, terrain: "Water" }, { op: "pin_terrain" }]);
    const map = { width: 64, height: 64 };
    const options = { bend: 12, seed: 5 };
    const result = variant(list, options, 1, map);
    expect(result).toEqual(variant(list, options, 1, map));
    expect(result).not.toEqual(variant(list, options, 2, map));
    expect(result[1]).toBe(list[1]);
    expect(variant(list, options, 0, map)[0]).toMatchObject({ points, seed: 5 });
    const brush = result[0];
    expect(brush.op).toBe("paint_terrain");
    if (brush.op !== "paint_terrain") return;
    expect(brush.points!.filter((_, i) => i % 2 === 0)).toEqual(points);
    expect(brush.points!.map((p) => p.width)).toEqual([2, 4, undefined, 8, 10]);
    expect(brush.points!.every((p) => p.y >= 0 && p.y <= 16)).toBe(true);
  });

  it("prefers required routes and connected starts over a better looking but broken layout", () => {
    const score = { failures: 0, blankTiles: 0, blockedRoutes: 0, blockedStarts: 0, disconnectedPairs: 0, lostExpansions: 0, cutOffGround: 0, newWarnings: 0, rankSpread: 0, missingDecorations: 0, seams: 50, changedTiles: 100, routeLength: 80 };
    expect(compareScores(score, { ...score, failures: 1, seams: 0 })).toBeLessThan(0);
    expect(compareScores({ ...score, failures: 1 }, { ...score, failures: 1, blockedRoutes: 1, routeLength: 0 })).toBeLessThan(0);
    // A longer or shorter walk is reported, never ranked: it is as often the design as a flaw.
    expect(compareScores(score, { ...score, routeLength: 20 })).toBe(0);
    expect(compareScores(score, { ...score, cutOffGround: 1, newWarnings: -1, seams: 0 })).toBeLessThan(0);
    expect(explainRank(score, { ...score, cutOffGround: 2 })).toMatch(/cut-off ground pockets \(0 vs 2\)/);
    expect(compareScores(score, { ...score, disconnectedPairs: 1, seams: 0 })).toBeLessThan(0);
    expect(compareScores(score, { ...score, rankSpread: 0.2, seams: 0 })).toBeLessThan(0);
    expect(compareScores(score, { ...score, missingDecorations: 1, seams: 0 })).toBeLessThan(0);
    expect(compareScores(score, { ...score, seams: 49 })).toBeGreaterThan(0);
    expect(compareScores(score, { ...score })).toBe(0);
    expect(explainRank(score, { ...score, failures: 1, seams: 0 })).toMatch(/failed checks.*seams/);
  });

  it("widens a crossing in place even when asked to check the same path in reverse", () => {
    const from = { x: 18, y: 16 }, to = { x: 18, y: 48 };
    const routes = [{ from, to }, { from: to, to: from, minWidth: 5 }];
    const strokes = new Map();
    const drawings = routes.map((route) => ({ route, path: [], failed: true, gaps: [[from, to] as [typeof from, typeof to]] }));
    const first = crossings(drawings, "Dirt", 0, strokes);
    drawings[0].failed = false;
    const second = crossings(drawings, "Dirt", 1, strokes);
    expect(first).toMatchObject([{ width: 9 }]);
    expect(second).toMatchObject([{ width: 13 }]);
    drawings[1].failed = false;
    expect(crossings(drawings, "Dirt", 1, strokes)).toEqual([]);
  });

  it("fills concave polygons in either direction, including the boundary", () => {
    const points = [{ x: 4, y: 4 }, { x: 20, y: 4 }, { x: 12, y: 12 }, { x: 20, y: 20 }, { x: 4, y: 20 }];
    for (const polygon of [points, points.slice().reverse(), [...points, points[0]]]) {
      const inside = freeformStroke({ shape: "polygon", points: polygon }, 32, 32);
      expect([inside(8, 12), inside(16, 12), inside(4, 8), inside(12, 12)]).toEqual([true, false, true, true]);
    }
    expect(() => freeformStroke({ shape: "polygon", points: points.slice(0, 2) }, 32, 32)).toThrow(/three points/);
    expect(() => freeformStroke({ shape: "polygon", points, width: 3 }, 32, 32)).toThrow(/Only a path/);
    expect(() => freeformStroke({ shape: "path", points }, 16, 16)).toThrow(/outside/);
    expect(() => freeformStroke({ shape: "path", points: [points[0], points[0]] }, 32, 32)).toThrow(/differ/);
  });

  it("roughens by size: more on a large shape, little on a narrow path, none on a rect", () => {
    const cells = (n: number) => ({ x0: 0, y0: 0, x1: n, y1: n });
    expect(naturalRoughness({}, cells(40))).toBe(0);
    expect(naturalRoughness({ shape: "ellipse" }, cells(8))).toBe(2);
    expect(naturalRoughness({ shape: "ellipse" }, cells(200))).toBe(8);
    const square = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }, { x: 0, y: 20 }];
    expect(naturalRoughness({ shape: "polygon", points: square }, cells(64))).toBe(4);
    const line = [{ x: 0, y: 0 }, { x: 20, y: 0, width: 3 }];
    expect(naturalRoughness({ shape: "path", points: line, width: 12 }, cells(64))).toBe(0.5);
  });

  it("tapers a path, curves through its waypoints and varies the edges reproducibly", () => {
    const points = [{ x: 0, y: 10, width: 2 }, { x: 32, y: 10, width: 10 }, { x: 32, y: 30 }];
    const stroke = { shape: "path" as const, points, width: 4 };
    const path = freeformStroke(stroke, 32, 32);
    expect([path(2, 12), path(16, 13), path(16, 14), path(30, 14), path(29, 30)]).toEqual([false, true, false, true, false]);
    const mask = (seed: number, curve: boolean) => {
      const inside = freeformStroke({ ...stroke, seed, curve, roughness: 1 }, 32, 32);
      expect(points.every((p) => inside(p.x, p.y))).toBe(true);
      return Array.from({ length: 1024 }, (_, i) => inside(i % 32, Math.floor(i / 32)));
    };
    expect(mask(7, true)).toEqual(mask(7, true));
    expect(mask(7, true)).not.toEqual(mask(8, true));
    expect(mask(7, true)).not.toEqual(mask(7, false));
  });

  it("accepts bounded scenery options only on scatter edits", () => {
    const decoration = { ground: 0, near: "Water", distance: 3, clusters: 4, spacing: 0, routeBuffer: 2 };
    const scatter = { op: "scatter_doodads", doodad: "vegetation", decoration };
    expect(parseEdits([scatter])).toEqual([scatter]);
    for (const bad of [{ distance: 0 }, { clusters: 65 }, { spacing: -1 }, { routeBuffer: 0 }, { force: true }]) {
      expect(() => parseEdits([{ ...scatter, decoration: bad }])).toThrow();
    }
    expect(() => parseEdits([{ op: "paint_terrain", terrain: "Dirt", decoration }])).toThrow(/decoration/);
  });

  it("takes the four kinds with their fields, and holds each to its own", () => {
    const list = [
      { op: "paint_terrain", terrain: "High Dirt", tiles: { x0: 8, y0: 8, x1: 24, y1: 24 }, shape: "ellipse", symmetry: "rot180" },
      { op: "paint_terrain", terrain: 5, cover: 0.2, grain: 10, seed: 7 },
      { op: "place_doodad", doodad: "ramp", tileX: 12, tileY: 20, within: 6 },
      { op: "scatter_doodads", doodad: "Jungle", location: "Base", density: 0.1, seed: 3 },
      { op: "remove_doodads", where: { doodad: "Jungle", tiles: { x0: 0, y0: 0, x1: 8, y1: 8 } } },
      { op: "place_unit", unit: "Terran Command Center", player: 1, tileX: 10, tileY: 10, snap: true, check: true },
    ];
    expect(parseEdits(list)).toEqual(list);
    const cases: [unknown, RegExp][] = [
      [{ op: "paint_terrain", terrain: "Dirt", count: 3 }, /^edits\[0\] \(paint_terrain\): `count` is not a field of paint_terrain: it takes `terrain`, `rect`, `tiles`, `location`, `shape`, `cover`, `grain`, `seed`, `symmetry`/],
      [{ op: "paint_terrain", terrain: "Dirt", cover: 1.5 }, /^edits\[0\] \(paint_terrain\): `cover`: /],
      [{ op: "paint_terrain", terrain: "Dirt", symmetry: "spiral" }, /^edits\[0\] \(paint_terrain\): `symmetry`: /],
      [{ op: "place_doodad", doodad: "ramp", x: 100, y: 100 }, /`x`, `y` are not fields of place_doodad/],
      [{ op: "place_doodad", doodad: "ramp" }, /^edits\[0\] \(place_doodad\): `tileX`: /],
      [{ op: "fill_terrain", terrain: "Dirt" }, /`op` is one of place_unit, .* paint_terrain, place_doodad, scatter_doodads, remove_doodads, stamp_blend$/],
    ];
    for (const [entry, said] of cases) expect(() => parseEdits([entry]), JSON.stringify(entry)).toThrow(said);
  });

  it("knows which lists read the game's files", () => {
    const edits = (list: unknown[]) => parseEdits(list);
    expect(needsGame(edits([{ op: "remove_units", indices: [1] }, { op: "place_unit", unit: "Terran Marine", player: 1, x: 64, y: 64 }]))).toBe(false);
    expect(needsGame(edits([{ op: "place_unit", unit: "Terran Marine", player: 1, x: 64, y: 64, check: true }]))).toBe(true);
    expect(needsGame(edits([{ op: "place_unit", unit: "Terran Bunker", player: 1, tileX: 4, tileY: 4, snap: true }]))).toBe(true);
    for (const e of [{ op: "paint_terrain", terrain: "Dirt" }, { op: "place_doodad", doodad: 3, tileX: 1, tileY: 1 }, { op: "scatter_doodads", doodad: "Dirt" }, { op: "remove_doodads", indices: [0] }]) expect(needsGame(edits([e])), e.op).toBe(true);
  });

  it("fails before anything is written when the folder named holds no copy of the game", async () => {
    const dir = tmp();
    const path = join(dir, "t.scx");
    await writeNewMap(path, { width: 64, height: 64, tileset: "jungle", name: "t", description: "", version: "broodwar", players: 2, layout: "ring" });
    const before = readFileSync(path);
    const { input, doc } = await open(path);
    const e = await failure(editMap(input, doc, parseEdits([{ op: "paint_terrain", terrain: "High Dirt" }]), { starcraft: dir }));
    expect(e).toBeInstanceOf(CliError);
    expect(e.message).toMatch(/is not a copy of StarCraft/);
    expect(readFileSync(path).equals(before)).toBe(true);
  });

  it("gives the same numbers for the same seed", () => {
    const a = seeded(7), b = seeded(7), c = seeded(8);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect([c(), c(), c()]).not.toEqual(first);
    for (const v of first) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });
});

describe("the plugin host and a copy of the game", () => {
  it("builds a tileset's atlas without a page: the averages, and no picture", async () => {
    // One megatile of sixteen minitiles, each of palette colour 1 (red).
    const wpe = new Uint8Array(1024);
    wpe.set([255, 0, 0, 0], 4);
    const { loadTileset } = await import("../src/formats/tileset/decode");
    const tileset = loadTileset({ cv5: new Uint8Array(52), vf4: new Uint8Array(32), vr4: new Uint8Array(64).fill(1), wpe, vx4: new Uint8Array(32) });
    const atlas = await buildAtlas(tileset);
    expect(atlas.image).toBeNull();
    expect(atlas.animation).toBeNull();
    expect(atlas.count).toBe(tileset.megatileCount);
    expect(atlas.averages[0]).toBe(0xff0000);
  });

  it("does without what a copy lacks, as a host with no game data does", async () => {
    const bytes = new Uint8Array(readFileSync(testMap("ums.scx")));
    const doc = await openMapBytes(bytes, "ums.scx");
    const asked: string[] = [];
    const loaded = await loadGameCopy({ label: "An empty copy", read: async (member) => { asked.push(member); return null; } }, doc);
    expect(loaded).toEqual({ tileset: false, units: false });
    // The editor's own loaders did the asking, by the game's names for the files.
    expect(asked).toContain("arr\\units.dat");
    expect(asked.some((m) => /^tileset\\[a-z]+\.cv5$/.test(m))).toBe(true);
    const host = headlessApi(doc, "test");
    try {
      expect(host.api.gameData.source()).toMatchObject({ kind: "reader", label: "An empty copy" });
      expect(host.api.terrain.types()).toEqual([]);
      const r = host.api.document.edit("paint", (tx) => { expect(tx.paintIsom({ x: 4, y: 4 }, 2)).toBe(false); });
      expect(r.changed).toBe(false);
    } finally { host.dispose(); }
  });
});

const copy = (() => { try { return findGameCopy(process.env.SCMJS_STARCRAFT, { pictures: true }); } catch { return null; } })();

describe.skipIf(!copy)("terrain and doodads laid with a copy of the game", () => {
  /** A new 64 × 64 Jungle map of flat Dirt, with two start locations. */
  async function fresh(name = "t.scx") {
    const path = join(tmp(), name);
    await writeNewMap(path, { width: 64, height: 64, tileset: "jungle", name: "t", description: "", version: "broodwar", players: 2, layout: "ring" });
    return path;
  }
  const edit = async (path: string, list: unknown[], options: Parameters<typeof editMap>[3] = {}) => { const { input, doc } = await open(path); return editMap(input, doc, parseEdits(list), options); };
  const terrain = async (path: string, o: Parameters<typeof listTerrain>[2] = {}) => listTerrain((await open(path)).doc, "t.scx", { cell: 1, ...o });
  const share = (r: Awaited<ReturnType<typeof listTerrain>>, name: string) => r.terrains.find((x) => x.name === name)!.tiles;

  it("lists the tileset's terrains and draws the map as letters", async () => {
    const path = await fresh();
    const r = await terrain(path);
    expect([r.tileset, r.width, r.height, r.isometric]).toEqual(["Jungle World", 64, 64, true]);
    expect(r.terrains.map((x) => x.name)).toEqual(expect.arrayContaining(["Water", "Dirt", "High Dirt", "Jungle"]));
    expect(r.terrains.find((x) => x.name === "Dirt")).toMatchObject({ height: 0, buildable: true, tiles: 4096, share: 1, letter: "d" });
    expect(r.terrains.find((x) => x.name === "High Dirt")).toMatchObject({ height: 1, letter: "D", tiles: 0 });
    expect(new Set(r.terrains.map((x) => x.letter)).size).toBe(r.terrains.length);
    expect(r.grid.rows).toHaveLength(64);
    expect(r.grid.rows.every((row) => row === "d".repeat(64))).toBe(true);
    expect(r.grid.legend).toEqual({ d: "Dirt" });
    // Sixty-four columns at most unless told: a character every two tiles on a wider area would be `cell: 2`.
    expect((await terrain(path, { cell: 4 })).grid.rows).toEqual(Array.from({ length: 16 }, () => "d".repeat(16)));
    const lines = printTerrain("t.scx", r).map(visible);
    expect(lines[0]).toBe("t.scx  64 × 64 · Jungle World");
    expect(lines.some((l) => /^\s+d\s+Dirt\s+2\s+low\s+yes\s+4,096\s+100%$/.test(l))).toBe(true);
    expect(lines.at(-1)).toBe(`  63 ${"d".repeat(64)}`);
  });

  it("paints a plateau: the cliff forms on its own, and Check Map has nothing to say", async () => {
    const path = await fresh();
    const r = await edit(path, [{ op: "paint_terrain", terrain: "High Dirt", tiles: { x0: 20, y0: 16, x1: 44, y1: 40 }, shape: "ellipse" }]);
    expect(r.edits[0]).toMatchObject({ op: "paint_terrain", terrain: "High Dirt", refused: 0 });
    expect((r.edits[0] as { tiles: number }).tiles).toBeGreaterThan(300);
    expect(r.game).toMatchObject({ tileset: true });
    expect(printEdits("t.scx", r).map(visible)[0]).toMatch(/^\s+0 {2}paint_terrain {2}High Dirt · [\d,]+ tiles changed · \d+ × \d+ tiles at its widest, within \d+–\d+, \d+–\d+$/);
    const after = await terrain(path);
    expect(share(after, "High Dirt")).toBeGreaterThan(200);
    expect(after.edges).toBeGreaterThan(40);
    expect(after.grid.legend).toMatchObject({ d: "Dirt", D: "High Dirt", "#": expect.stringContaining("cliff") });
    // An ellipse, not the rectangle: the rectangle's corner is still Dirt, its middle High Dirt.
    expect(after.grid.rows[17][21]).toBe("d");
    expect(after.grid.rows[28][32]).toBe("D");
    const { validateScenario } = await import("../src/editor/validate");
    expect(validateScenario((await open(path)).doc.scenario).filter((i) => i.level === "error")).toEqual([]);
  });

  it("paints patches from a seed, the same for the same seed, and mirrors a stroke", async () => {
    const water = (seed: number, symmetry?: string) => [{ op: "paint_terrain", terrain: "Water", cover: 0.15, grain: 10, seed, ...(symmetry ? { symmetry } : {}) }];
    const [a, b, c] = [await fresh(), await fresh(), await fresh()];
    await edit(a, water(7));
    await edit(b, water(7));
    await edit(c, water(8));
    const [ga, gb, gc] = [await terrain(a), await terrain(b), await terrain(c)];
    expect(share(ga, "Water")).toBeGreaterThan(200);
    expect(share(ga, "Water")).toBeLessThan(2000);
    expect(gb.grid.rows).toEqual(ga.grid.rows);
    const [sa, sb] = [(await open(a)).doc.scenario, (await open(b)).doc.scenario];
    expect(sa.tiles).toEqual(sb.tiles);
    expect(sa.editorTiles).toEqual(sb.editorTiles);
    expect(sa.isom).toEqual(sb.isom);
    expect(gc.grid.rows).not.toEqual(ga.grid.rows);
    const turned = await fresh();
    await edit(turned, water(7, "rot180"));
    const rows = (await terrain(turned)).grid.rows;
    const water180 = rows.map((row) => [...row].map((ch) => ch === "w"));
    // Water where its half-turn image is water, but for the shore: a shore's tiles are not its own image turned
    // (the tileset draws a south shore deeper than a north one), so a few tiles at the edges differ.
    let same = 0, all = 0;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { if (water180[y][x]) { all++; if (water180[63 - y][63 - x]) same++; } }
    expect(all).toBeGreaterThan(300);
    expect(same / all).toBeGreaterThan(0.9);
    expect((await failure(edit(await fresh("wide.scx"), [{ op: "paint_terrain", terrain: "Water", grain: 4 }]))).message).toMatch(/^edits\[0\] \(paint_terrain\): `grain` shapes the patches of `cover`/);
  });

  it("spares pinned ground in a single seeded stroke and finds it as hand-laid afterwards", async () => {
    const a = await fresh(), b = await fresh();
    const tiles = { x0: 30, y0: 30, x1: 34, y1: 34 };
    const edits = [
      { op: "pin_terrain", tiles },
      { op: "paint_terrain", terrain: "High Dirt", tiles: { x0: 20, y0: 16, x1: 44, y1: 40 }, seed: 42 },
    ];
    const initial = (await open(a)).doc.scenario.tiles;
    const result = await edit(a, edits);
    expect(result.edits[1]).toMatchObject({ kept: 16 });
    await edit(b, edits);
    const first = (await open(a)).doc.scenario;
    expect(first.tiles).toEqual((await open(b)).doc.scenario.tiles);
    for (let y = 30; y < 34; y++) for (let x = 30; x < 34; x++) expect(first.tiles[y * 64 + x]).toBe(initial[y * 64 + x]);
    expect(first.tiles[26 * 64 + 32]).not.toBe(initial[26 * 64 + 32]);
    const hand = await edit(a, [{ op: "pin_terrain", tiles, handLaid: true, on: false }]);
    expect(hand.edits[0]).toMatchObject({ tiles: 16, total: 0 });
  });

  it("names a terrain it does not know with the ones the tileset has", async () => {
    const path = await fresh();
    const before = readFileSync(path);
    const unknown = await failure(edit(path, [{ op: "paint_terrain", terrain: "Lava" }]));
    expect(unknown.message).toBe("edits[0] (paint_terrain): No terrain is called \"Lava\"");
    expect(unknown.hint).toMatch(/^This tileset has Water, Dirt, .*High Dirt.*\. Nothing was changed/);
    expect((await failure(edit(path, [{ op: "paint_terrain", terrain: "Jungle" }, { op: "paint_terrain", terrain: "Ruin" }]))).message).toMatch(/^edits\[1\] \(paint_terrain\): "Ruin" is Ruins, High Ruins: say which$/);
    expect((await failure(edit(path, [{ op: "paint_terrain", terrain: 99 }]))).message).toMatch(/There is no terrain 99 in this tileset/);
    expect(readFileSync(path).equals(before)).toBe(true);
    // A name whole wins over a name it is part of; an id is the one map terrain lists.
    const r = await edit(path, [{ op: "paint_terrain", terrain: "dirt", tiles: { x0: 0, y0: 0, x1: 8, y1: 8 } }, { op: "paint_terrain", terrain: 3, tiles: { x0: 40, y0: 40, x1: 56, y1: 52 } }], { dryRun: true });
    expect(r.edits.map((e) => (e as { terrain: string }).terrain)).toEqual(["Dirt", "High Dirt"]);
    expect(r.written).toBeNull();
  });

  it("places a ramp where one fits, lists it, and takes it away again", async () => {
    const path = await fresh();
    const plateau = { op: "paint_terrain", terrain: "High Dirt", tiles: { x0: 20, y0: 16, x1: 44, y1: 40 }, shape: "ellipse", roughness: 0 };
    // On flat Dirt no ramp fits, and the list is all or nothing: the plateau is not painted either.
    const before = readFileSync(path);
    const nowhere = await failure(edit(path, [plateau, { op: "place_doodad", doodad: "ramp", tileX: 2, tileY: 2 }]));
    expect(nowhere.message).toMatch(/^edits\[1\] \(place_doodad\): none of the \d+ doodads of ramp fits at 2,2$/);
    expect(nowhere.hint).toMatch(/None fits within 16 tiles/);
    expect(readFileSync(path).equals(before)).toBe(true);

    const r = await edit(path, [plateau, { op: "place_doodad", doodad: "ramp", tileX: 30, tileY: 38, within: 8 }]);
    const ramp = r.edits[1] as { op: string; index: number; id: number; name: string; tileX: number; tileY: number; width: number; height: number };
    expect(ramp).toMatchObject({ op: "place_doodad", index: 0 });
    expect(ramp.name).toMatch(/^Cliff #\d+$/);
    expect(Math.abs(ramp.tileX - 30)).toBeLessThanOrEqual(8);
    expect(Math.abs(ramp.tileY - 38)).toBeLessThanOrEqual(8);
    const { doc } = await open(path);
    const listed = await listDoodads(doc, "t.scx", { category: "ramp" });
    expect(listed.total).toBe(1);
    expect(listed.doodads).toEqual([{ index: 0, id: ramp.id, name: ramp.name, category: "Cliff", ramp: true, tileX: ramp.tileX, tileY: ramp.tileY, width: ramp.width, height: ramp.height }]);
    // Remastered has additional ramps. Both installations should list their entire ramp palette.
    expect(listed.palette!.length).toBe(listed.categories.reduce((n, c) => n + c.ramps, 0));
    expect(listed.palette!.some((d) => d.id === ramp.id)).toBe(true);
    expect(listed.palette!.every((d) => d.ramp)).toBe(true);
    expect(listed.categories.find((c) => c.name === "Cliff")!.ramps).toBeGreaterThan(0);
    expect(printDoodads("t.scx", listed).map(visible).slice(0, 3).join("\n")).toMatch(/^t\.scx {2}1 doodad · Jungle World\n\s+index\s+doodad\s+id\s+tile\s+size\n\s+0\s+Cliff #\d+ \(ramp\)\s+\d+\s+\d+,\d+\s+\d × \d$/);

    const gone = await edit(path, [{ op: "remove_doodads", indices: [0] }]);
    expect(gone.edits[0]).toEqual({ op: "remove_doodads", matched: 1, changed: 1 });
    expect((await open(path)).doc.scenario.doodads).toHaveLength(0);
    expect((await failure(edit(path, [{ op: "remove_doodads", indices: [0] }]))).message).toBe("edits[0] (remove_doodads): there is no doodad 0: the map has no doodads");
  });

  it("scatters doodads where they fit, the same for the same seed, and removes them by what they are", async () => {
    const path = await fresh();
    const scatter = [{ op: "scatter_doodads", doodad: "Dirt", tiles: { x0: 8, y0: 8, x1: 40, y1: 40 }, count: 10, seed: 3 }];
    const r = await edit(path, scatter);
    const placed = (r.edits[0] as { placed: { index: number; id: number; name: string; tileX: number; tileY: number; width: number; height: number }[] }).placed;
    expect(placed).toHaveLength(10);
    expect(placed.map((d) => d.index)).toEqual(Array.from({ length: 10 }, (_, i) => i));
    for (const d of placed) {
      expect(d.name).toMatch(/^Dirt #\d+$/);
      expect([d.tileX >= 8, d.tileY >= 8, d.tileX + d.width <= 40, d.tileY + d.height <= 40]).toEqual([true, true, true, true]);
    }
    const again = await fresh();
    expect(((await edit(again, scatter)).edits[0] as { placed: unknown[] }).placed).toEqual(placed);
    // A doodad of High Dirt has no ground to go on here: nothing is placed, and that is an answer, not an error.
    const none = await edit(again, [{ op: "scatter_doodads", doodad: "High Dirt", count: 5 }], { dryRun: true });
    expect((none.edits[0] as { placed: unknown[] }).placed).toEqual([]);
    expect(printEdits("t.scx", none).map(visible)[0]).toMatch(/scatter_doodads {2}no doodad fits there$/);
    // Removed by category and area; an index is the map's before the call, whatever an earlier edit removed.
    const out = await edit(path, [{ op: "remove_doodads", indices: [0] }, { op: "remove_doodads", indices: [9] }, { op: "remove_doodads", where: { doodad: "Dirt", tiles: { x0: 0, y0: 0, x1: 64, y1: 64 } } }]);
    expect(out.edits.map((e) => (e as { changed: number }).changed)).toEqual([1, 1, 8]);
    expect((await open(path)).doc.scenario.doodads).toHaveLength(0);
    expect(share(await terrain(path), "Dirt")).toBe(4096);
  });

  it("keeps pins, units, existing footprints and starts free even under heavy decoration", async () => {
    const path = await fresh();
    const trees = { op: "scatter_doodads", doodad: "trees", count: 2000, seed: 11 };
    const dry = { dryRun: true };
    const nowhere = await edit(path, [{ ...trees, decoration: { near: "Water" } }], dry);
    expect(nowhere.edits[0]).toMatchObject({ placed: [], decoration: { eligibleSites: 0, shortfall: 2000 } });
    expect((await edit(path, [{ op: "scatter_doodads", doodad: "vegetation", density: 0 }], dry)).modified).toBe(false);
    for (const [decoration, message] of [[{ distance: 3 }, /near/], [{ ground: "dirt", near: "Dirt" }, /different/]] as const) {
      expect((await failure(edit(path, [{ ...trees, decoration }], dry))).message).toMatch(message);
    }
    expect((await failure(edit(path, [{ ...trees, doodad: "ramp", decoration: {} }], dry))).message).toMatch(/ramps/);

    const start = (await open(path)).doc.scenario.units[0];
    const x = Math.floor(start.x / 32), y = Math.floor(start.y / 32);
    const atStart = { x0: x - 4, y0: y - 4, x1: x + 4, y1: y + 4 };
    const a = await edit(path, [{ ...trees, tiles: atStart }], dry);
    expect(a.edits[0]).toMatchObject({ placed: [], decoration: { protectedWalks: 1 } });
    const tiles = { x0: 0, y0: 0, x1: 20, y1: 20 };
    const r = await edit(path, [
      { op: "pin_terrain", tiles: { ...tiles, x1: 4 } },
      { op: "place_unit", unit: "Terran Command Center", player: 1, tileX: 10, tileY: 10, snap: true },
      { op: "place_doodad", doodad: 127, tileX: 16, tileY: 16 },
      { ...trees, doodad: 127, tiles, decoration: { spacing: 2 } },
    ], dry);
    const result = r.edits[3];
    if (result.op !== "scatter_doodads") throw new Error("missing scatter result");
    expect(result.placed.length).toBeGreaterThan(0);
    expect(result.decoration!.shortfall).toBe(2000 - result.placed.length);
    for (const { tileX: x, tileY: y, width, height } of result.placed) {
      expect(x).toBeGreaterThanOrEqual(4);
      expect(x + width <= 14 || y + height <= 14).toBe(true);
      expect(x + width <= 7 || x >= 13 || y + height <= 7 || y >= 13).toBe(true);
    }
    expect((await open(path)).doc.scenario.doodads).toHaveLength(0);
  }, 30_000);

  it("leaves no blank tiles where water is painted into jungle", async () => {
    const path = await fresh();
    // One pass over a lake inside jungle leaves blank tiles at its shore, where no tile group
    // joins the lattice it settles on. The stroke falls back to a diamond at a time there.
    const jungle = { op: "paint_terrain", terrain: "Jungle", tiles: { x0: 12, y0: 12, x1: 40, y1: 40 }, shape: "ellipse" };
    const r = await edit(path, [jungle, { op: "paint_terrain", terrain: "Water", tiles: { x0: 20, y0: 20, x1: 40, y1: 40 }, shape: "ellipse" }]);
    expect((await open(path)).doc.scenario.tiles.filter((t) => t === 0)).toHaveLength(0);
    expect(r.edits[1]).toMatchObject({ op: "paint_terrain", terrain: "Water", blank: 0 });
  });

  it("bridges a river that runs off the diagonal by shaping a straight channel for the bridge", async () => {
    const path = await fresh();
    // A winding river 6 wide splitting the starts: no bridge fits it as painted.
    await edit(path, [{ op: "paint_terrain", terrain: "Water", shape: "path", width: 6, curve: true, seed: 3, points: [{ x: 0, y: 28 }, { x: 20, y: 34 }, { x: 44, y: 30 }, { x: 64, y: 34 }] }]);
    const nowhere = await failure(edit(path, [{ op: "place_doodad", doodad: "bridge", tileX: 26, tileY: 27, within: 8 }]));
    expect(nowhere.message).toMatch(/none of the \d+ doodads of bridge fits within 8 tiles/);
    const r = await edit(path, [{ op: "place_doodad", doodad: "bridge", points: [{ x: 30, y: 24 }, { x: 30, y: 42 }] }]);
    const placed = r.edits[0] as { name: string; reshaped?: object; route?: { before: unknown; after: { distance: number } } };
    expect(placed.name).toMatch(/^Bridges #\d+$/);
    expect(placed.reshaped).toBeDefined();
    expect(placed.route?.before).toBeNull();
    expect(placed.route?.after.distance).toBeGreaterThan(10);
    expect(printEdits("t.scx", r).map(visible)[0]).toMatch(/a straight channel shaped for it at \d+,\d+–\d+,\d+/);
    // The river still runs from edge to edge: only the bridge joins the banks.
    const rows = (await terrain(path)).grid.rows;
    expect(rows.some((row) => row[0] === "w")).toBe(true);
    expect(rows.some((row) => row[63] === "w")).toBe(true);
    // A straight east–west river: the channel has to run through diamond centres or no bridge's shores match.
    const straight = await fresh();
    await edit(straight, [{ op: "paint_terrain", terrain: "Water", shape: "path", width: 6, points: [{ x: 0, y: 32 }, { x: 64, y: 32 }] }]);
    const across = (await edit(straight, [{ op: "place_doodad", doodad: "bridge", points: [{ x: 30, y: 24 }, { x: 30, y: 40 }] }])).edits[0] as { reshaped?: object; route?: { before: unknown } };
    expect(across.reshaped).toBeDefined();
    expect(across.route?.before).toBeNull();
  });

  it("asks two points of a ramp or a bridge, and says why a doodad does not fit and where it would", async () => {
    const path = await fresh();
    const points = [{ x: 30, y: 24 }, { x: 30, y: 42 }];
    expect((await failure(edit(path, [{ op: "place_doodad", doodad: "Jungle #180", points }]))).message).toMatch(/Jungle #180 has none\. Use doodad "ramp" or "bridge"/);
    const e = await failure(edit(path, [{ op: "place_doodad", doodad: "Jungle #180", tileX: 30, tileY: 30 }]));
    expect(e.message).toMatch(/^edits\[0\] \(place_doodad\): Jungle #180 does not fit at 30,30: it goes on Jungle, and \d+ cells need Jungle but Dirt is there\.$/);
    expect(e.hint).toMatch(/None fits within 16 tiles/);
  });

  it("roughens the edge of an ellipse, says how far the water reaches, and names fields a rect cannot take", async () => {
    const [a, b] = [await fresh(), await fresh()];
    const lake = { op: "paint_terrain", terrain: "Water", shape: "ellipse", tiles: { x0: 24, y0: 24, x1: 40, y1: 40 } };
    const smooth = (await edit(a, [{ ...lake, roughness: 0 }])).edits[0] as { extent: { across: number; down: number; x0: number } };
    const rough = (await edit(b, [{ ...lake, roughness: 3, seed: 4 }])).edits[0] as { extent: { across: number; down: number } };
    // Measured as map_terrain's grid reads it: a 16-tile ellipse's diamonds and shore reach a little past the area.
    expect(smooth.extent.across).toBeGreaterThanOrEqual(16);
    expect(smooth.extent.across).toBeLessThanOrEqual(22);
    expect((await open(a)).doc.scenario.tiles).not.toEqual((await open(b)).doc.scenario.tiles);
    expect(rough.extent.across).toBeLessThanOrEqual(28);
    const stray = await failure(edit(a, [{ ...lake, width: 4 }]));
    expect(stray.message).toMatch(/`width` shape a path or polygon\. A rect or ellipse is its area, with `roughness` to vary its edge\./);
  });

  it("gives an ellipse a natural edge of about its size unless told otherwise, and leaves a rect exact", async () => {
    const tiles = { x0: 16, y0: 16, x1: 48, y1: 48 };
    const paint = async (stroke: object) => {
      const path = await fresh();
      const { extent } = (await edit(path, [{ op: "paint_terrain", terrain: "Water", tiles, ...stroke }])).edits[0] as { extent: { across: number; down: number } };
      return { extent, laid: Array.from((await open(path)).doc.scenario.tiles) };
    };
    const exact = await paint({ shape: "ellipse", roughness: 0 });
    const shores = [];
    for (const seed of [1, 2, 3]) shores.push(await paint({ shape: "ellipse", seed }));
    for (const { extent, laid } of shores) {
      expect(laid).not.toEqual(exact.laid);
      expect(Math.max(extent.across, extent.down)).toBeLessThanOrEqual(40);
      expect(Math.min(extent.across, extent.down)).toBeGreaterThanOrEqual(20);
    }
    expect(shores[0].laid).not.toEqual(shores[1].laid);
    expect((await paint({ shape: "rect" })).laid).toEqual((await paint({ shape: "rect", roughness: 0 })).laid);
  }, 30_000);

  it("keeps a rough rect full along the map's own edge", async () => {
    const path = await fresh();
    await edit(path, [{ op: "paint_terrain", terrain: "Water", tiles: { x0: 0, y0: 0, x1: 64, y1: 24 }, roughness: 4 }]);
    const { tiles } = (await open(path)).doc.scenario;
    const edge = Array.from({ length: 64 }, (_, x) => tiles[x] >> 4);
    const away = Array.from({ length: 64 }, (_, x) => tiles[8 * 64 + x] >> 4);
    expect(new Set(edge)).toEqual(new Set(away));
  });

  it("spares placed scenery under a plain rectangle stroke, not only under paths", async () => {
    const path = await fresh();
    const plateau = { op: "paint_terrain", terrain: "High Dirt", tiles: { x0: 20, y0: 16, x1: 44, y1: 40 }, shape: "ellipse" };
    await edit(path, [plateau, { op: "place_doodad", doodad: "ramp", tileX: 30, tileY: 38, within: 8 }]);
    const before = (await open(path)).doc.scenario;
    const under = [...before.tiles.keys()].filter((at) => before.tiles[at] !== before.editorTiles[at]);
    expect(under.length).toBeGreaterThan(0);
    const r = await edit(path, [{ op: "paint_terrain", terrain: "Jungle", tiles: { x0: 8, y0: 8, x1: 56, y1: 56 } }]);
    expect((r.edits[0] as { kept: number }).kept).toBeGreaterThanOrEqual(under.length);
    const after = (await open(path)).doc.scenario;
    for (const at of under) expect(after.tiles[at]).toBe(before.tiles[at]);
  });

  it("heals around hand-laid ground unless told to heal it too", async () => {
    const path = await fresh();
    await edit(path, [{ op: "paint_terrain", terrain: "High Dirt", tiles: { x0: 20, y0: 16, x1: 44, y1: 40 }, shape: "ellipse" }]);
    // Lay a High Dirt tile by hand on the Dirt: no lattice puts it there, and it joins its neighbours visibly.
    const { doc } = await open(path);
    const scn = doc.scenario, at = 6 * 64 + 6;
    scn.tiles[at] = scn.editorTiles[at] = scn.tiles[28 * 64 + 32];
    markDirty(scn, "MTXM", "TILE");
    writeFileSync(path, await writeMapBytes(scn, { format: "scx", extras: doc.extras }));
    const area = { tiles: { x0: 2, y0: 2, x1: 10, y1: 10 } };
    const spared = await edit(path, [{ op: "heal_terrain", ...area }], { dryRun: true });
    expect(spared.edits[0]).toMatchObject({ handLaidSkipped: 1 });
    expect(printEdits("t.scx", spared).map(visible)[0]).toMatch(/skipped 1 likely hand-laid tiles/);
    const all = await edit(path, [{ op: "heal_terrain", ...area, handLaid: true }], { dryRun: true });
    expect(all.edits[0]).toMatchObject({ handLaidSkipped: 0 });
    expect((await failure(edit(path, [{ op: "heal_terrain", ...area, strategy: "context", handLaid: true }]))).message).toMatch(/always spares hand-laid ground/);
  });

  it("puts a building on the building grid and refuses ground it cannot stand on", async () => {
    const path = await fresh();
    const lake = { op: "paint_terrain", terrain: "Water", tiles: { x0: 36, y0: 36, x1: 60, y1: 56 } };
    const r = await edit(path, [lake, { op: "place_unit", unit: "Terran Command Center", player: 1, tileX: 20, tileY: 30, snap: true, check: true }]);
    const placed = r.edits[1] as { x: number; y: number; index: number };
    // Four tiles by three: its centre is on a tile's edge across and in a tile's middle down.
    expect([placed.x % 32, placed.y % 32]).toEqual([0, 16]);
    expect((await open(path)).doc.scenario.units[placed.index]).toMatchObject({ unitId: 106, x: placed.x, y: placed.y });
    const wet = await failure(edit(path, [{ op: "place_unit", unit: "Terran Command Center", player: 1, tileX: 48, tileY: 46, snap: true, check: true }]));
    expect(wet.message).toMatch(/^edits\[0\] \(place_unit\): Terran Command Center cannot go at \d+,\d+: the ground is unbuildable$/);
    const onTop = await failure(edit(path, [{ op: "place_unit", unit: "Terran Marine", player: 1, x: placed.x, y: placed.y, check: true }]));
    expect(onTop.message).toMatch(/cannot go at \d+,\d+: it overlaps Terran Command Center$/);
  });

  describe("through the server", () => {
    type Result = { content: { type: string; text?: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };
    const text = (r: Result) => r.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n");
    async function connected() {
      const client = new Client({ name: "test", version: "0" });
      const { server } = createMcpServer();
      const [a, b] = InMemoryTransport.createLinkedPair();
      await Promise.all([server.connect(a), client.connect(b)]);
      return { client, call: async (name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as Result };
    }

    it("clusters vegetation along water, preserves inherited crossings and previews the saved trees", async () => {
      const { client, call } = await connected();
      try {
        const path = await fresh();
        const river = { op: "paint_terrain", terrain: "Water", shape: "path", width: 8, points: [{ x: 0, y: 32 }, { x: 64, y: 32 }] };
        const routes = [18, 46].map((x) => ({ from: { x, y: 16 }, to: { x, y: 48 }, minWidth: 2, corridor: 3 }));
        await edit(path, [river, ...routes.map((r) => ({ ...river, terrain: "Dirt", width: 10, points: [r.from, r.to] }))]);
        const original = readFileSync(path);
        const { grid } = await terrain(path);
        const water = grid.rows.flatMap((row, y) => [...row].flatMap((ch, x) => grid.legend[ch] === "Water" ? [{ x, y }] : []));
        const palette = await call("map_doodads", { path, category: "vegetation" });
        expect(palette.structuredContent!.palette).toEqual(expect.arrayContaining([expect.objectContaining({ scenery: "trees" })]));
        const parent = await call("map_terrain_plan", { path, routes, requireConnected: true,
          edits: [{ op: "pin_terrain", tiles: { x0: 0, y0: 0, x1: 8, y1: 64 } }] });
        const decoration = { ground: "Dirt", near: "Water", distance: 7, clusters: 3, spacing: 1, routeBuffer: 3 };
        const args = { path, basePlanId: parent.structuredContent!.planId,
          edits: [{ op: "scatter_doodads", doodad: "vegetation", count: 12, seed: 4, decoration }] };
        const plan = await call("map_terrain_plan", args);
        expect(plan.isError, text(plan)).toBeFalsy();
        expect(plan.structuredContent).toMatchObject({
          validation: { failures: [], requireConnected: true, routes, after: { routes: [{ distance: 32 }, { distance: 32 }] } },
          edits: [{ decoration: { placed: 12, clusters: 3, shortfall: 0, protectedWalks: 3 } }],
        });
        type D = { tileX: number; tileY: number; width: number; height: number };
        const [{ placed }] = plan.structuredContent!.edits as { placed: D[] }[];
        const used = new Set<number>();
        for (const d of placed) {
          let nearest = Infinity;
          for (let y = d.tileY; y < d.tileY + d.height; y++) for (let x = d.tileX; x < d.tileX + d.width; x++) {
            expect(grid.legend[grid.rows[y][x]]).toBe("Dirt");
            expect(x).toBeGreaterThanOrEqual(8);
            expect(routes.every((r) => Math.abs(x - r.from.x) > 3)).toBe(true);
            expect(used.has(y * 64 + x)).toBe(false);
            for (const p of water) nearest = Math.min(nearest, Math.hypot(x - p.x, y - p.y));
          }
          expect(nearest).toBeLessThanOrEqual(7);
          for (let y = d.tileY - 1; y <= d.tileY + d.height; y++) for (let x = d.tileX - 1; x <= d.tileX + d.width; x++) {
            if (x >= 0 && x < 64) used.add(y * 64 + x);
          }
        }
        const again = await call("map_terrain_plan", args);
        expect(again.structuredContent!.edits).toEqual(plan.structuredContent!.edits);
        const options = await call("map_terrain_plan", { ...args, explore: { attempts: 2 } });
        expect(options.structuredContent!.alternatives).toMatchObject([0, 1].map(() => ({
          decorations: [{ placed: 12 }], score: { missingDecorations: 0 }, applicable: true,
        })));
        const chosen = { path, planId: plan.structuredContent!.planId };
        const view = { overlay: "none", scale: 8, tiles: { x0: 0, y0: 0, x1: 64, y1: 64 } };
        const preview = await call("map_terrain_preview", { ...chosen, ...view, compareToBase: true });
        expect(preview.structuredContent).toMatchObject({ before: { doodadOverlays: 0 }, after: { doodadOverlays: 12 } });
        expect(readFileSync(path)).toEqual(original);
        expect((await call("map_terrain_apply", chosen)).isError).toBeFalsy();
        const saved = await call("map_terrain_inspect", { path, ...view });
        expect(saved.content[1]).toEqual(preview.content[2]);
        expect((await open(path)).doc.scenario.doodads).toHaveLength(12);
      } finally { await client.close(); }
    }, 30_000);

    it("keeps one layout across cosmetic seeds and opens only the missing crossing", async () => {
      const { client, call } = await connected();
      try {
        const path = await fresh();
        const river = { op: "paint_terrain", terrain: "Water", shape: "path", width: 8, roughness: 0, points: [{ x: 0, y: 32 }, { x: 64, y: 32 }] };
        const routes = [18, 46].map((x) => ({ from: { x, y: 16 }, to: { x, y: 48 }, minWidth: 2 }));
        const west = { ...river, terrain: "Dirt", width: 10, points: [routes[0].from, routes[0].to] };
        const args = { path, edits: [river, west], routes };
        const cut = await call("map_terrain_plan", { ...args, routes: routes.map((r) => ({ ...r, corridor: 4 })) });
        expect(cut.structuredContent).toMatchObject({ validation: { failures: [expect.stringMatching(/^Route 2 is blocked: no walk stays within 4 tiles of the line\. The shortest walk outside it is \d+\.\d tiles\.$/)] } });
        const result = await call("map_terrain_plan", { ...args, explore: { attempts: 4, seed: 3, crossingTerrain: "Dirt", overlay: "routes" } });
        expect(result.isError, text(result)).toBeFalsy();
        expect(result.structuredContent).toMatchObject({
          duplicates: 3, alternatives: [{ applicable: true, initialFailures: [expect.stringMatching(/^Route 2 is blocked: no walk stays within 4 tiles/)],
            repairs: [{ points: [{ x: 46 }, { x: 46 }] }] }],
          validation: { after: { routes: [{ distance: 32 }, { distance: 32 }] } },
        });
        const selected = { path, planId: result.structuredContent!.planId };
        const preview = await call("map_terrain_preview", { ...selected, overlay: "routes" });
        const plain = await call("map_terrain_preview", { ...selected, overlay: "none", scale: 8, tiles: { x0: 0, x1: 64, y0: 0, y1: 64 } });
        expect(result.content[1]).toEqual(preview.content[2]);
        expect(preview.content[2]).not.toEqual(plain.content[2]);
        const long = await call("map_terrain_plan", { path, edits: [river],
          routes: [{ from: { x: 18, y: 4 }, to: { x: 18, y: 60 } }], explore: { attempts: 2, crossingTerrain: "Jungle" } });
        const bounds = (long.structuredContent!.delta as { bounds: { y0: number; y1: number } }).bounds;
        expect(bounds.y0).toBeGreaterThan(10);
        expect(bounds.y1).toBeLessThan(54);
      } finally { await client.close(); }
    }, 30_000);

    it("ranks, repairs and compares river alternatives, then applies the selected runner-up exactly", async () => {
      const { client, call } = await connected();
      try {
        const path = await fresh(), original = readFileSync(path);
        const river = { op: "paint_terrain", terrain: "Water", shape: "path", curve: true, roughness: 1,
          points: [{ x: 0, y: 32 }, { x: 20, y: 29, width: 10 }, { x: 42, y: 36 }, { x: 64, y: 32 }] };
        const routes = [18, 46].map((x) => ({ from: { x, y: 16 }, to: { x, y: 48 }, minWidth: 2 }));
        const request = { path, edits: [river], routes, requireConnected: true,
          explore: { attempts: 4, seed: 3, bend: 6, crossingTerrain: "Dirt" } };
        const pinned = await call("map_terrain_plan", {
          path, edits: [{ op: "pin_terrain" }, { ...river, roughness: 0 }], explore: { attempts: 3 },
        });
        expect(pinned.structuredContent).toMatchObject({
          duplicates: 2, alternatives: [{ delta: { tiles: 0, pins: 4096 } }],
        });
        const cut = await call("map_terrain_plan", { ...request, explore: { attempts: 2, seed: 3, bend: 6, heal: false } });
        expect(cut.structuredContent).toMatchObject({
          alternatives: [{ applicable: false, repairs: [] }, { applicable: false, repairs: [] }],
        });
        expect(cut.structuredContent).not.toHaveProperty("alternatives.0.healing.tiles");
        const plan = await call("map_terrain_plan", request);
        expect(plan.isError, text(plan)).toBeFalsy();
        const { alternatives, planId } = plan.structuredContent as {
          alternatives: { planId: string; score: Parameters<typeof compareScores>[0] }[]; planId: string;
        };
        expect(alternatives).toHaveLength(3);
        expect(alternatives[0].planId).toBe(planId);
        for (const [i, a] of alternatives.entries()) {
          expect(a).toMatchObject({ rank: i + 1, applicable: true, failures: [], healing: { tiles: expect.any(Number) },
            initialFailures: expect.arrayContaining(["Route 1 is blocked: no ground path joins its ends.", "Route 2 is blocked: no ground path joins its ends."]),
            repairs: expect.arrayContaining([expect.objectContaining({ terrain: "Dirt", shape: "path" })]) });
          if (i) expect(compareScores(alternatives[i - 1].score, a.score)).toBeLessThanOrEqual(0);
        }
        const repeat = await call("map_terrain_plan", request);
        expect(plan.content[1].type).toBe("image");
        expect(repeat.content[1]).toEqual(plan.content[1]);
        expect(readFileSync(path)).toEqual(original);
        const views = [];
        const view = { path, tiles: { x0: 0, y0: 0, x1: 64, y1: 64 }, scale: 8, overlay: "none" };
        for (const a of alternatives) {
          const preview = await call("map_terrain_preview", { ...view, planId: a.planId });
          expect(preview.structuredContent).toMatchObject({ validation: { failures: [], after: { pairs: [{ ground: expect.any(Number) }] } } });
          views.push(preview.content[2]);
        }
        expect(new Set(views.map((v) => JSON.stringify(v))).size).toBe(3);
        const selected = alternatives[1] as typeof alternatives[number] & { repairs: { points: { x: number }[] }[] };
        const east = selected.repairs.find((e) => e.points[0].x === 46)!;
        const next = await call("map_terrain_plan", { path, basePlanId: selected.planId, edits: [{ ...east, width: 12 }],
          routes: [{ ...routes[1], minWidth: 6 }], explore: { attempts: 2, heal: "context" } });
        expect(next.isError, text(next)).toBeFalsy();
        expect(next.structuredContent).toMatchObject({
          refinement: { basePlanId: selected.planId }, alternatives: [{ healing: { context: { joins: expect.any(Number) } } }],
          validation: { failures: [], requireConnected: true, routes: [{ minWidth: 2 }, { minWidth: 6 }] },
        });
        const refined = { ...view, planId: next.structuredContent!.planId, compareToBase: true };
        const comparison = await call("map_terrain_preview", refined);
        expect(comparison.content[1]).toEqual(views[1]);
        expect(comparison.content[2]).not.toEqual(views[1]);
        const west = await call("map_terrain_preview", { ...refined, tiles: { ...view.tiles, x1: 32 } });
        expect(west.content[1]).toEqual(west.content[2]);
        expect((await call("map_terrain_apply", { path, planId: alternatives[1].planId })).isError).toBeFalsy();
        expect((await call("map_terrain_inspect", view)).content[1]).toEqual(views[1]);
        expect((await call("map_terrain_apply", { path, planId })).isError).toBe(true);
      } finally { await client.close(); }
    }, 30_000);

    it("can preview a dividing river but cannot apply it when the player starts must stay connected", async () => {
      const { client, call } = await connected();
      try {
        const path = await fresh(), original = readFileSync(path);
        const river = { op: "paint_terrain", terrain: "Water", shape: "path", curve: true, roughness: 1, seed: 3,
          points: [{ x: 0, y: 32 }, { x: 20, y: 29, width: 10 }, { x: 42, y: 36 }, { x: 64, y: 32 }] };
        const plan = await call("map_terrain_plan", { path, edits: [river], requireConnected: true });
        expect(plan.isError, text(plan)).toBeFalsy();
        const { planId } = plan.structuredContent as { planId: string };
        expect(plan.structuredContent).toMatchObject({ validation: {
          before: { regions: { count: 1 } }, after: { pairs: [{ ground: null }] }, failures: ["No ground path between players 1 and 2."],
        } });
        const preview = await call("map_terrain_preview", { path, planId });
        expect(preview.isError, text(preview)).toBeFalsy();
        expect(text(preview)).toContain("Preview only");
        for (const args of [{}, { out: join(tmp(), "blocked.scx") }]) {
          expect(text(await call("map_terrain_apply", { path, planId, ...args }))).toContain("failed its ground requirements");
        }
        expect(readFileSync(path)).toEqual(original);
      } finally { await client.close(); }
    });

    it("finds a useful ramp between tiles, validates the whole proposal and spares the ramp on another path stroke", async () => {
      const { client, call } = await connected();
      try {
        const path = await fresh();
        const plateau = { op: "paint_terrain", terrain: "High Dirt", shape: "polygon",
          points: [{ x: 8, y: 28 }, { x: 32, y: 16 }, { x: 56, y: 28 }, { x: 32, y: 40 }] };
        const from = { x: 32, y: 28 }, to = { x: 32, y: 48 };
        const ramp = { op: "place_doodad", doodad: "ramp", points: [from, to] };
        const routes = [{ from, to }];
        const blocked = await call("map_terrain_plan", { path, edits: [plateau], routes });
        expect(blocked.structuredContent).toMatchObject({ validation: { failures: ["Route 1 is blocked: no ground path joins its ends."] } });
        const pin = { op: "pin_terrain", tiles: { x0: 8, y0: 15, x1: 56, y1: 46 } };
        const held = await call("map_terrain_plan", { path, edits: [plateau, pin, ramp] });
        expect(held.isError, text(held)).toBe(true);
        const result = await call("map_terrain_plan", { path, edits: [plateau, ramp], routes, requireConnected: true });
        expect(result.isError, text(result)).toBeFalsy();
        expect(result.structuredContent).toMatchObject({
          edits: [{}, { route: { before: null, after: { distance: expect.any(Number) } } }],
          validation: { failures: [], after: { routes: [{ width: expect.any(Number) }] } },
        });
        const { planId } = result.structuredContent as { planId: string };
        expect((await call("map_terrain_apply", { path, planId })).isError).toBeFalsy();
        const prior = (await open(path)).doc.scenario;
        const repainted = await edit(path, [{ op: "paint_terrain", shape: "path", points: [from, to], terrain: "Jungle", width: 12 }]);
        expect(repainted.edits[0]).toMatchObject({ kept: expect.any(Number) });
        const saved = (await open(path)).doc.scenario;
        expect(saved.doodads).toEqual(prior.doodads);
        for (const [i, id] of prior.tiles.entries()) if (prior.editorTiles[i] !== id) expect(saved.tiles[i]).toBe(id);
      } finally { await client.close(); }
    });

    it("map_terrain, map_edit and map_doodads lay a hill with a ramp and read it back", async () => {
      const { client, call } = await connected();
      try {
        const path = await fresh();
        const out = join(tmp(), "hill.scx");
        const flat = await call("map_terrain", { path, cell: 2 });
        expect(flat.isError).toBeFalsy();
        expect(text(flat)).toMatch(/^t\.scx {2}64 × 64 · Jungle World\n\s+letter\s+terrain\s+id\s+height\s+buildable\s+tiles\s+share\n/);
        expect((flat.structuredContent as { grid: { rows: string[]; cell: number } }).grid).toMatchObject({ cell: 2, rows: Array.from({ length: 32 }, () => "d".repeat(32)) });
        const edited = await call("map_edit", { path, out, edits: [
          { op: "paint_terrain", terrain: "High Dirt", tiles: { x0: 20, y0: 16, x1: 44, y1: 40 }, shape: "ellipse" },
          { op: "place_doodad", doodad: "ramp", tileX: 30, tileY: 38, within: 8 },
          { op: "scatter_doodads", doodad: "Dirt", count: 6, seed: 2 },
        ] });
        expect(edited.isError, text(edited)).toBeFalsy();
        expect(text(edited)).toMatch(/0 {2}paint_terrain\s+High Dirt · [\d,]+ tiles changed · [^\n]+ at its widest[^\n]*\n\s+1 {2}place_doodad\s+Cliff #\d+ · \d+,\d+ · \d × \d · doodad 0\n\s+2 {2}scatter_doodads {2}6 doodads placed\n/);
        expect((edited.structuredContent as { game: { tileset: boolean } }).game.tileset).toBe(true);
        const hill = await call("map_terrain", { path: out, tiles: { x0: 16, y0: 12, x1: 48, y1: 44 }, cell: 1 });
        const grid = (hill.structuredContent as { grid: { x0: number; y0: number; rows: string[]; legend: Record<string, string> } }).grid;
        expect([grid.x0, grid.y0, grid.rows.length, grid.rows[0].length]).toEqual([16, 12, 32, 32]);
        expect(grid.rows[16][16]).toBe("D");
        expect(grid.legend["#"]).toMatch(/cliff/);
        const doodads = await call("map_doodads", { path: out, category: "ramp" });
        expect(text(doodads)).toMatch(/^hill\.scx {2}1 of 7 doodads · Jungle World\n/);
        expect((doodads.structuredContent as { doodads: unknown[]; palette: unknown[] }).doodads).toHaveLength(1);
        // The map it started from is as it was: `out` took the change.
        expect((await open(path)).doc.scenario.doodads).toHaveLength(0);
        const unknown = await call("map_edit", { path, edits: [{ op: "paint_terrain", terrain: "Lava" }] });
        expect(unknown.isError).toBe(true);
        expect(text(unknown)).toMatch(/^edits\[0\] \(paint_terrain\): No terrain is called "Lava"\nThis tileset has Water, Dirt/);
      } finally { await client.close(); }
    });

    it("map_generate writes a melee map, and refuses a file that is there", async () => {
      const { client, call } = await connected();
      try {
        const path = join(tmp(), "duel.scx");
        const made = await call("map_generate", { path, seed: 7 });
        expect(made.isError, text(made)).toBeFalsy();
        expect(made.structuredContent).toMatchObject({ players: 2, seed: 7, width: 128, height: 128, tileset: "Jungle World" });
        const { doc } = await open(path);
        expect(doc.scenario.doodads.length).toBeGreaterThan(0);
        const again = await call("map_generate", { path, seed: 7 });
        expect(again.isError).toBe(true);
        expect(text(again)).toMatch(/already exists\nforce overwrites it\./);
      } finally { await client.close(); }
    }, 60_000);
  });

  it("gives a script run over the map the game's data, unless told not to", async () => {
    const path = await fresh();
    const dir = tmp();
    const script = join(dir, "probe.js");
    writeFileSync(script, "export async function activate(api) { api.ui.status(JSON.stringify({ loaded: await api.tileset.load(), types: api.terrain.types().length, units: api.data.ready() })); }\n");
    const { input, doc } = await open(path);
    const withGame = await runOnMap(doc, input.path, input.bytes, script, { dryRun: true, game: true });
    expect(withGame.game).toMatchObject({ tileset: true, units: true });
    expect(JSON.parse(withGame.events.find((e) => e.kind === "status")!.text)).toMatchObject({ loaded: true, units: true });
    expect(JSON.parse(withGame.events.find((e) => e.kind === "status")!.text).types).toBeGreaterThan(5);
    expect((await runOnMap(doc, input.path, input.bytes, script, { dryRun: true })).game).toBeNull();
  });
});
