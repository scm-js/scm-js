/**
 * `scmjs map edit <map> --edits edits.json`: a list of changes to the map's objects — units placed, moved, changed
 * and removed, locations added, changed and removed, sprites, fog — applied as one step, or not at all. The list is
 * JSON, made for a program (an AI tool through `map_edit`, a script) rather than typed by hand.
 *
 * The changes go through the editor's own plugin host with no editor around it (`run.ts#openHost`): one
 * `api.document.edit`, the transaction a plugin gets, so a unit is placed and a location named exactly as a plugin
 * would do it. An edit that cannot be done throws inside the transaction, which takes back what the earlier edits
 * did; nothing is written, and the error names the edit by its place in the list (`edits[2]`).
 *
 * Units, locations, sprites and fog need nothing but the map. Terrain and doodads are the tileset's, and a unit's
 * size and the ground it may stand on are the game's tables', so a list with an edit of those kinds (`needsGame`)
 * has the host given the person's own copy of StarCraft first (`run.ts#giveHostGame`, `terrain.ts`); a list
 * without one is applied as before, with no copy looked for, and a position is taken as given.
 */
import { basename } from "node:path";
import { z } from "zod";
import { decorate, occupied, type DecorationReport } from "./decoration";
import type { Route } from "./terraincheck";
import { healMiss } from "../../src/editor/heal";
import { isomReport } from "../../src/editor/isom";
import { blendFit, blendWindow, clearPlace, cutBlends, rimSeams, type HandBlend } from "../../src/editor/handBlends";
import { cutLine } from "./blends";
import { tilesetIndex } from "../../src/formats/chk/scenario";
import type { Tileset } from "../../src/formats/tileset/decode";
import type { OpenedMap } from "../../src/editor/mapFile";
import type { DoodadRecord, SpriteRecord, UnitRecord } from "../../src/formats/chk/sections/objects";
import { unitName } from "../../src/data/units";
import { diffMaps, printDiff, summarizeDiff, type MapDiff } from "./diff";
import { outputFormat, writeBack, type Written } from "./exchange";
import { loadMapInput, toStdout, STDIO, type Input } from "./files";
import { t } from "./i18n";
import { areaRect, locationIndex, nameOf, playerLabel, TILE, tileRect, UNIT_STATES, unitsWhere, unitType, within, type PixelRect, type TileRect } from "./objects";
import { noHostGame, openHost, type EditTransaction, type HostGame, type PluginApi } from "./run";
import { doodadsOf, groundFor, isBridge, nearestFit, needTileset, placeOneDoodad, scatterDoodads, sceneryGroup, seeded, shapeBridgeChannel, SHAPES, naturalRoughness, strokeDiamonds, SYMMETRIES, terrainExtent, terrainOf, whyNotHere, type PlacedDoodad } from "./terrain";
import { CliError, dot, mark, num, pc, size } from "./ui";

/* ── The list's shape ───────────────────────────────────────── */

const upTo = (most: number) => z.number().int().min(0).max(most);
/** A pixel or a tile on the largest map (256 tiles of 32 pixels). */
const pixel = upTo(256 * 32), tile = upTo(256);
const player = z.number().int().min(1).max(12);
const unitRef = z.union([z.string().min(1), upTo(0xffff)]);
const locationRef = z.union([z.string().min(1), z.number().int().min(1).max(255)]);
const rect = z.strictObject({ left: pixel, top: pixel, right: pixel, bottom: pixel });
const tiles = z.strictObject({ x0: tile, y0: tile, x1: tile, y1: tile });
const area = { rect: rect.optional(), tiles: tiles.optional(), location: locationRef.optional() };
const at = { x: pixel.optional(), y: pixel.optional(), tileX: tile.optional(), tileY: tile.optional() };
const percent = upTo(100).optional();
const properties = {
  hitPoints: percent, shields: percent, energy: percent, resources: upTo(0xffffffff).optional(), hangar: upTo(0xffff).optional(),
  cloaked: z.boolean().optional(), burrowed: z.boolean().optional(), lifted: z.boolean().optional(), hallucinated: z.boolean().optional(), invincible: z.boolean().optional(),
};
const indices = z.array(upTo(0xffff)).min(1).optional();
const terrainRef = z.union([z.string().min(1), upTo(0xffff)]);
const doodadRef = z.union([z.string().min(1), upTo(0xffff)]);
const share = z.number().min(0).max(1);
const decoration = z.strictObject({
  ground: terrainRef.optional().describe("Terrain under the entire footprint."),
  near: terrainRef.optional().describe("Terrain to stay beside, e.g. Water."),
  distance: z.number().int().min(1).max(32).optional().describe("Max tiles to near, default 6."),
  clusters: z.number().int().min(1).max(64).optional().describe("Default about one per five objects."),
  spacing: upTo(12).optional().describe("Gap in tiles, default 1."),
  routeBuffer: z.number().int().min(1).max(12).optional().describe("Clear tiles around walks, default 2."),
}).optional().describe("Cluster and protect pins, starts, bases and walks.");
const width = z.number().min(2).max(128).optional();
export const tilePoint = z.strictObject({ x: tile, y: tile });
const points = z.array(tilePoint.extend({ width })).min(2).max(64).optional();
const brush = { points, width, curve: z.boolean().optional(), roughness: z.number().min(0).max(8).optional() };
const seed = upTo(0xffffffff).optional();
const whichUnits = { indices, where: z.strictObject({ unit: unitRef.optional(), player: player.optional(), ...area }).optional() };

/** The fields of each kind of edit, by its `op`. */
const OPS = {
  place_unit: { unit: unitRef, player, ...at, ...properties, snap: z.boolean().optional(), check: z.boolean().optional() },
  move_units: { ...whichUnits, ...at, dx: z.number().int().optional(), dy: z.number().int().optional() },
  update_units: { ...whichUnits, player: player.optional(), ...properties },
  remove_units: { ...whichUnits },
  add_location: { name: z.string().min(1), rect: rect.optional(), tiles: tiles.optional() },
  edit_location: { location: locationRef, name: z.string().min(1).optional(), rect: rect.optional(), tiles: tiles.optional() },
  remove_locations: { locations: z.array(locationRef).min(1) },
  place_sprite: { sprite: upTo(516).optional(), unit: unitRef.optional(), player: player.optional(), ...at, flipped: z.boolean().optional(), disabled: z.boolean().optional() },
  remove_sprites: { indices, where: z.strictObject({ sprite: upTo(0xffff).optional(), unit: unitRef.optional(), player: player.optional(), ...area }).optional() },
  set_fog: { players: z.array(z.number().int().min(1).max(8)).min(1), mode: z.enum(["fog", "clear"]), ...area },
  heal_terrain: { ...area, strategy: z.enum(["multi", "single", "context"]).optional(), handLaid: z.boolean().optional() },
  pin_terrain: { ...area, on: z.boolean().optional(), handLaid: z.boolean().optional() },
  paint_terrain: { terrain: terrainRef, ...area, shape: z.enum(SHAPES).optional(), cover: share.optional(), grain: z.number().int().min(2).max(64).optional(), seed, symmetry: z.enum(SYMMETRIES).optional(), ...brush },
  place_doodad: { doodad: doodadRef, tileX: tile.optional(), tileY: tile.optional(), points: z.array(tilePoint).length(2).optional(), within: z.number().int().min(0).max(32).optional(), force: z.boolean().optional(), seed },
  scatter_doodads: { doodad: doodadRef, ...area, decoration, count: z.number().int().min(1).max(2000).optional(), density: share.optional(), seed },
  remove_doodads: { indices, where: z.strictObject({ doodad: doodadRef.optional(), ...area }).optional() },
  stamp_blend: { blend: z.string().min(1).optional(), from: z.string().min(1).optional(), tiles: tiles.optional(), whole: z.boolean().optional(), tileX: tile, tileY: tile, pin: z.boolean().optional() },
} as const;

/** The kinds of edit that read the game's files: the tileset for terrain and doodads. */
export const TERRAIN_OPS = ["heal_terrain", "pin_terrain", "paint_terrain", "place_doodad", "scatter_doodads", "remove_doodads", "stamp_blend"] as const;
const GAME_OPS = new Set<string>(TERRAIN_OPS);

/** Whether a list has an edit that needs the person's copy of the game: terrain, doodads, a unit snapped or checked. */
export const needsGame = (edits: readonly MapEdit[]) => edits.some((e) => (e.op === "pin_terrain" ? e.handLaid : GAME_OPS.has(e.op)) || (e.op === "place_unit" && (e.snap === true || e.check === true)));

export const EDIT_OPS = Object.keys(OPS) as (keyof typeof OPS)[];

/** The words for an `op` that is none of the kinds: they say why doodads are not among them. */
const NOT_AN_OP = `\`op\` is one of ${EDIT_OPS.join(", ")}`;

const fields = (keys: readonly string[]) => keys.map((k) => `\`${k}\``).join(", ");
/** An edit of one kind: its fields and no others, a stray one named with those it takes. */
const editOf = <K extends keyof typeof OPS>(op: K) => z.strictObject({ op: z.literal(op), ...OPS[op] }, {
  error: (issue) => (issue.code === "unrecognized_keys" ? `${fields(issue.keys)} ${issue.keys.length === 1 ? "is not a field" : "are not fields"} of ${op}: it takes ${fields(Object.keys(OPS[op]))}` : undefined),
});

/** One edit: the fields of its kind and no others. */
export const EDIT = z.discriminatedUnion("op", [
  editOf("place_unit"), editOf("move_units"), editOf("update_units"), editOf("remove_units"),
  editOf("add_location"), editOf("edit_location"), editOf("remove_locations"),
  editOf("place_sprite"), editOf("remove_sprites"), editOf("set_fog"),
  editOf("heal_terrain"), editOf("pin_terrain"), editOf("paint_terrain"), editOf("place_doodad").superRefine((e, ctx) => {
    if (e.points && e.tileX === undefined && e.tileY === undefined) return;
    for (const key of ["tileX", "tileY"] as const) if (e[key] === undefined) ctx.addIssue({ code: "custom", path: [key], message: t("Give tileX and tileY or two ramp endpoints.") });
  }), editOf("scatter_doodads"), editOf("remove_doodads"),
  editOf("stamp_blend").superRefine((e, ctx) => {
    // `tiles` is the part of the `from` map to take: an area of another map, where every other edit's is of this one.
    const named = e.blend !== undefined, taken = e.from !== undefined && e.tiles !== undefined;
    if (named ? e.from !== undefined || e.tiles !== undefined || e.whole !== undefined : !taken) ctx.addIssue({ code: "custom", path: ["blend"], message: t("Give a blend's id, or `from` with the `tiles` of that map to take, one of the two.") });
  }),
], { error: () => NOT_AN_OP });

export type MapEdit = z.infer<typeof EDIT>;
/** A map blends are taken from and contextual healing learns from: the name it was given by, and its scenario. */
export interface BlendSource { name: string; scenario: OpenedMap["scenario"] }
export type TerrainSamples = readonly BlendSource[];

/**
 * An edit as an AI tool is shown it (`map_edit`'s argument): one object holding every field any kind takes, each
 * once. The kinds as a `oneOf` of ten objects made 11 KB of schema, most of it `rect`, `tiles` and `where` again
 * and again; this is 3 KB, and a schema without `oneOf` is one every client reads. Which fields a kind takes is in
 * the tool's description, and `parseEdits` holds each edit to its kind's.
 */
export const EDIT_ARGUMENT = z.strictObject({
  op: z.enum(EDIT_OPS, { error: () => NOT_AN_OP }),
  unit: unitRef.optional().describe("a unit type: its name, or its units.dat id"),
  player: player.optional().describe("1 to 12; 12 is neutral"),
  x: pixel.optional().describe("a position in pixels, with y"), y: pixel.optional(),
  tileX: tile.optional().describe("a position as a tile (its centre), with tileY, in place of x and y"), tileY: tile.optional(),
  dx: z.number().int().optional().describe("move_units: pixels to move by, with dy"), dy: z.number().int().optional(),
  indices: indices.describe("units (or sprites, or doodads) by index, counted before this call"),
  where: z.strictObject({ unit: unitRef.optional(), sprite: upTo(0xffff).optional(), doodad: doodadRef.optional(), player: player.optional(), ...area }).optional().describe("units (or sprites, or doodads) that are all of these, in place of indices"),
  name: z.string().min(1).optional().describe("a location's name"),
  location: locationRef.optional().describe("a location: its name, or its number"),
  locations: z.array(locationRef).min(1).optional(),
  rect: rect.optional().describe("an area in pixels; right and bottom are just outside it"),
  tiles: tiles.optional().describe("an area in tiles; x1 and y1 are just outside it"),
  sprite: upTo(516).optional().describe("a sprites.dat id"),
  flipped: z.boolean().optional(), disabled: z.boolean().optional(),
  players: z.array(z.number().int().min(1).max(8)).min(1).optional().describe("set_fog: whose fog, 1 to 8"),
  mode: z.enum(["fog", "clear"]).optional(),
  hitPoints: percent.describe("percent"), shields: percent, energy: percent, resources: upTo(0xffffffff).optional(), hangar: upTo(0xffff).optional(),
  cloaked: z.boolean().optional(), burrowed: z.boolean().optional(), lifted: z.boolean().optional(), hallucinated: z.boolean().optional(), invincible: z.boolean().optional(),
  snap: z.boolean().optional().describe("place_unit: put a building on the building grid"), check: z.boolean().optional().describe("place_unit: refuse a position the editor would refuse"),
  strategy: OPS.heal_terrain.strategy.describe("single edits individual tiles. multi (default) also tries 2×2 patches. context favours nearby joins."),
  on: z.boolean().optional().describe("pin_terrain: false to unpin"),
  handLaid: z.boolean().optional().describe("pin_terrain: only tiles the isometric lattice cannot reproduce. heal_terrain: true to heal those too (spared by default, always with context)"),
  terrain: terrainRef.optional().describe("a terrain of the tileset: its name, or its id as map_terrain lists it"),
  ...brush, shape: z.enum(SHAPES).optional(), cover: share.optional().describe("paint_terrain: the share of the area to paint, in patches"), grain: z.number().int().min(2).max(64).optional().describe("the size of a patch, about, in tiles"),
  seed: seed.describe("repeatable tile variations, patches and scatter (default 1 for painting)"), symmetry: z.enum(SYMMETRIES).optional(),
  doodad: doodadRef.optional().describe("Id, name, category or ramp. Scatter also accepts vegetation, trees, bushes and rocks."),
  within: z.number().int().min(0).max(32).optional().describe("place_doodad: tiles to look around for a place it fits"), force: z.boolean().optional(),
  decoration, count: z.number().int().min(1).max(2000).optional(), density: share.optional().describe("Coverage fraction, over eligible sites for decoration."),
  // stamp_blend's own; the kind's schema (OPS) holds them to a non-empty text.
  blend: z.string().optional(), from: z.string().optional(), whole: z.boolean().optional(), pin: z.boolean().optional(),
}, { error: (issue) => (issue.code === "unrecognized_keys" ? `${fields(issue.keys)} ${issue.keys.length === 1 ? "is not a field" : "are not fields"} of an edit` : undefined) });

/** How an edit is named: its place in the list, from 0, as JSON counts. */
const place = (i: number) => `edits[${i}]`;

/**
 * The edits a JSON value holds: a list, or an object with the list as `edits` (the `map_edit` tool's argument, so
 * one file serves both). The first entry that is not an edit is refused with its place and what is wrong with it.
 */
export function parseEdits(value: unknown): MapEdit[] {
  const list = Array.isArray(value) ? value : value && typeof value === "object" && Array.isArray((value as { edits?: unknown }).edits) ? (value as { edits: unknown[] }).edits : null;
  const hint = t("A list such as [{ \"op\": \"place_unit\", \"unit\": \"Terran Marine\", \"player\": 1, \"x\": 400, \"y\": 1600 }]; scmjs map edit --help lists the kinds.");
  if (!list) throw new CliError(t("The edits are a JSON list, or an object with the list as \"edits\""), hint, 2);
  if (!list.length) throw new CliError(t("The list of edits is empty"), hint, 2);
  return list.map((entry, i) => {
    const r = EDIT.safeParse(entry);
    if (r.success) return r.data;
    const op = entry && typeof entry === "object" && typeof (entry as { op?: unknown }).op === "string" ? ` (${(entry as { op: string }).op})` : "";
    const said = r.error.issues.map((issue) => {
      const message = issue.message.replace(/^Invalid input: /, "");
      const path = issue.path.map((p, k) => (typeof p === "number" ? `[${p}]` : `${k ? "." : ""}${String(p)}`)).join("");
      return path && path !== "op" ? `\`${path}\`: ${message}` : message;
    });
    throw new CliError(`${place(i)}${op}: ${said.join("; ")}`, t("Nothing was changed."), 2);
  });
}

/* ── What each edit did ─────────────────────────────────────── */

interface Box { left: number; top: number; right: number; bottom: number }
interface LocationNamed { number: number; index: number; name: string }

/**
 * What an edit did. An `index` is the record's place in the map as it is written (null when a later edit of the same
 * list removed it); a `number` is a location's, as triggers count it.
 */
export type EditResult =
  | { op: "place_unit"; unit: string; player: number; x: number; y: number; index: number | null }
  | { op: "move_units" | "update_units" | "remove_units" | "remove_sprites"; matched: number; changed: number }
  | ({ op: "add_location" } & LocationNamed & Box)
  | ({ op: "edit_location"; changed: boolean } & LocationNamed & Box)
  | { op: "remove_locations"; removed: LocationNamed[] }
  | { op: "place_sprite"; kind: "pure" | "unit"; sprite: string; player: number; x: number; y: number; index: number | null }
  | { op: "set_fog"; mode: "fog" | "clear"; players: number[]; tiles: number }
  | { op: "heal_terrain"; strategy: "multi" | "single" | "context"; context?: ReturnType<EditTransaction["healPatches"]>["context"]; tiles: number; before: number; after: number; pinned: number; handLaidSkipped: number | null; patches: number; extraSeamsRemoved: number; why?: "pinned" | "none" | "doodad" | "noMatch" | "handLaid" }
  | { op: "pin_terrain"; on: boolean; tiles: number; total: number }
  | { op: "paint_terrain"; terrain: string; id: number; diamonds: number; refused: number; tiles: number; kept: number; blank: number; extent: Extent | null }
  | ({ op: "place_doodad"; index: number | null; reshaped?: TileRect } & PlacedDoodad)
  | { op: "scatter_doodads"; asked: number | null; decoration?: DecorationReport; placed: (PlacedDoodad & { index: number | null })[] }
  | { op: "remove_doodads"; matched: number; changed: number }
  | {
    op: "stamp_blend"; blend: string; from: string; tileX: number; tileY: number; cols: number; rows: number;
    /** Tiles the blend lays, those of them that changed, and those nothing walks on. */
    cells: number; tiles: number; blocked: number;
    /** Its joins with the ground around, those that show before and after that ground was healed (`healed` tiles of it). */
    joins: number; rimSeams: { before: number; after: number }; healed: number; pinned: number;
    /** The plain terrain the blend sits on best, and the terrain here. */
    ground: { blend: string | null; here: string | null };
    /** It shows many joins on its own best ground too: a piece cut out of something larger. */
    fragment: boolean;
    /** The sides already sliced in the map it came from: a straight edge there unless something covers it. */
    cut: HandBlend["cut"];
    /**
     * Set when it landed on a cliff, a shore or another blend (`covers` tiles of it), or stands against one with
     * joins that show (`against` tiles); `clear` is the nearest place all plain ground of the kind it sits on.
     */
    collision: { covers: number; against: number; clear: { tileX: number; tileY: number } | null } | null;
  };

/** Where a painted terrain ended up: its bounds and its widest run across and down, in tiles. */
type Extent = { x0: number; y0: number; x1: number; y1: number; across: number; down: number };

export interface MapEditOutcome {
  /** One result an edit, in the list's order. */
  edits: EditResult[];
  /** Whether the map is different for them. */
  modified: boolean;
  /** The change as `map diff` sees it, when there is one. */
  diff: MapDiff | null;
  /** The copy of the game the terrain and doodad edits were laid with; null for a list that needed none. */
  game: HostGame | null;
  written: Written | null;
}

export interface EditOptions {
  /** Maps of the same tileset that `stamp_blend` takes blends from. */
  blendFrom?: TerrainSamples;
  /** Where the map goes; null writes over the input. */
  out?: string | null;
  /** Apply the edits in memory, say what they change and write nothing. */
  dryRun?: boolean;
  /** The folder of the copy of the game to lay terrain and doodads with; the first in the usual places without it. */
  starcraft?: string;
}

/** An edit that cannot be done: the list stops there and nothing is written. */
class Refused extends Error {}
const refuse = (message: string): never => { throw new Refused(message); };

type Tracked = "unit" | "sprite" | "doodad";
/** The words for an index that names nothing, by what it was to name. */
const NONE: Record<Tracked, (index: number) => string> = {
  unit: (index) => t("there is no unit {index}: the map has no units", { index }),
  sprite: (index) => t("there is no sprite {index}: the map has no sprites", { index }),
  doodad: (index) => t("there is no doodad {index}: the map has no doodads", { index }),
};
const PAST: Record<Tracked, (index: number, last: number) => string> = {
  unit: (index, last) => t("there is no unit {index}: the map's units are 0 to {last}", { index, last }),
  sprite: (index, last) => t("there is no sprite {index}: the map's sprites are 0 to {last}", { index, last }),
  doodad: (index, last) => t("there is no doodad {index}: the map's doodads are 0 to {last}", { index, last }),
};
const GONE: Record<Tracked, (index: number, edit: string) => string> = {
  unit: (index, edit) => t("unit {index} was removed by {edit}", { index, edit }),
  sprite: (index, edit) => t("sprite {index} was removed by {edit}", { index, edit }),
  doodad: (index, edit) => t("doodad {index} was removed by {edit}", { index, edit }),
};

/**
 * Which record is which while the list is applied. An index a caller gives is the record's place before the call, so
 * a removal earlier in the list does not shift what the later edits point at; the place a new record ends up in is
 * known only when the whole list is done.
 */
class Tracker<T extends object> {
  private readonly tags = new WeakMap<T, { was: number | null; placed: { index: number | null } | null }>();
  private readonly gone = new Map<number, number>();
  private readonly count: number;
  private readonly list: () => readonly T[];
  private readonly what: Tracked;
  constructor(list: () => readonly T[], what: Tracked) {
    this.list = list;
    this.what = what;
    const now = list();
    this.count = now.length;
    now.forEach((r, i) => this.tags.set(r, { was: i, placed: null }));
  }
  /** Where the records at these indices (as the map had them before the call) are now. */
  pick(indices: readonly number[]): number[] {
    const now = new Map<number, number>();
    this.list().forEach((r, i) => { const was = this.tags.get(r)?.was; if (was !== null && was !== undefined) now.set(was, i); });
    return [...new Set(indices)].map((was) => {
      if (was >= this.count) refuse(this.count === 0 ? NONE[this.what](was) : PAST[this.what](was, this.count - 1));
      const at = now.get(was);
      if (at === undefined) refuse(GONE[this.what](was, place(this.gone.get(was) ?? 0)));
      return at!;
    });
  }
  /** The record now at `index` was placed by an edit, whose result takes its final index. */
  placed(index: number, result: { index: number | null }): void { this.tags.set(this.list()[index], { was: null, placed: result }); }
  /** A change that replaces the records at `indices` in place (an update makes a new record): the tags go with them. */
  carry<R>(indices: readonly number[], change: () => R): R {
    const before = indices.map((i) => this.list()[i]);
    const r = change();
    indices.forEach((i, k) => { const tag = this.tags.get(before[k]); const now = this.list()[i]; if (tag && now && now !== before[k]) this.tags.set(now, tag); });
    return r;
  }
  /** Records at `indices` are about to go, by the edit at `edit`. */
  removing(indices: readonly number[], edit: number): void {
    for (const i of indices) { const was = this.tags.get(this.list()[i])?.was; if (was !== null && was !== undefined) this.gone.set(was, edit); }
  }
  /** The list is done: each placed record's result takes the index it has now. */
  settle(): void { this.list().forEach((r, i) => { const tag = this.tags.get(r); if (tag?.placed) tag.placed.index = i; }); }
}

/* ── Applying ───────────────────────────────────────────────── */

type Position = { x?: number; y?: number; tileX?: number; tileY?: number };
type Properties = { hitPoints?: number; shields?: number; energy?: number; resources?: number; hangar?: number; cloaked?: boolean; burrowed?: boolean; lifted?: boolean; hallucinated?: boolean; invincible?: boolean };

/** A position in pixels: `x` and `y`, or the centre of the tile `tileX`, `tileY`; null when neither was given. */
function pointOf(e: Position, tx: EditTransaction): { x: number; y: number } | null {
  const pixels = e.x !== undefined || e.y !== undefined, tile = e.tileX !== undefined || e.tileY !== undefined;
  if (!pixels && !tile) return null;
  if (pixels && tile) refuse(t("a position is `x` and `y` (pixels) or `tileX` and `tileY`, not both"));
  if (pixels ? e.x === undefined || e.y === undefined : e.tileX === undefined || e.tileY === undefined) refuse(pixels ? t("`x` and `y` go together") : t("`tileX` and `tileY` go together"));
  const p = pixels ? { x: e.x!, y: e.y! } : { x: e.tileX! * TILE + TILE / 2, y: e.tileY! * TILE + TILE / 2 };
  if (p.x >= tx.width * TILE || p.y >= tx.height * TILE) {
    refuse(pixels ? t("{x},{y} is off the map, which is {w} × {h} pixels", { x: e.x!, y: e.y!, w: tx.width * TILE, h: tx.height * TILE }) : t("tile {x},{y} is off the map, which is {w} × {h} tiles", { x: e.tileX!, y: e.tileY!, w: tx.width, h: tx.height }));
  }
  return p;
}

/** The record fields an edit's properties set, with the bits that say each is set; null when it gives none. */
function propertiesOf(e: Properties, consts: PluginApi["consts"]): ((rec: UnitRecord) => Partial<UnitRecord>) | null {
  const { used, state, valid } = consts.unit;
  const bits = { cloaked: [state.Cloaked, valid.Cloak], burrowed: [state.Burrowed, valid.Burrow], lifted: [state.InTransit, valid.InTransit], hallucinated: [state.Hallucinated, valid.Hallucinated], invincible: [state.Invincible, valid.Invincible] } as const;
  const given = e.hitPoints !== undefined || e.shields !== undefined || e.energy !== undefined || e.resources !== undefined || e.hangar !== undefined || UNIT_STATES.some(([word]) => e[word] !== undefined);
  if (!given) return null;
  return (rec) => {
    const patch: Partial<UnitRecord> = {};
    let validStates = rec.validStates, stateFlags = rec.stateFlags, validProperties = rec.validProperties;
    if (e.hitPoints !== undefined) { patch.hitPointsPercent = e.hitPoints; validStates |= used.HitPoints; }
    if (e.shields !== undefined) { patch.shieldPercent = e.shields; validStates |= used.Shields; }
    if (e.energy !== undefined) { patch.energyPercent = e.energy; validStates |= used.Energy; }
    if (e.resources !== undefined) { patch.resourceAmount = e.resources; validStates |= used.Resources; }
    if (e.hangar !== undefined) { patch.hangarUnits = e.hangar; validStates |= used.Hangar; }
    for (const [word] of UNIT_STATES) {
      const on = e[word];
      if (on === undefined) continue;
      const [stateBit, validBit] = bits[word];
      stateFlags = on ? stateFlags | stateBit : stateFlags & ~stateBit;
      validProperties |= validBit;
      validStates |= used.State;
    }
    return { ...patch, validStates, stateFlags, validProperties };
  };
}

/** The area an edit names, in pixels: `rect`, `tiles` or a `location`; null when it names none. */
function boxOf(tx: EditTransaction, e: { rect?: PixelRect; tiles?: { x0: number; y0: number; x1: number; y1: number }; location?: string | number }): PixelRect | null {
  return areaRect(tx.scenario as OpenedMap["scenario"], e);
}

const named = (tx: EditTransaction, index: number): LocationNamed & Box => {
  const scn = tx.scenario as OpenedMap["scenario"];
  const l = scn.locations[index];
  return { number: index + 1, index, name: nameOf(scn, index), left: l.left, top: l.top, right: l.right, bottom: l.bottom };
};

/**
 * The likely hand-laid tiles, which a heal leaves alone: null when the map cannot tell them apart. That is without
 * ISOM, with a stale one, or with one that describes less than half the ground (another editor's map, a wiped
 * lattice), where "hand-laid" would mean everything. On the 16 Blizzard maps measured, sparing them left every
 * heal's result the same; only Zoo Keeper has any (250 tiles).
 */
function handLaidGround(api: PluginApi, scn: OpenedMap["scenario"]): Set<number> | null {
  const ts = api.tileset.raw()?.tileset;
  if (!ts || !api.terrain.hasIsom() || isomReport(scn, ts)?.stale !== false) return null;
  const all = api.terrain.handLaid();
  return all.length * 2 > scn.tiles.length ? null : new Set(all);
}

/** The maps a `stamp_blend` may take from: those given, of the map's own tileset. */
function blendSources(references: TerrainSamples, scn: OpenedMap["scenario"]): TerrainSamples {
  if (!references.length) refuse(t("stamp_blend takes its blend from another map: name the maps with blendFrom (--blend-from)"));
  const same = references.filter((r) => tilesetIndex(r.scenario) === tilesetIndex(scn));
  if (!same.length) refuse(t("none of the blendFrom maps has this map's tileset"));
  return same;
}

const cuts = new WeakMap<object, HandBlend[]>();
/** The blend an edit names: by its id among the sources' blends, or a part of one source. */
function blendOf(sources: TerrainSamples, ts: Tileset, e: { blend?: string; from?: string; tiles?: { x0: number; y0: number; x1: number; y1: number }; whole?: boolean }): { blend: HandBlend; from: string } {
  if (e.blend !== undefined) {
    for (const source of sources) {
      let blends = cuts.get(source.scenario);
      if (!blends) cuts.set(source.scenario, blends = cutBlends(source.scenario, ts).blends);
      const blend = blends.find((b) => b.id === e.blend);
      if (blend) return { blend, from: source.name };
    }
    return refuse(t("no blend {id} in the blendFrom maps: map_terrain_blends (scmjs map blends) lists them", { id: e.blend }));
  }
  const wanted = e.from!.toLowerCase();
  const source = sources.find((s) => s.name.toLowerCase() === wanted) ?? sources.find((s) => basename(s.name).toLowerCase() === basename(wanted));
  if (!source) return refuse(t("{name} is not one of the blendFrom maps of this tileset: {list}", { name: e.from!, list: sources.map((s) => basename(s.name)).join(", ") }));
  const blend = blendWindow(source.scenario, ts, e.tiles!, e.whole);
  if (!blend) return refuse(e.whole ? t("those tiles of {name} are empty", { name: basename(source.name) }) : t("none of those tiles of {name} is hand-laid: `whole` takes every one", { name: basename(source.name) }));
  return { blend, from: source.name };
}

/** Apply the list inside one transaction; a `Refused` (or the editor's own error) leaves at the edit that threw it. */
function applyEdits(api: PluginApi, tx: EditTransaction, edits: readonly MapEdit[], at: (i: number) => void, game: HostGame | null = null, references: TerrainSamples = [], routes: Route[] = [], stamped: Set<number> = new Set()): EditResult[] {
  const scn = tx.scenario as OpenedMap["scenario"];
  const units = new Tracker<UnitRecord>(() => scn.units, "unit");
  const sprites = new Tracker<SpriteRecord>(() => scn.sprites, "sprite");
  const doodads = new Tracker<DoodadRecord>(() => scn.doodads, "doodad");
  // The chance in the list's doodads: one run of numbers for the whole list, so that two edits asking for any doodad
  // of a category need not get the same one, and the same list gives the same map. An edit with a `seed` has its own.
  const chance = seeded(1);
  const chanceOf = (seed: number | undefined) => (seed === undefined ? chance : seeded(seed));
  /** A placed doodad's result takes its final index when the list is done, as a placed unit's does. */
  const doodadPlaced = <R extends { index: number | null }>(index: number, result: R): R => { doodads.placed(index, result); result.index = null; return result; };
  const anywhere = api.consts.location.anywhere;
  const results: EditResult[] = [];

  /** The units an edit points at, as they stand now: by index (before the call) or by what they are. */
  const unitsOf = (e: { indices?: number[]; where?: Parameters<typeof unitsWhere>[1] }): number[] => {
    if ((e.indices === undefined) === (e.where === undefined)) refuse(t("name the units with `indices` or with `where`, one of the two"));
    if (e.indices) return units.pick(e.indices);
    if (!Object.keys(e.where!).length) refuse(t("an empty `where` is every unit on the map: give it a unit type, a player or an area"));
    return unitsWhere(scn, e.where!);
  };
  /** A location an edit may change: one in use that is not Anywhere. */
  const ownLocation = (ref: string | number): number => {
    const index = locationIndex(scn, ref);
    if (index === anywhere) refuse(t("Anywhere covers the whole map and cannot be changed or removed"));
    return index;
  };
  /** A name no other location has, so that the name goes on meaning one location. */
  const freeName = (name: string, except = -1) => {
    const other = scn.locations.findIndex((l, i) => i !== except && (l.nameIndex !== 0 || l.left !== l.right || l.top !== l.bottom) && nameOf(scn, i).toLowerCase() === name.toLowerCase());
    if (other >= 0) refuse(t("location {n} is already called \"{name}\"", { n: other + 1, name: nameOf(scn, other) }));
  };

  edits.forEach((e, i) => {
    at(i);
    switch (e.op) {
      case "place_unit": {
        const id = unitType(e.unit);
        const p = pointOf(e, tx) ?? refuse(t("say where: `x` and `y` (pixels), or `tileX` and `tileY`"));
        if ((e.snap || e.check) && !game?.units) refuse(t("`snap` and `check` read the game's unit tables, and {copy} has none to read", { copy: game?.label ?? t("this copy") }));
        // A building on the building grid: where the editor's own placement puts it (its box on whole tiles).
        if (e.snap && api.palette.unitSize(id).building) {
          const probe = tx.placeUnit(id, e.player - 1, p.x, p.y);
          p.x = scn.units[probe].x;
          p.y = scn.units[probe].y;
          tx.removeUnits([probe]);
        }
        if (e.check) {
          const verdict = api.query.placement(id, p.x, p.y);
          if (verdict?.problem) refuse(t("{unit} cannot go at {x},{y}: {reason}", { unit: unitName(id), x: p.x, y: p.y, reason: verdict.reason ?? verdict.problem }));
        }
        const rec = tx.makeUnit(id, e.player - 1, p.x, p.y);
        Object.assign(rec, propertiesOf(e, api.consts)?.(rec));
        const [index] = tx.addUnits([rec]);
        const result: EditResult = { op: e.op, unit: unitName(id), player: e.player, x: p.x, y: p.y, index: null };
        units.placed(index, result);
        results.push(result);
        break;
      }
      case "move_units": {
        const which = unitsOf(e);
        const to = pointOf(e, tx);
        const by = e.dx !== undefined || e.dy !== undefined;
        if ((to !== null) === by) refuse(to ? t("a move is to a position (`x` and `y`, or `tileX` and `tileY`) or by `dx` and `dy`, not both") : t("say where to: `x` and `y`, `tileX` and `tileY`, or `dx` and `dy` to move by"));
        if (to && which.length > 1) refuse(t("{n} units match, and a position is for one: move several by `dx` and `dy`", { n: which.length }));
        const dx = e.dx ?? 0, dy = e.dy ?? 0;
        for (const k of which) {
          const u = scn.units[k];
          if (!to && (u.x + dx < 0 || u.y + dy < 0 || u.x + dx >= tx.width * TILE || u.y + dy >= tx.height * TILE)) refuse(t("{unit} at {x},{y} would leave the map", { unit: unitName(u.unitId), x: u.x, y: u.y }));
        }
        const changed = units.carry(which, () => tx.updateUnits(which, (u) => (to ? to : { x: u.x + dx, y: u.y + dy })));
        results.push({ op: e.op, matched: which.length, changed });
        break;
      }
      case "update_units": {
        const which = unitsOf(e);
        const set = propertiesOf(e, api.consts);
        if (!set && e.player === undefined) refuse(t("nothing to change: give `player`, `hitPoints`, `shields`, `energy`, `resources`, `hangar` or a state"));
        const changed = units.carry(which, () => tx.updateUnits(which, (u) => ({ ...(e.player === undefined ? {} : { owner: e.player - 1 }), ...set?.(u) })));
        results.push({ op: e.op, matched: which.length, changed });
        break;
      }
      case "remove_units": {
        const which = unitsOf(e);
        units.removing(which, i);
        results.push({ op: e.op, matched: which.length, changed: tx.removeUnits(which) });
        break;
      }
      case "add_location": {
        const box = boxOf(tx, { rect: e.rect, tiles: e.tiles }) ?? refuse(t("say where: `rect` (pixels) or `tiles`"));
        freeName(e.name);
        const index = tx.addLocation(box, e.name);
        if (index < 0) refuse(t("the map's location table is full ({n} locations)", { n: scn.locations.length - 1 }));
        results.push({ op: e.op, ...named(tx, index) });
        break;
      }
      case "edit_location": {
        const index = ownLocation(e.location);
        const box = boxOf(tx, { rect: e.rect, tiles: e.tiles });
        if (!box && e.name === undefined) refuse(t("nothing to change: give `name`, `rect` or `tiles`"));
        if (e.name !== undefined) freeName(e.name, index);
        const changed = tx.editLocation(index, { ...(e.name === undefined ? {} : { name: e.name }), ...box });
        results.push({ op: e.op, changed, ...named(tx, index) });
        break;
      }
      case "remove_locations": {
        const which = [...new Set(e.locations.map(ownLocation))];
        const removed = which.map((index) => { const { number, name } = named(tx, index); return { number, index, name }; });
        tx.removeLocations(which);
        results.push({ op: e.op, removed });
        break;
      }
      case "place_sprite": {
        if ((e.sprite === undefined) === (e.unit === undefined)) refuse(t("give `sprite` (a sprites.dat id) or `unit` (a unit drawn as a sprite), one of the two"));
        const kind = e.unit === undefined ? "pure" : "unit";
        const id = e.unit === undefined ? e.sprite! : unitType(e.unit);
        if (kind === "pure" && e.disabled !== undefined) refuse(t("`disabled` is for a unit sprite"));
        const p = pointOf(e, tx) ?? refuse(t("say where: `x` and `y` (pixels), or `tileX` and `tileY`"));
        const who = e.player ?? 1;
        const index = tx.placeSprite(kind, id, who - 1, p.x, p.y, { flipped: e.flipped, disabled: e.disabled });
        const result: EditResult = { op: e.op, kind, sprite: kind === "unit" ? unitName(id) : `sprite ${id}`, player: who, x: p.x, y: p.y, index: null };
        sprites.placed(index, result);
        results.push(result);
        break;
      }
      case "remove_sprites": {
        if ((e.indices === undefined) === (e.where === undefined)) refuse(t("name the sprites with `indices` or with `where`, one of the two"));
        let which: number[];
        if (e.indices) which = sprites.pick(e.indices);
        else {
          const w = e.where!;
          if (!Object.keys(w).length) refuse(t("an empty `where` is every sprite on the map: give it a sprite, a unit, a player or an area"));
          if (w.sprite !== undefined && w.unit !== undefined) refuse(t("`sprite` and `unit` are two kinds of sprite: give one"));
          const unit = w.unit === undefined ? null : unitType(w.unit);
          const box = boxOf(tx, w);
          const pure = api.consts.sprite.flags.PureSprite;
          which = [];
          scn.sprites.forEach((s, k) => {
            const isPure = (s.flags & pure) !== 0;
            if (w.sprite !== undefined && !(isPure && s.spriteId === w.sprite)) return;
            if (unit !== null && !(!isPure && s.spriteId === unit)) return;
            if (w.player !== undefined && s.owner !== w.player - 1) return;
            if (box && !within(s, box)) return;
            which.push(k);
          });
        }
        sprites.removing(which, i);
        results.push({ op: e.op, matched: which.length, changed: tx.removeSprites(which) });
        break;
      }
      case "set_fog": {
        const box = boxOf(tx, e);
        const cells = box ? tileRect(box) : { x0: 0, y0: 0, x1: tx.width, y1: tx.height };
        const players = [...new Set(e.players)].sort((a, b) => a - b);
        results.push({ op: e.op, mode: e.mode, players, tiles: tx.setFog(cells, players.reduce((m, p) => m | (1 << (p - 1)), 0), e.mode) });
        break;
      }
      case "pin_terrain":
      case "heal_terrain": {
        const box = boxOf(tx, e);
        const cells = box ? tileRect(box) : { x0: 0, y0: 0, x1: tx.width, y1: tx.height };
        if (e.op === "pin_terrain") {
          if (e.handLaid && !api.terrain.hasIsom()) refuse(t("Finding hand-laid tiles needs isometric data."));
          const on = e.on ?? true;
          const changed = tx.pin(e.handLaid ? api.terrain.handLaid(cells) : cells, on);
          results.push({ op: e.op, on, tiles: changed, total: api.terrain.pinned().length });
          break;
        }
        const strategy = e.strategy ?? "multi";
        if (strategy === "context" && e.handLaid) refuse(t("Contextual healing always spares hand-laid ground. Use multi or single to heal it."));
        // Hand-laid ground is someone's choice, not a seam to mend: spare it unless asked.
        const spare = strategy !== "context" && !e.handLaid ? handLaidGround(api, scn) : null;
        const pins = new Set(api.terrain.pinned());
        const open: number[] = [];
        let pinned = 0, spared = 0;
        for (let y = Math.max(0, cells.y0); y < Math.min(tx.height, cells.y1); y++) {
          for (let x = Math.max(0, cells.x0); x < Math.min(tx.width, cells.x1); x++) {
            const at = y * tx.width + x;
            if (pins.has(at)) pinned++;
            else if (spare?.has(at)) spared++;
            else open.push(at);
          }
        }
        const before = api.terrain.seams(cells);
        const { tiles: changed, patches, extraSeamsRemoved, context } = before && strategy !== "single"
          ? tx.healPatches(open, strategy === "context" ? references.map((r) => r.scenario) : undefined)
          : { tiles: before ? tx.heal(open) : 0, patches: 0, extraSeamsRemoved: 0 };
        const after = changed ? api.terrain.seams(cells) : before;
        const handLaidSkipped = context ? context.handLaidSkipped : e.handLaid ? 0 : spare ? spared : null;
        const allSpared = !open.length ? spared > 0 : context?.handLaidSkipped === open.length;
        const miss = changed || allSpared ? null : healMiss(scn, api.tileset.raw()!.tileset, open);
        const why = !changed && allSpared && before ? "handLaid" : miss?.why === "none" && before ? "pinned" : miss?.why;
        results.push({ op: e.op, strategy, tiles: changed, before, after, pinned, handLaidSkipped, patches, extraSeamsRemoved, why, ...(context && { context }) });
        break;
      }
      case "paint_terrain": {
        if (!api.terrain.hasIsom()) refuse(t("the map has no isometric lattice to paint on: Rebuild ISOM in the editor's Terrain palette makes one from its tiles"));
        const type = terrainOf(api, e.terrain);
        if (e.cover === undefined && e.grain !== undefined) refuse(t("`grain` shapes the patches of `cover`. Give `cover` too, the share of the area to paint."));
        const box = boxOf(tx, e);
        const cells = box ? tileRect(box) : { x0: 0, y0: 0, x1: tx.width, y1: tx.height };
        const diamonds = strokeDiamonds(api, tx, cells, { ...e, roughness: e.roughness ?? naturalRoughness(e, cells) });
        if (!diamonds.length) refuse(t("the area is smaller than one diamond of the lattice (four tiles by two): nothing would be painted"));
        // Placed scenery keeps its tiles whatever the stroke's shape: painting under a doodad would strand it. remove_doodads clears it first.
        const painted = tx.paintIsomDiamonds(diamonds, type.id, seeded(e.seed ?? 1), true);
        if (!painted) return refuse(t("The isometric brush cannot paint {terrain} on this tileset.", { terrain: type.name }));
        results.push({ op: e.op, terrain: type.name, id: type.id, diamonds: diamonds.length, refused: 0, ...painted, extent: terrainExtent(api, type.id, diamonds, tx.width, tx.height) });
        break;
      }
      case "place_doodad": {
        let choices = doodadsOf(api, e.doodad);
        if (e.force && (choices.length > 1 || e.within)) refuse(t("`force` places one doodad exactly where it is told: name it by its id, without `within`"));
        const route = e.points && { from: e.points[0], to: e.points[1] };
        if (route) {
          if (e.force) refuse(t("Two points search for a ramp or bridge that opens the walk between them; `force` places one doodad as told. Give one or the other."));
          // A category with a ramp or bridge among other pieces (Cliff, say): the ones that can carry a walk.
          choices = choices.filter((d) => d.ramp || isBridge(d));
          if (!choices.length) refuse(t("Two points find a ramp or bridge that opens the walk between them, and {name} has none. Use doodad \"ramp\" or \"bridge\".", { name: String(e.doodad) }));
        }
        // A ramp's top-left tile usually lies a few tiles above and left of the crossing.
        const x = e.tileX ?? Math.max(0, Math.floor((route!.from.x + route!.to.x - choices[0].width) / 2));
        const y = e.tileY ?? Math.max(0, Math.floor((route!.from.y + route!.to.y - choices[0].height) / 2));
        const within = e.within ?? (route ? 8 : 0);
        let placed = placeOneDoodad(api, tx, choices, x, y, { within, route, force: e.force, random: chanceOf(e.seed) });
        let reshaped: ReturnType<typeof shapeBridgeChannel> = null;
        // A bridge fits only a straight diagonal channel: shape one where the walk crosses the water, then look again.
        if (!placed && route && choices.some(isBridge)) {
          reshaped = shapeBridgeChannel(api, tx, route, e.seed ?? 1);
          const bridges = choices.filter(isBridge);
          if (reshaped) {
            const cx = Math.floor((reshaped.x0 + reshaped.x1 - bridges[0].width) / 2), cy = Math.floor((reshaped.y0 + reshaped.y1 - bridges[0].height) / 2);
            placed = placeOneDoodad(api, tx, bridges, cx, cy, { within: 10, route, random: chanceOf(e.seed) });
          }
          if (!placed) refuse(reshaped
            ? t("No bridge spans the water between the two points, even across a straight channel shaped at {x0},{y0}–{x1},{y1}. Bridges suit water running east–west or on a diagonal: choose points where the river runs that way, away from a sharp bend, one on each bank.", { ...reshaped })
            : t("The line between the two points crosses no water to bridge. Give a point on each bank."));
        }
        if (!placed) {
          if (route) refuse(t("No ramp fits and opens or shortens the route. Check the endpoints and nearby cliff shape."));
          const what = choices.length === 1 ? choices[0].name : t("none of the {n} doodads of {name}", { n: choices.length, name: String(e.doodad) });
          const where = e.within ? t("within {n} tiles of {x},{y}", { n: e.within, x, y }) : t("at {x},{y}", { x, y });
          // Why not here, and the nearest place one does fit: enough to put it right in one more try.
          const reach = Math.max(16, within + 8);
          const nearest = choices.map((d) => ({ d, at: nearestFit(api, d, x, y, reach, tx.width, tx.height) })).find((n) => n.at);
          const hint = nearest ? t("{doodad} fits at {x},{y}, the nearest place one does.", { doodad: nearest.d.name, x: nearest.at!.x, y: nearest.at!.y })
            : choices.length === 1 && !e.within ? t("None fits within {n} tiles. `force` places it whatever is under it; map_terrain shows what ground is where.", { n: reach })
            : t("None fits within {n} tiles; map_terrain shows what ground is where.", { n: reach });
          throw new CliError(
            choices.length !== 1 ? t("{doodad} fits {where}", { doodad: what, where })
              : e.within ? t("{doodad} does not fit {where}: it goes on {ground}. At {x},{y} itself, {why}.", { doodad: what, where, ground: groundFor(api, choices[0]), x, y, why: whyNotHere(api, tx, choices[0], x, y) })
              : t("{doodad} does not fit {where}: it goes on {ground}, and {why}.", { doodad: what, where, ground: groundFor(api, choices[0]), why: whyNotHere(api, tx, choices[0], x, y) }),
            hint,
          );
        }
        const { index, ...where } = placed;
        results.push(doodadPlaced(index, { op: e.op, index: null as number | null, ...where, ...(reshaped && { reshaped }) }));
        break;
      }
      case "scatter_doodads": {
        if (e.count !== undefined && e.density !== undefined) refuse(t("`count` and `density` both say how many: give one"));
        const choices = doodadsOf(api, e.doodad, true);
        const box = boxOf(tx, e);
        const cells = box ? tileRect(box) : { x0: 0, y0: 0, x1: tx.width, y1: tx.height };
        const random = chanceOf(e.seed);
        const result = e.decoration || sceneryGroup(e.doodad) ? decorate(api, tx, choices, cells, e, routes, random) : null;
        const placed = result?.placed ?? scatterDoodads(api, tx, choices, cells, { count: e.count, density: e.density, random });
        results.push({ op: e.op, asked: e.count ?? null, ...(result && { decoration: result.report }), placed: placed.map(({ index, ...where }) => doodadPlaced(index, { index: null as number | null, ...where })) });
        break;
      }
      case "remove_doodads": {
        if ((e.indices === undefined) === (e.where === undefined)) refuse(t("name the doodads with `indices` or with `where`, one of the two"));
        let which: number[];
        if (e.indices) which = doodads.pick(e.indices);
        else {
          const w = e.where!;
          if (!Object.keys(w).length) refuse(t("an empty `where` is every doodad on the map: give it a doodad, a category or an area"));
          const only = w.doodad === undefined ? null : new Set(doodadsOf(api, w.doodad).map((d) => d.id));
          const box = boxOf(tx, w);
          which = [];
          scn.doodads.forEach((d, k) => {
            if (only && !only.has(d.doodadId)) return;
            if (box && !within(d, box)) return;
            which.push(k);
          });
        }
        doodads.removing(which, i);
        results.push({ op: e.op, matched: which.length, changed: tx.removeDoodads(which, seeded(1)) });
        break;
      }
      case "stamp_blend": {
        const ts = api.tileset.raw()!.tileset;
        const { blend, from } = blendOf(blendSources(references, scn), ts, e);
        const fit = blendFit(scn, ts, blend, e.tileX, e.tileY);
        const clear = () => {
          const ground = blend.ground ?? fit.ground;
          if (ground === null) return null;
          const { reserved } = occupied(api, scn, 0);
          for (const cell of stamped) reserved[cell] = 1;
          const place = clearPlace(scn, ts, blend, e.tileX, e.tileY, ground, reserved);
          return place && { tileX: place.x, tileY: place.y };
        };
        // Asked before the blend is down: the map as it was is what has to be clear.
        const place = fit.covers || fit.against ? clear() : null;
        if (fit.outside) refuse(t("{n, plural, one {# tile} other {# tiles}} of the blend would fall off the map: it is {cols} × {rows} from its top-left tile", { n: fit.outside, cols: blend.cols, rows: blend.rows }));
        if (fit.doodads) refuse(t("{n, plural, one {# tile} other {# tiles}} under the blend belong to placed doodads: remove_doodads over tiles {x0},{y0},{x1},{y1} first", { n: fit.doodads, x0: e.tileX, y0: e.tileY, x1: e.tileX + blend.cols, y1: e.tileY + blend.rows }));
        const tiles = tx.placeBlock(blend, e.tileX, e.tileY);
        for (const cell of fit.cells) stamped.add(cell);
        // The ground beside it is traded for look-alikes that meet it better; the blend itself stays as its maker laid it.
        const before = rimSeams(scn, ts, fit.cells);
        const pins = new Set(api.terrain.pinned());
        const open = fit.rim.filter((cell) => !pins.has(cell) && !stamped.has(cell) && scn.tiles[cell] === scn.editorTiles[cell]);
        const healed = before && open.length ? tx.healPatches(open).tiles : 0;
        const after = healed ? rimSeams(scn, ts, fit.cells) : before;
        const collision = fit.covers || (fit.against && after > blend.shows) ? { covers: fit.covers, against: fit.against, clear: place } : null;
        const named = (id: number | null) => (id === null ? null : api.terrain.types().find((type) => type.id === id)?.name ?? null);
        results.push({
          op: e.op, blend: blend.id, from, tileX: e.tileX, tileY: e.tileY, cols: blend.cols, rows: blend.rows, cells: fit.cells.length, tiles, blocked: blend.blocked,
          joins: fit.joins, rimSeams: { before, after }, healed, pinned: e.pin ? tx.pin(fit.cells) : 0,
          ground: { blend: named(blend.ground), here: named(fit.ground) },
          fragment: blend.ground === null ? !collision && after * 4 > fit.joins : blend.shows * 4 > blend.joins, cut: blend.cut, collision,
        });
        break;
      }
    }
  });
  units.settle();
  sprites.settle();
  doodads.settle();
  return results;
}

/**
 * Apply the edits to the map and write it back (unless `dryRun`). All of them or none: an edit that cannot be done
 * is a CliError naming it, and nothing is written. `input` is what `doc` was loaded from; it is read once more for
 * the comparison, with the same loader.
 */
export async function editMap(input: Input, doc: OpenedMap, edits: readonly MapEdit[], options: EditOptions = {}): Promise<MapEditOutcome> {
  const { outcome, after } = await prepareEdits(input, doc, edits, options);
  if ((outcome.modified || options.out || toStdout(input.path, options.out)) && !options.dryRun) outcome.written = await writeBack(after, input.path, options.out ?? null);
  return outcome;
}

/** Prepare a write, dry run or proposal. The host may replace archive members such as the pin mask. */
export async function prepareEdits(input: Input, doc: OpenedMap, edits: readonly MapEdit[], options: EditOptions & { terrainPlan?: { before: OpenedMap; heal: boolean | "context"; references?: TerrainSamples; routes?: Route[] } }) {
  if (edits.some((e) => e.op === "pin_terrain" || (e.op === "stamp_blend" && e.pin)) && outputFormat(doc, input.path, options.out ?? null) === "chk") {
    throw new CliError(t("A .chk cannot store terrain pins. Use a .scm or .scx archive."));
  }
  const before = options.terrainPlan?.before ?? await loadMapInput(input);
  // Before the host: it reads the tileset and the unit tables that are in memory when it is made.
  const game = options.terrainPlan || needsGame(edits) ? await needTileset(doc, options.starcraft) : null;
  if (!game) noHostGame();
  const host = openHost(doc, "map edit");
  try {
    let results: EditResult[] = [], current = 0;
    let healing: ReturnType<EditTransaction["healPatches"]> | undefined;
    const references = options.terrainPlan?.references ?? options.blendFrom;
    // A blend is its maker's: the plan's heal mends the ground around one, never the blend.
    const stamped = new Set<number>();
    try {
      host.api.document.edit("map edit", (tx) => {
        results = applyEdits(host.api, tx, edits, (i) => { current = i; }, game, references, options.terrainPlan?.routes, stamped);
        // An explicit heal already says where to blend. Otherwise stay on changed ground,
        // including transitions, even when the edits are far apart.
        if (options.terrainPlan?.heal && !edits.some((e) => e.op === "heal_terrain")) {
          let changed: number[] = [];
          const old = before.scenario.editorTiles, now = tx.scenario.editorTiles;
          for (let at = 0; at < now.length; at++) if (now[at] !== old[at]) changed.push(at);
          const spare = changed.length ? handLaidGround(host.api, tx.scenario as OpenedMap["scenario"]) : null;
          if (spare?.size) changed = changed.filter((at) => !spare.has(at));
          if (stamped.size) changed = changed.filter((at) => !stamped.has(at));
          if (changed.length) healing = tx.healPatches(changed, options.terrainPlan.heal === "context" ? (references ?? []).map((r) => r.scenario) : undefined);
        }
      });
    } catch (e) {
      // The reason's own hint first (what the map has, how a unit is named), then what became of the list.
      const reason = e instanceof Error ? e.message : String(e);
      const hint = [e instanceof CliError ? e.hint : null, t("Nothing was changed: the edits are applied together or not at all.")].filter(Boolean).join(" ");
      throw new CliError(`${place(current)} (${edits[current].op}): ${reason}`, hint);
    }
    const modified = host.modified();
    const after = host.document();
    const name = input.name;
    const outcome: MapEditOutcome = { edits: results, modified, diff: modified ? diffMaps({ name, doc: before }, { name: options.out && options.out !== STDIO ? options.out : name, doc: after }) : null, game, written: null };
    return { before, after, outcome, healing, tileset: host.api.tileset.raw()?.tileset, units: options.terrainPlan ? host.api.data.units() : null };
  } finally {
    host.dispose();
  }
}

/* ── Printing ───────────────────────────────────────────────── */

const box = (b: Box) => `${b.left},${b.top}–${b.right},${b.bottom}`;
const units = (n: number) => t("{n, plural, one {# unit} other {# units}}", { n });
const spriteCount = (n: number) => t("{n, plural, one {# sprite} other {# sprites}}", { n });

/** What an edit did, in a few words. */
export function editLine(r: EditResult): string {
  switch (r.op) {
    case "place_unit": return `${r.unit}${dot}${playerLabel(r.player)}${dot}${r.x},${r.y}${dot}${r.index === null ? t("removed again") : t("unit {index}", { index: r.index })}`;
    case "move_units": return r.matched ? t("{what} moved", { what: units(r.changed) }) + (r.changed < r.matched ? pc.dim(` ${t("({n} already there)", { n: r.matched - r.changed })}`) : "") : pc.yellow(t("no unit matches"));
    case "update_units": return r.matched ? t("{what} changed", { what: units(r.changed) }) + (r.changed < r.matched ? pc.dim(` ${t("({n} already so)", { n: r.matched - r.changed })}`) : "") : pc.yellow(t("no unit matches"));
    case "remove_units": return r.matched ? t("{what} removed", { what: units(r.changed) }) : pc.yellow(t("no unit matches"));
    case "add_location": return `${r.number}  ${r.name}${dot}${box(r)}`;
    case "edit_location": return `${r.number}  ${r.name}${dot}${box(r)}${r.changed ? "" : pc.dim(` ${t("(as it was)")}`)}`;
    case "remove_locations": return r.removed.map((l) => `${l.number}  ${l.name}`).join(", ");
    case "place_sprite": return `${r.kind === "unit" ? t("{unit} (unit sprite)", { unit: r.sprite }) : r.sprite}${dot}${playerLabel(r.player)}${dot}${r.x},${r.y}${dot}${r.index === null ? t("removed again") : t("sprite {index}", { index: r.index })}`;
    case "remove_sprites": return r.matched ? t("{what} removed", { what: spriteCount(r.changed) }) : pc.yellow(t("no sprite matches"));
    case "pin_terrain": return (r.on ? t("{n} tiles pinned", { n: r.tiles }) : t("{n} tiles unpinned", { n: r.tiles })) + dot + t("{n} pinned in all", { n: r.total });
    case "heal_terrain": {
      const parts = [t("{n} tiles healed", { n: r.tiles }), t("visible seams {before} → {after}", { before: r.before, after: r.after })];
      if (r.patches) parts.push(t("patches improved {patches}, additional seams removed {n}", { n: r.extraSeamsRemoved, patches: r.patches }));
      if (r.context) {
        parts.push(t("observed joins {joins}, reference maps {maps}", { joins: r.context.joins, maps: r.context.references }));
        const { byContext, byReferences } = r.context.decided;
        parts.push(byReferences === null ? t("{n} tiles chosen by context", { n: byContext }) : t("{n} tiles chosen by context, {m} by the reference maps", { n: byContext, m: byReferences }));
      }
      if (r.handLaidSkipped === null) parts.push(t("no usable ISOM to identify hand-laid ground"));
      if (r.handLaidSkipped) parts.push(t("skipped {n} likely hand-laid tiles", { n: r.handLaidSkipped }));
      if (r.why) parts.push(({ pinned: t("pinned tiles"), none: t("no visible seams"), doodad: t("on placed doodads"), noMatch: t("no matching tile"), handLaid: t("only on likely hand-laid tiles") })[r.why]);
      return parts.join(dot);
    }
    case "paint_terrain": return `${r.terrain}${dot}${t("{n, plural, one {# tile} other {# tiles}} changed", { n: r.tiles })}${r.extent ? dot + t("{across} × {down} tiles at its widest, within {x0}–{x1}, {y0}–{y1}", { ...r.extent, x1: r.extent.x1 - 1, y1: r.extent.y1 - 1 }) : ""}${r.kept ? dot + t("{n} protected tiles spared", { n: r.kept }) : ""}${r.blank ? dot + pc.yellow(t("{n, plural, one {# tile} other {# tiles}} left blank: the tileset has no tile for that join", { n: r.blank })) : ""}`;
    case "place_doodad": return `${r.name}${dot}${r.tileX},${r.tileY}${dot}${r.width} × ${r.height}${dot}${r.index === null ? t("removed again") : t("doodad {index}", { index: r.index })}${r.reshaped ? dot + pc.yellow(t("a straight channel shaped for it at {x0},{y0}–{x1},{y1}", { ...r.reshaped })) : ""}`;
    case "scatter_doodads":
      if (r.decoration) return t("{placed} of {target} decorations placed in {clusters} clusters, {protectedWalks} walks protected", { ...r.decoration });
      return r.placed.length ? t("{n, plural, one {# doodad} other {# doodads}} placed", { n: r.placed.length }) + (r.asked !== null && r.placed.length < r.asked ? pc.yellow(` ${t("(of {n} asked for: no more fit)", { n: r.asked })}`) : "") : pc.yellow(t("no doodad fits there"));
    case "remove_doodads": return r.matched ? t("{n, plural, one {# doodad} other {# doodads}} removed", { n: r.changed }) : pc.yellow(t("no doodad matches"));
    case "stamp_blend": {
      const parts = [
        t("blend {id} from {map}", { id: r.blend, map: basename(r.from) }), `${r.tileX},${r.tileY}`, `${r.cols} × ${r.rows}`,
        t("{n, plural, one {# tile} other {# tiles}} laid", { n: r.cells }), t("{n} of them unwalkable", { n: r.blocked }),
        r.rimSeams.after ? pc.yellow(t("{n} of its {joins} joins with the ground show", { n: r.rimSeams.after, joins: r.joins })) : t("no seam with the ground around"),
      ];
      if (r.healed) parts.push(t("{n, plural, one {# tile} other {# tiles}} of that ground healed", { n: r.healed }));
      if (r.pinned) parts.push(t("{n} tiles pinned", { n: r.pinned }));
      if (r.ground.blend && r.ground.here && r.ground.blend !== r.ground.here) parts.push(pc.yellow(t("it sits best on {from}, and this is {here}", { from: r.ground.blend, here: r.ground.here })));
      if (r.collision) {
        const { covers, against, clear } = r.collision;
        parts.push(pc.yellow(covers ? t("it covers {n, plural, one {# tile} other {# tiles}} that are not plain ground (a cliff, a shore, another blend)", { n: covers })
          : t("it stands against {n, plural, one {# tile} other {# tiles}} that are not plain ground (a cliff, a shore, another blend)", { n: against })));
        parts.push(clear ? t("nearest clear place {x},{y}", { x: clear.tileX, y: clear.tileY }) : t("no clear place for it on this map: paint more {ground} first", { ground: r.ground.blend ?? r.ground.here ?? t("plain ground") }));
      }
      if (r.cut.length) parts.push(pc.yellow(`${cutLine(r.cut)}: ${t("put that side against a cliff or the map's edge, or pick a whole one")}`));
      if (r.fragment) parts.push(pc.yellow(t("a piece of something larger: take its surroundings too, with from, tiles and whole")));
      return parts.join(dot);
    }
    case "set_fog": return `${r.mode === "fog" ? t("{n, plural, one {# tile} other {# tiles}} fogged", { n: r.tiles }) : t("{n, plural, one {# tile} other {# tiles}} cleared", { n: r.tiles })}${dot}${r.players.map((p) => playerLabel(p)).join(", ")}`;
  }
}

/** Edits listed before the rest are cut (`--all` lists them). */
export const EDIT_ROWS = 40;

/**
 * The outcome as lines: a line an edit (its place in the list, its kind, what it did), with `dryRun` the change as
 * `map diff` prints it, then the closing line with the change in a few words and where the map went.
 */
export function printEdits(name: string, r: MapEditOutcome, { dryRun = false, all = false } = {}): string[] {
  const shown = all ? r.edits : r.edits.slice(0, EDIT_ROWS);
  const width = Math.max(0, ...shown.map((e) => e.op.length));
  const lines = shown.map((e, i) => `  ${pc.dim(`${String(i).padStart(String(r.edits.length - 1).length)}  ${e.op.padEnd(width)}`)}  ${editLine(e)}`);
  if (r.edits.length > shown.length) lines.push(pc.dim(`  ${t("… and {n} more (--all lists them)", { n: num(r.edits.length - shown.length) })}`));
  if (dryRun && r.diff) lines.push("", ...printDiff(r.diff, all), "");
  const count = t("{n, plural, one {# edit} other {# edits}}", { n: r.edits.length });
  // (A map linked to the editor is changed there, not on disk: link.ts.)
  const where = (w: Written) => (w.path === STDIO ? t("standard output") : w.live ? t("the editor, as one undo step") : pc.cyan(w.path));
  const written = r.written ? `${t("written to {where}", { where: where(r.written) })}${dot}${size(r.written.bytes)}` : null;
  if (!r.modified) lines.push(`${mark.ok} ${pc.bold(name)}: ${count}${dot}${written ? t("unchanged, written to {path}", { path: where(r.written!) }) : t("the map is unchanged")}`);
  else lines.push(`${dryRun ? mark.info : mark.ok} ${pc.bold(name)}: ${count}${dot}${r.diff ? summarizeDiff(r.diff) : t("changed")}${dot}${written ?? pc.dim(t("not written (--dry-run)"))}`);
  return lines;
}
