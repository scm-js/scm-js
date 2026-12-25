/** The eval's starting maps, made fresh for every run, and what a check can ask of a map. */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { handLaidMask } from "../../src/editor/handBlends";
import { validateScenario } from "../../src/editor/validate";
import { countSeams, kindKey } from "../../src/editor/heal";
import type { OpenedMap } from "../../src/editor/mapFile";
import type { TilesetId } from "../../src/data/tilesets";
import { startPlaces, type StartPlace } from "../../cli/src/balance";
import { writeNewMap } from "../../cli/src/create";
import { doodadArt } from "../../cli/src/doodadart";
import { loadMapInput, readInput } from "../../cli/src/files";
import { runGenerate } from "../../cli/src/generatecmd";
import { editMap, parseEdits } from "../../cli/src/mapedit";
import { openHost } from "../../cli/src/run";
import { listTerrain, needTileset, sceneryKind } from "../../cli/src/terrain";
import { checkTerrain, type Route } from "../../cli/src/terraincheck";
import { terrainView } from "../../cli/src/terrainview";

export const FIXTURES = "fixtures/maps";

/* ── Starting maps ── */

async function edit(path: string, edits: unknown[], starcraft?: string) {
  const input = await readInput(path);
  await editMap(input, await loadMapInput(input), parseEdits(edits), { starcraft });
}

/** 64 × 64 of Dirt with two starts. */
export async function flat(path: string, tileset: TilesetId = "jungle") {
  await writeNewMap(path, { width: 64, height: 64, tileset, name: "Eval", description: "", version: "broodwar", players: 2, layout: "ring" });
}

export async function lake(path: string, starcraft?: string, at = { x0: 22, y0: 22, x1: 42, y1: 42 }) {
  await flat(path);
  await edit(path, [{ op: "paint_terrain", terrain: "Water", tiles: at, shape: "ellipse", roughness: 0, seed: 3 }], starcraft);
}

export async function plateau(path: string, starcraft?: string, tileset: TilesetId = "jungle") {
  await flat(path, tileset);
  await edit(path, [{ op: "paint_terrain", terrain: "High Dirt", tiles: { x0: 20, y0: 16, x1: 44, y1: 40 }, shape: "ellipse", roughness: 0, seed: 3 }], starcraft);
}

export async function cliffs(path: string, starcraft?: string) {
  await plateau(path, starcraft, "badlands");
  await edit(path, [{ op: "place_doodad", doodad: "ramp", points: [{ x: 32, y: 30 }, { x: 32, y: 48 }] }], starcraft);
}

/** A winding river across, 6 tiles wide, splitting the two starts: not on a diagonal a bridge was drawn for. */
export async function river(path: string, starcraft?: string) {
  await flat(path);
  await edit(path, [{ op: "paint_terrain", terrain: "Water", shape: "path", width: 6, curve: true, roughness: 0, seed: 3,
    points: [{ x: 0, y: 28 }, { x: 20, y: 34 }, { x: 44, y: 30 }, { x: 64, y: 34 }] }], starcraft);
}

export async function trees(path: string, starcraft?: string) {
  await lake(path, starcraft);
  await edit(path, [{ op: "scatter_doodads", doodad: "trees", count: 30, seed: 5, decoration: { near: "Water", distance: 6 } }], starcraft);
}

export async function melee(path: string, starcraft?: string) {
  await runGenerate(path, { players: "4", size: "128x128", tileset: "jungle", seed: "7", starcraft }, "Eval");
}

/** A local map from fixtures/maps, never committed: null when this machine has none. */
export function fixture(name: string, path: string): boolean {
  const from = join(FIXTURES, name);
  if (!existsSync(from)) return false;
  copyFileSync(from, path);
  return true;
}

/** Maps with hand-laid Jungle terrain, on this machine only (a folder in SCMJS_BLEND_MAPS): community maps, never committed. */
const PALETTES = ["Random Jungle #4.scx", "Random Jungle #6.scx", "Random Jungle #10.scx", "Random Jungle #12.scm", "Jungle Custom Cliffs.scx"];
export function palettes(dir: string): boolean {
  const from = process.env.SCMJS_BLEND_MAPS ?? join(homedir(), "blend-maps", "sen", "falkoner", "Jungle");
  if (!PALETTES.every((name) => existsSync(join(from, name)))) return false;
  mkdirSync(join(dir, "palettes"), { recursive: true });
  for (const name of PALETTES) copyFileSync(join(from, name), join(dir, "palettes", name));
  return true;
}

/** The plateau with a ramp on its south side. */
export async function rampedPlateau(path: string, starcraft?: string) {
  await plateau(path, starcraft);
  await edit(path, [{ op: "place_doodad", doodad: "ramp", points: [{ x: 32, y: 30 }, { x: 32, y: 48 }] }], starcraft);
}

/* ── Reading a map for the checks ── */

export interface Doodad { id: number; kind: string | undefined; ramp: boolean; category: string | null; tileX: number; tileY: number; width: number; height: number; cx: number; cy: number }

export interface Probe {
  doc: OpenedMap;
  bytes: Uint8Array;
  width: number;
  height: number;
  /** The terrain grid: a letter per tile (`#` an edge, `*` a doodad's tile). */
  rows: string[];
  /** Terrain name → its letter, and the letters of high ground. */
  letter: Map<string, string>;
  high: Set<string>;
  /** A byte per tile: 1 where the ground was laid by hand. */
  handLaid: Uint8Array;
  seams: number;
  blank: number;
  errors: number;
  doodads: Doodad[];
  starts: StartPlace[];
  files: Parameters<typeof checkTerrain>[2];
  kinds: string[];
  png: Uint8Array;
}

export async function probe(path: string, starcraft?: string): Promise<Probe> {
  const input = await readInput(path);
  const doc = await loadMapInput(input);
  await needTileset(doc, starcraft);
  const terrain = await listTerrain(doc, path, { cell: 1, starcraft });
  const host = openHost(doc, "terrain eval");
  try {
    const { api } = host;
    const ts = api.tileset.raw()!.tileset;
    const scn = doc.scenario;
    const doodads = scn.doodads.map((d) => {
      const info = api.palette.doodadInfo(d.doodadId);
      const width = info?.width ?? 1, height = info?.height ?? 1;
      const tileX = Math.round(d.x / 32 - width / 2), tileY = Math.round(d.y / 32 - height / 2);
      return { id: d.doodadId, kind: sceneryKind(api, d.doodadId), ramp: info?.ramp ?? false, category: info?.category ?? null, tileX, tileY, width, height, cx: d.x / 32, cy: d.y / 32 };
    });
    const art = await doodadArt(api, new Set(scn.doodads.map((d) => d.doodadId)));
    const { png } = terrainView(doc, ts, { x0: 0, y0: 0, x1: scn.width, y1: scn.height }, "none", undefined, 1, undefined, art);
    return {
      doc, bytes: input.bytes, width: scn.width, height: scn.height, rows: terrain.grid.rows,
      letter: new Map(terrain.terrains.map((r) => [r.name, r.letter])),
      high: new Set(terrain.terrains.filter((r) => r.height > 0).map((r) => r.letter)),
      handLaid: handLaidMask(scn, ts), seams: countSeams(scn, ts), blank: scn.tiles.filter((t) => t === 0).length,
      errors: validateScenario(scn).filter((i) => i.level === "error").length,
      doodads, starts: startPlaces(doc), files: { tileset: ts, units: api.data.units(), speeds: null },
      kinds: Array.from(scn.tiles, (t) => kindKey(ts, t)), png,
    };
  } finally {
    host.dispose();
  }
}

/* ── Questions the checks ask ── */

export const at = (p: Probe, x: number, y: number) => p.rows[y]?.[x] ?? "";
export const letterOf = (p: Probe, name: string) => p.letter.get(name) ?? "\0";

/** Tiles of one letter, optionally inside a rectangle. */
export function tilesOf(p: Probe, l: string, r = { x0: 0, y0: 0, x1: p.width, y1: p.height }) {
  const out: { x: number; y: number }[] = [];
  for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) if (at(p, x, y) === l) out.push({ x, y });
  return out;
}

/** Distance in tiles from every tile to the nearest tile matching `is` (Chebyshev, by breadth first). */
export function distanceTo(p: Probe, is: (x: number, y: number) => boolean) {
  const d = new Int32Array(p.width * p.height).fill(-1);
  const queue: number[] = [];
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) if (is(x, y)) { d[y * p.width + x] = 0; queue.push(y * p.width + x); }
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i], x = c % p.width, y = Math.floor(c / p.width);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= p.width || ny >= p.height || d[ny * p.width + nx] >= 0) continue;
      d[ny * p.width + nx] = d[c] + 1;
      queue.push(ny * p.width + nx);
    }
  }
  return (x: number, y: number) => d[Math.max(0, Math.min(p.height - 1, Math.round(y))) * p.width + Math.max(0, Math.min(p.width - 1, Math.round(x)))];
}

/** The ground checks of the proposal tools, run on the before and after maps. */
export function ground(before: Probe, after: Probe, routes: Route[] = []) {
  return checkTerrain(before.doc.scenario, after.doc.scenario, after.files, routes, false);
}

export const sameBytes = (a: Probe, b: Probe) => a.bytes.length === b.bytes.length && a.bytes.every((v, i) => v === b.bytes[i]);
export const tileOfStart = (s: StartPlace) => ({ x: Math.floor(s.x / 32), y: Math.floor(s.y / 32) });

export function savePng(path: string, png: Uint8Array) { writeFileSync(path, png); }
export function readBytes(path: string) { return new Uint8Array(readFileSync(path)); }
