/**
 * Terrain and doodads for a program: what `scmjs map terrain` and `scmjs map doodads` list, and what the terrain and
 * doodad edits of `scmjs map edit` (`mapedit.ts`) lay. All of it goes through the editor's plugin host with the
 * person's own copy of the game behind it (`run.ts#giveHostGame`): the terrain types are the tileset's, the brush is
 * the editor's isometric one, so a cliff or a shore forms where two terrains meet, and a doodad goes where StarEdit's
 * rule lets it.
 *
 * Coordinates are tiles. A diamond of the isometric lattice is four tiles wide and two high, centred on the corner
 * of tile (2x, y), so an area is painted to the nearest diamond and its edge is the brush's, not the rectangle's.
 */
import { placeDoodad } from "../../src/editor/doodads";
import { walkingGrid } from "./analyze";
import { checkEndpoints, measureRoute, type Route } from "./terraincheck";
import type { OpenedMap } from "../../src/editor/mapFile";
import { t } from "./i18n";
import { areaRect, tileRect, TILE, type Area, type TileRect } from "./objects";
import { giveHostGame, openHost, type EditTransaction, type HostGame, type PluginApi } from "./run";
import { CliError, dot, mark, num, pc, table } from "./ui";

export type TerrainType = ReturnType<PluginApi["terrain"]["types"]>[number];
export type DoodadInfo = NonNullable<ReturnType<PluginApi["palette"]["doodadInfo"]>>;
type Diamond = ReturnType<PluginApi["terrain"]["diamondAt"]>;

/** The symmetries a stroke can be repeated under, by the editor's names for them (Tools ▸ Symmetry). */
export const SYMMETRIES = ["h", "v", "hv", "rot180", "rot90", "diag", "adiag"] as const;
export type Symmetry = (typeof SYMMETRIES)[number];
export const SHAPES = ["rect", "ellipse", "polygon", "path"] as const;
export type Shape = (typeof SHAPES)[number];

/* ── The game behind the host ───────────────────────────────── */

/**
 * The person's copy of the game given to the host for `doc`, with the map's tileset in memory: what every function
 * here needs first. None on this computer, or a copy without the map's tileset, is an error that says what to do.
 */
export async function needTileset(doc: OpenedMap, starcraft: string | undefined, why = t("Terrain and doodads are read and laid with your own installation's tileset")): Promise<HostGame> {
  const game = await giveHostGame(doc, starcraft);
  if (!game) throw new CliError(t("No copy of StarCraft was found on this computer."), t("{why}: name its folder with --starcraft (or SCMJS_STARCRAFT).", { why }), 2);
  if (!game.tileset) throw new CliError(t("{copy} in {folder} has no tileset for this map.", { copy: game.label, folder: game.folder }), t("The copy may be incomplete; name another with --starcraft."));
  return game;
}

/* ── Names ──────────────────────────────────────────────────── */

const sameText = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * The terrain a name or an id means: the id `map terrain` lists, the name whole (any case), or a part of it that
 * only one terrain has. Anything else is an error that lists the tileset's terrains.
 */
export function terrainOf(api: PluginApi, ref: string | number): TerrainType {
  const types = api.terrain.types();
  const have = () => t("This tileset has {list}.", { list: types.map((x) => x.name).join(", ") });
  const text = String(ref).trim();
  if (/^\d+$/.test(text)) {
    const byId = types.find((x) => x.id === Number(text));
    if (byId) return byId;
    throw new CliError(t("There is no terrain {id} in this tileset", { id: text }), have());
  }
  const exact = types.filter((x) => sameText(x.name, text));
  const found = exact.length ? exact : types.filter((x) => x.name.toLowerCase().includes(text.toLowerCase()));
  if (found.length === 1) return found[0];
  if (found.length > 1) throw new CliError(t("\"{name}\" is {list}: say which", { name: text, list: found.map((x) => x.name).join(", ") }));
  throw new CliError(t("No terrain is called \"{name}\"", { name: text }), have());
}

/** Palette categories often only name the ground. Use the installation's
 * overlay names, including Ice, Desert and Ashworld abbreviations. */
export function sceneryKind(api: PluginApi, id: number) {
  const d = api.tileset.raw()?.doodads.byId.get(id);
  if (!d || d.ramp || d.overlay?.kind === "unit") return;
  const name = (d.overlay ? api.palette.spriteName("pure", d.overlay.id) : "").toLowerCase();
  if (/tree|palm|pine|ldbtre|lddtre/.test(name) || /^trees?$/i.test(d.category)) return "trees";
  if (/bush|shrub|fern|plant|plnt|reed/.test(name) || /^bush(es)?$/i.test(d.category)) return "bushes";
  if (/rock|boulder|ldrck|hasroc|lalroc/.test(name) || /^rocks?$/i.test(d.category)) return "rocks";
}

export function sceneryGroup(ref: string | number) {
  const name = String(ref).trim().toLowerCase();
  return ["vegetation", "trees", "bushes", "rocks"].includes(name) ? name : undefined;
}

/**
 * The doodads a name or an id means, any of which will do: one doodad by its id or its name ("Jungle #180"), every
 * doodad of a category by the category's name, every ramp of the tileset by "ramp". An error lists the categories.
 */
export function doodadsOf(api: PluginApi, ref: string | number, scenery = false): DoodadInfo[] {
  const categories = api.palette.doodadCategories();
  const have = () => t("This tileset's categories are {list}; scmjs map doodads --palette lists the doodads of each.", { list: categories.map((c) => c.name).join(", ") });
  const text = String(ref).trim();
  if (/^\d+$/.test(text)) {
    const one = api.palette.doodadInfo(Number(text));
    if (one) return [one];
    throw new CliError(t("There is no doodad {id} in this tileset", { id: text }), have());
  }
  if (/^ramps?$/i.test(text)) {
    const ramps = categories.flatMap((c) => c.doodads).filter((d) => d.ramp);
    if (ramps.length) return ramps;
    throw new CliError(t("This tileset has no ramps"), have());
  }
  if (/^bridges?$/i.test(text)) {
    const bridges = categories.flatMap((c) => c.doodads).filter(isBridge);
    if (bridges.length) return bridges;
    throw new CliError(t("This tileset has no bridges"), have());
  }
  const all = categories.flatMap((c) => c.doodads);
  const group = scenery && sceneryGroup(text);
  if (group) {
    const match = all.filter((d) => {
      const kind = sceneryKind(api, d.id);
      return group === "vegetation" ? kind === "trees" || kind === "bushes" : kind === group;
    });
    if (match.length) return match;
    throw new CliError(t("No {group} could be identified on this tileset. Choose an id or category from map_doodads.", { group }));
  }
  const named = all.find((d) => sameText(d.name, text));
  if (named) return [named];
  const exact = categories.filter((c) => sameText(c.name, text));
  const found = exact.length ? exact : categories.filter((c) => c.name.toLowerCase().includes(text.toLowerCase()));
  if (found.length === 1) return found[0].doodads;
  if (found.length > 1) throw new CliError(t("\"{name}\" is {list}: say which", { name: text, list: found.map((c) => c.name).join(", ") }));
  throw new CliError(t("No doodad or category is called \"{name}\"", { name: text }), have());
}

/** The ground a doodad is drawn for, in a few words: "Dirt", "High Dirt and cliff pieces". */
export function groundFor(api: PluginApi, doodad: DoodadInfo): string {
  const types = api.terrain.types();
  const groups = [...new Set(doodad.required.filter((g) => g > 0).map((g) => g & ~1))];
  const flat = groups.map((g) => types.find((x) => x.group === g)).filter((x): x is TerrainType => !!x);
  const names = [...new Set(flat.map((x) => x.name))];
  if (flat.length < groups.length) names.push(t("cliff or shore pieces"));
  return names.length ? names.join(", ") : t("any ground");
}

/* ── Chance, from a seed ────────────────────────────────────── */

/** Numbers from 0 up to 1 that are the same for the same seed (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number from 0 up to 1 for a lattice point, the same for the same seed. */
function latticeValue(seed: number, x: number, y: number): number {
  let h = (seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise over the map's tiles: values of a lattice `grain` tiles apart, eased between its points. */
function noise(seed: number, grain: number): (x: number, y: number) => number {
  const ease = (v: number) => v * v * (3 - 2 * v);
  return (x, y) => {
    const gx = x / grain, gy = y / grain;
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const fx = ease(gx - x0), fy = ease(gy - y0);
    const top = latticeValue(seed, x0, y0) * (1 - fx) + latticeValue(seed, x0 + 1, y0) * fx;
    const bottom = latticeValue(seed, x0, y0 + 1) * (1 - fx) + latticeValue(seed, x0 + 1, y0 + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
}

/**
 * How far a rough edge lies from the shape's own at a place, -1 to 1: broad bays and headlands of about `lobe` tiles
 * with small steps over them. One fine noise alone only nibbled at an ellipse, which stayed the hexagon the lattice
 * makes of it. Eased noise keeps near its middle, so it is stretched to use the whole range.
 */
function wander(seed: number, lobe: number): (x: number, y: number) => number {
  const broad = noise(seed, Math.max(6, lobe)), fine = noise(seed ^ 0x5bd1e995, 5);
  return (x, y) => Math.max(-1, Math.min(1, 3 * (0.7 * broad(x, y) + 0.3 * fine(x, y) - 0.5)));
}

/** Bays cut in by the whole roughness and headlands reach out by a third of it, so an area keeps about its size. */
const inward = (v: number) => (v > 0 ? v / 3 : v);

/** The tiles a stroke's edge varies by when it does not say: ground no one asked to be straight looks painted by hand. */
export function naturalRoughness(stroke: Stroke, cells: TileRect): number {
  if (stroke.shape === "path") return Math.min(1.5, Math.min(stroke.width ?? 6, ...(stroke.points ?? []).map((p) => p.width ?? stroke.width ?? 6)) / 6);
  if (stroke.shape === "ellipse") return Math.min(8, Math.sqrt((cells.x1 - cells.x0) * (cells.y1 - cells.y0)) / 4);
  if (stroke.shape === "polygon") return Math.min(8, polygonSize(stroke.points ?? []) / 5);
  return 0;
}

/** The side of the square with the polygon's area. */
function polygonSize(points: readonly BrushPoint[]): number {
  const area = points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + p.x * q.y - q.x * p.y; }, 0) / 2;
  return Math.sqrt(Math.abs(area));
}

/* ── Painting ───────────────────────────────────────────────── */

export interface BrushPoint { x: number; y: number; width?: number }

export interface Stroke {
  shape?: Shape;
  points?: BrushPoint[];
  width?: number;
  curve?: boolean;
  roughness?: number;
  /** The share of the area to paint, in patches (0 to 1); the whole area without it. */
  cover?: number;
  /** How large a patch is, about, in tiles. */
  grain?: number;
  seed?: number;
  symmetry?: Symmetry;
}

/** Catmull-Rom interpolation through the waypoints, with linear changes of width. */
function curvedPath(points: BrushPoint[], width: number): BrushPoint[] {
  const samples: BrushPoint[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const b = points[i - 1], c = points[i], a = points[i - 2] ?? b, d = points[i + 1] ?? c;
    const steps = Math.min(20, Math.max(4, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / 2)));
    for (let j = 1; j <= steps; j++) {
      const t = j / steps;
      const point = (k: "x" | "y") => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])));
      samples.push({ x: point("x"), y: point("y"), width: (1 - t) * (b.width ?? width) + t * (c.width ?? width) });
    }
  }
  return samples;
}

/** A signed distance from the polygon or path boundary, in tiles. For a path,
 * project onto each segment and interpolate the radius at that point. */
export function freeformStroke(stroke: Stroke, mapWidth: number, mapHeight: number) {
  const polygon = stroke.shape === "polygon";
  const points = stroke.points ?? [];
  if (points.length < (polygon ? 3 : 2)) throw new CliError(t("Give at least three points for a polygon or two for a path."));
  if (points.some((p) => p.x > mapWidth || p.y > mapHeight)) throw new CliError(t("A brush point is outside the map."));
  if (polygon && (stroke.width !== undefined || stroke.curve !== undefined || points.some((p) => p.width !== undefined))) {
    throw new CliError(t("Only a path takes width or curve."));
  }
  if (points.some((p, i) => i && p.x === points[i - 1].x && p.y === points[i - 1].y)) throw new CliError(t("Consecutive brush points must differ."));
  const [first, second] = points;
  if (polygon && points.every((p) => (p.x - first.x) * (second.y - first.y) === (p.y - first.y) * (second.x - first.x))) {
    throw new CliError(t("The polygon points cannot all lie on one line."));
  }
  const width = stroke.width ?? 6;
  const line = stroke.curve ? curvedPath(points, width) : points;
  const edges = line.slice(1).map((p, i) => [line[i], p]);
  if (polygon) edges.push([line[line.length - 1], first]);
  const vary = wander(stroke.seed ?? 1, polygon ? polygonSize(points) / 2.5 : 10);
  const roughness = stroke.roughness ?? 0;
  return (x: number, y: number) => {
    let inside = false, distance = Infinity;
    for (const [a, b] of edges) {
      const dx = b.x - a.x, dy = b.y - a.y, length2 = dx * dx + dy * dy;
      if (!length2) continue;
      if (polygon && (a.y > y) !== (b.y > y) && x < a.x + (y - a.y) * dx / dy) inside = !inside;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / length2));
      const radius = polygon ? 0 : ((1 - t) * (a.width ?? width) + t * (b.width ?? width)) / 2;
      distance = Math.min(distance, Math.sqrt((x - a.x - t * dx) ** 2 + (y - a.y - t * dy) ** 2) - radius);
    }
    return (inside ? -distance : distance) <= (roughness ? roughness * (polygon ? inward(vary(x, y)) : vary(x, y)) : 0);
  };
}

/**
 * The diamonds a stroke paints: those of the area (`cells`), of the ellipse inside it, or the `cover` share of them
 * where the noise is highest, which makes patches about `grain` tiles across; then their images under the symmetry.
 */
export function strokeDiamonds(api: PluginApi, tx: EditTransaction, cells: TileRect, stroke: Stroke): Diamond[] {
  let diamonds = api.terrain.diamondsIn(cells);
  if (stroke.shape === "path" || stroke.shape === "polygon") {
    const includes = freeformStroke(stroke, tx.width, tx.height);
    diamonds = diamonds.filter((d) => includes(d.x * 2, d.y));
  } else if (stroke.points || stroke.width !== undefined || stroke.curve !== undefined) {
    const named = (["points", "width", "curve"] as const).filter((k) => stroke[k] !== undefined).map((k) => `\`${k}\``).join(", ");
    throw new CliError(t("{fields} shape a path or polygon. A rect or ellipse is its area, with `roughness` to vary its edge.", { fields: named }));
  } else if (stroke.shape === "ellipse" || stroke.roughness) {
    // The edge as a distance in tiles, negative inside: an ellipse's scaled by its mean radius, a rect's to its nearest side.
    const mx = (cells.x0 + cells.x1) / 2, my = (cells.y0 + cells.y1) / 2;
    const rx = (cells.x1 - cells.x0) / 2, ry = (cells.y1 - cells.y0) / 2;
    const edge = stroke.shape === "ellipse"
      ? (x: number, y: number) => (Math.hypot((x - mx) / rx, (y - my) / ry) - 1) * Math.sqrt(rx * ry)
      // A side on the map's edge has no edge to vary: the ground runs on past it.
      : (x: number, y: number) => Math.max(cells.x0 > 0 ? cells.x0 - x : -Infinity, cells.x1 < tx.width ? x - cells.x1 : -Infinity, cells.y0 > 0 ? cells.y0 - y : -Infinity, cells.y1 < tx.height ? y - cells.y1 : -Infinity);
    const roughness = stroke.roughness ?? 0;
    const vary = wander(stroke.seed ?? 1, 2 * Math.sqrt(rx * ry) / 3);
    // A rough edge may also reach out past the area.
    if (roughness) diamonds = api.terrain.diamondsIn({ x0: Math.max(0, Math.floor(cells.x0 - roughness)), y0: Math.max(0, Math.floor(cells.y0 - roughness)), x1: Math.min(tx.width, Math.ceil(cells.x1 + roughness)), y1: Math.min(tx.height, Math.ceil(cells.y1 + roughness)) });
    diamonds = diamonds.filter((d) => edge(d.x * 2, d.y) <= (roughness ? roughness * inward(vary(d.x * 2, d.y)) : 0));
  }
  if (stroke.cover !== undefined && stroke.cover < 1) {
    const value = noise(stroke.seed ?? 1, Math.max(2, stroke.grain ?? 8));
    const ranked = diamonds.map((d) => ({ d, v: value(d.x * 2, d.y) })).sort((a, b) => b.v - a.v);
    diamonds = ranked.slice(0, Math.round(ranked.length * stroke.cover)).map((r) => r.d);
  }
  if (!stroke.symmetry) return diamonds;
  if (!api.terrain.symmetryAvailable(stroke.symmetry)) throw new CliError(t("The symmetry {mode} needs a square map, and this one is {w} × {h}", { mode: stroke.symmetry, w: tx.width, h: tx.height }), t("h, v, hv and rot180 work on any map."));
  const before = api.terrain.symmetry();
  api.terrain.setSymmetry(stroke.symmetry);
  try {
    const seen = new Set<string>();
    const out: Diamond[] = [];
    for (const d of diamonds) {
      // A diamond is centred on pixel (64x, 32y); its images are the diamonds under that pixel's images.
      for (const p of tx.mirrorPoint(d.x * 64, d.y * 32)) {
        const image = api.terrain.diamondAt(p.x, p.y);
        const key = `${image.x},${image.y}`;
        if (seen.has(key) || !api.terrain.isDiamond(image)) continue;
        seen.add(key);
        out.push(image);
      }
    }
    return out;
  } finally {
    api.terrain.setSymmetry(before);
  }
}

/**
 * How far the terrain `id` reaches among the painted diamonds' tiles once painted: its bounds, and its widest run
 * across a row and down a column (the open water of a lake, say, without the shore the brush lays around it).
 */
export function terrainExtent(api: PluginApi, id: number, diamonds: readonly Diamond[], mapWidth: number, mapHeight: number) {
  if (!diamonds.length) return null;
  const x0 = Math.max(0, Math.min(...diamonds.map((d) => d.x * 2)) - 3), x1 = Math.min(mapWidth, Math.max(...diamonds.map((d) => d.x * 2)) + 3);
  const y0 = Math.max(0, Math.min(...diamonds.map((d) => d.y)) - 2), y1 = Math.min(mapHeight, Math.max(...diamonds.map((d) => d.y)) + 2);
  let bx0 = Infinity, by0 = Infinity, bx1 = -1, by1 = -1, across = 0, down = 0;
  const run = new Int32Array(x1 - x0);
  for (let y = y0; y < y1; y++) {
    let row = 0;
    for (let x = x0; x < x1; x++) {
      if (api.terrain.terrainAt(x, y) !== id) { row = 0; run[x - x0] = 0; continue; }
      row++; run[x - x0]++;
      across = Math.max(across, row); down = Math.max(down, run[x - x0]);
      bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x + 1); by1 = Math.max(by1, y + 1);
    }
  }
  return bx1 < 0 ? null : { x0: bx0, y0: by0, x1: bx1, y1: by1, across, down };
}

/**
 * A straight channel a bridge can span, shaped where the line between the route's ends crosses the water. A bridge is
 * drawn over water running on one of the isometric diagonals (two tiles across for one down), four to six tiles
 * wide; a river painted any other way has nowhere one fits. Clear a stretch of the river with the bank's ground, then
 * paint it again as a 5-tile channel on the diagonal nearest the river's own direction, joined to the river on both
 * sides. Measured: a winding river 6 wide takes a Jungle bridge this way and stays unbroken. Null when the line
 * crosses no water; otherwise the area reshaped.
 */
export function shapeBridgeChannel(api: PluginApi, tx: EditTransaction, route: Route, seed: number): TileRect | null {
  const { from, to } = route;
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  const line = Array.from({ length: steps + 1 }, (_, i) => ({ x: Math.round(from.x + (to.x - from.x) * i / steps), y: Math.round(from.y + (to.y - from.y) * i / steps) }));
  // The bank is the first terrain along the line: an end on a shore tile has none of its own.
  const bank = line.map((p) => api.terrain.terrainAt(p.x, p.y)).find((k) => k !== null) ?? null;
  const across = line.filter((p) => { const k = api.terrain.terrainAt(p.x, p.y); return k !== null && k !== bank; });
  const kinds = new Map<number, number>();
  for (const p of across) { const k = api.terrain.terrainAt(p.x, p.y); if (k !== null && k !== bank) kinds.set(k, (kinds.get(k) ?? 0) + 1); }
  if (!across.length || !kinds.size || bank === null) return null;
  const water = [...kinds].sort((a, b) => b[1] - a[1])[0][0];
  const c = across[Math.floor(across.length / 2)];
  // The river's direction here: the main axis of the water within ten tiles.
  const near: { x: number; y: number }[] = [];
  for (let y = c.y - 10; y <= c.y + 10; y++) for (let x = c.x - 10; x <= c.x + 10; x++) {
    if (x >= 0 && y >= 0 && x < tx.width && y < tx.height && Math.hypot(x - c.x, y - c.y) <= 10 && api.terrain.terrainAt(x, y) === water) near.push({ x, y });
  }
  let d = { x: -(to.y - from.y), y: to.x - from.x };
  if (near.length >= 5) {
    const mx = near.reduce((a, p) => a + p.x, 0) / near.length, my = near.reduce((a, p) => a + p.y, 0) / near.length;
    let sxx = 0, sxy = 0, syy = 0;
    for (const p of near) { sxx += (p.x - mx) ** 2; sxy += (p.x - mx) * (p.y - my); syy += (p.y - my) ** 2; }
    const angle = Math.atan2(2 * sxy, sxx - syy) / 2;
    d = { x: Math.cos(angle), y: Math.sin(angle) };
  }
  const length = Math.hypot(d.x, d.y);
  d = { x: d.x / length, y: d.y / length };
  const diagonals = [{ x: 2 / Math.sqrt(5), y: 1 / Math.sqrt(5) }, { x: 2 / Math.sqrt(5), y: -1 / Math.sqrt(5) }];
  let u = diagonals.reduce((best, v) => (Math.abs(v.x * d.x + v.y * d.y) > Math.abs(best.x * d.x + best.y * d.y) ? v : best));
  if (u.x * d.x + u.y * d.y < 0) u = { x: -u.x, y: -u.y };
  // Where the channel meets the river again on each side: the water's middle fifteen to nineteen tiles along, past the
  // straight stretch, so the bends back into the river stay clear of the bridge's footprint (14 × 10 at most).
  const clamp = (p: { x: number; y: number }) => ({ x: Math.max(0, Math.min(tx.width, Math.round(p.x))), y: Math.max(0, Math.min(tx.height, Math.round(p.y))) });
  const meet = (sign: number) => {
    const ring = [];
    for (let y = c.y - 19; y <= c.y + 19; y++) for (let x = c.x - 19; x <= c.x + 19; x++) {
      const r = Math.hypot(x - c.x, y - c.y);
      if (r >= 15 && r <= 19 && sign * ((x - c.x) * d.x + (y - c.y) * d.y) > 0 && api.terrain.terrainAt(x, y) === water) ring.push({ x, y });
    }
    const m = ring.length ? { x: ring.reduce((a, p) => a + p.x, 0) / ring.length, y: ring.reduce((a, p) => a + p.y, 0) / ring.length } : { x: c.x + sign * 17 * d.x, y: c.y + sign * 17 * d.y };
    return clamp({ x: m.x + sign * 2 * d.x, y: m.y + sign * 2 * d.y });
  };
  const area = { x0: Math.max(0, c.x - 14), y0: Math.max(0, c.y - 11), x1: Math.min(tx.width, c.x + 14), y1: Math.min(tx.height, c.y + 11) };
  // The straight stretch runs through diamond centres, an even column x with x / 2 + y even: off them its shores step
  // and no bridge's shore pieces match (measured: 16–24 cells wrong on an east–west river, none once aligned).
  const sx = 2 * Math.round(c.x / 2);
  let sy = Math.round(c.y);
  if ((sx / 2 + sy) % 2 !== 0) sy += c.y >= sy ? 1 : -1;
  const step = { x: 10 * Math.sign(u.x), y: 5 * Math.sign(u.y) };
  const points = [meet(-1), clamp({ x: sx - step.x, y: sy - step.y }), clamp({ x: sx + step.x, y: sy + step.y }), meet(1)]
    .filter((p, i, all) => i === 0 || p.x !== all[i - 1].x || p.y !== all[i - 1].y);
  const paint = (terrain: number, cells: TileRect, stroke: Stroke) => tx.paintIsomDiamonds(strokeDiamonds(api, tx, cells, stroke), terrain, seeded(seed), true);
  paint(bank, area, { shape: "ellipse" });
  if (points.length >= 2) paint(water, { x0: 0, y0: 0, x1: tx.width, y1: tx.height }, { shape: "path", width: 5, points });
  return area;
}

/* ── Doodads ────────────────────────────────────────────────── */

export interface PlacedDoodad {
  id: number; name: string; tileX: number; tileY: number; width: number; height: number;
  route?: { before: ReturnType<typeof measureRoute>; after: NonNullable<ReturnType<typeof measureRoute>> };
}

/** Test legal ramps on scratch terrain. An existing detour does not prove that a ramp works. */
function rampTrial(api: PluginApi, tx: EditTransaction, route: Route) {
  const scn = tx.scenario as OpenedMap["scenario"];
  checkEndpoints(scn, route);
  const { tileset, doodads } = api.tileset.raw()!;
  const files = { tileset, units: api.data.units() };
  const pinned = new Set(api.terrain.pinned());
  const before = measureRoute(walkingGrid(scn, files), route);
  let tried = 0;
  return (d: DoodadInfo, x: number, y: number) => {
    const def = doodads.byId.get(d.id)!;
    const stamp = placeDoodad(scn, def, x, y, 0);
    if (stamp.tiles.some(({ at }) => pinned.has(at) || scn.tiles[at] !== scn.editorTiles[at])) return null;
    if (++tried > 40) throw new CliError(t("No useful ramp among the nearest 40 fits. Try a closer search area."));
    const tiles = scn.tiles.slice();
    for (const c of stamp.tiles) tiles[c.at] = c.after;
    const after = measureRoute(walkingGrid({ ...scn, tiles }, files), route);
    return after && (!before || after.distance < before.distance) ? { before, after } : null;
  };
}

/** A bridge: a doodad of the tileset's Bridges category (six of the eight tilesets have one). */
export const isBridge = (d: Pick<DoodadInfo, "category">) => /bridge/i.test(d.category);

/**
 * Why a doodad does not fit with its top-left tile at (x, y), in a few words: off the map, over another doodad's
 * tiles, or the ground under its cells, named, against the ground it needs.
 */
export function whyNotHere(api: PluginApi, tx: EditTransaction, doodad: DoodadInfo, x: number, y: number): string {
  const verdict = api.query.doodadPlacement(doodad.id, x, y);
  if (!verdict) return t("the tileset is not loaded");
  if (verdict.outOfBounds) return t("it would reach past the edge of the map");
  const names = new Map(api.terrain.types().map((type) => [type.id, type.name]));
  const covered: string[] = [], under = new Map<string, number>();
  for (const cell of verdict.bad) {
    const cx = x + (cell % doodad.width), cy = y + Math.floor(cell / doodad.width);
    const kind = api.terrain.tileInfo(tx.tileAt(cx, cy))?.kind;
    if (kind === "doodad") { covered.push(`${cx},${cy}`); continue; }
    const id = api.terrain.terrainAt(cx, cy);
    const what = kind === "edge" ? t("a cliff or shore edge") : id === null ? t("unknown ground") : names.get(id) ?? t("unknown ground");
    under.set(what, (under.get(what) ?? 0) + 1);
  }
  const parts: string[] = [];
  if (covered.length) parts.push(t("{n, plural, one {# cell} other {# cells}} would cover another doodad's tiles (at {at})", { n: covered.length, at: covered.slice(0, 3).join("; ") }));
  if (under.size) parts.push(t("{n, plural, one {# cell needs} other {# cells need}} {ground} but {found} is there", { n: [...under.values()].reduce((a, b) => a + b, 0), ground: groundFor(api, doodad), found: [...under.keys()].join(", ") }));
  return parts.join("; ") || t("its ground does not match");
}

/** The nearest top-left tile within `reach` of (x, y) where the doodad fits, nearest first; null without one. */
export function nearestFit(api: PluginApi, doodad: DoodadInfo, x: number, y: number, reach: number, mapWidth: number, mapHeight: number) {
  let best: { x: number; y: number; far: number } | null = null;
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
    const far = dx * dx + dy * dy, sx = x + dx, sy = y + dy;
    if (best && far >= best.far) continue;
    if (sx < 0 || sy < 0 || sx + doodad.width > mapWidth || sy + doodad.height > mapHeight) continue;
    if (fits(api, doodad, sx, sy)) best = { x: sx, y: sy, far };
  }
  return best && { x: best.x, y: best.y };
}

/** Whether StarEdit's rule lets the doodad go with its top-left tile there. */
export const fits = (api: PluginApi, doodad: DoodadInfo, x: number, y: number) => api.query.doodadPlacement(doodad.id, x, y)?.ok === true;

export function putDoodad(tx: EditTransaction, doodad: DoodadInfo, x: number, y: number) {
  const index = tx.placeDoodad(doodad.id, x, y);
  return index < 0 ? null : { index, id: doodad.id, name: doodad.name, tileX: x, tileY: y, width: doodad.width, height: doodad.height };
}

/**
 * Place one of `choices` with its top-left tile at (x, y), or at the nearest tile within `within` tiles where one
 * fits; null when none fits there. `force` places the first choice at (x, y) whatever is under it. The choices are
 * tried in the order `random` puts them in, so a category is not always its first doodad.
 */
export function placeOneDoodad(api: PluginApi, tx: EditTransaction, choices: readonly DoodadInfo[], x: number, y: number, o: { within?: number; force?: boolean; random: () => number; route?: Route }): (PlacedDoodad & { index: number }) | null {
  const trial = o.route ? rampTrial(api, tx, o.route) : null;
  if (o.force) return putDoodad(tx, choices[0], x, y);
  const order = [...choices];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(o.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const reach = o.within ?? 0;
  const spots: { x: number; y: number; far: number }[] = [];
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) spots.push({ x: x + dx, y: y + dy, far: dx * dx + dy * dy });
  spots.sort((a, b) => a.far - b.far);
  for (const spot of spots) {
    if (spot.x < 0 || spot.y < 0) continue;
    for (const doodad of order) {
      if (spot.x + doodad.width > tx.width || spot.y + doodad.height > tx.height) continue;
      if (!fits(api, doodad, spot.x, spot.y)) continue;
      if (!trial) return putDoodad(tx, doodad, spot.x, spot.y);
      const route = trial(doodad, spot.x, spot.y);
      if (!route) continue;
      const placed = putDoodad(tx, doodad, spot.x, spot.y);
      if (placed) return { ...placed, route };
    }
  }
  return null;
}

/**
 * Scatter doodads of `choices` over the area: `count` of them, or as many as cover the `density` share of its tiles,
 * each where the rule lets it go and inside the area whole. Spots are tried at random from the seed until the count
 * is reached or twenty tries a doodad have gone by, so a crowded or unfit area gets fewer.
 */
export function scatterDoodads(api: PluginApi, tx: EditTransaction, choices: readonly DoodadInfo[], cells: TileRect, o: { count?: number; density?: number; random: () => number }): (PlacedDoodad & { index: number })[] {
  const area = (cells.x1 - cells.x0) * (cells.y1 - cells.y0);
  const average = choices.reduce((sum, d) => sum + d.width * d.height, 0) / choices.length;
  const want = o.count ?? Math.max(1, Math.round((area * (o.density ?? 0.1)) / average));
  const placed: (PlacedDoodad & { index: number })[] = [];
  for (let tries = want * 20; tries > 0 && placed.length < want; tries--) {
    const doodad = choices[Math.floor(o.random() * choices.length)];
    const roomX = cells.x1 - cells.x0 - doodad.width, roomY = cells.y1 - cells.y0 - doodad.height;
    if (roomX < 0 || roomY < 0) continue;
    const x = cells.x0 + Math.floor(o.random() * (roomX + 1)), y = cells.y0 + Math.floor(o.random() * (roomY + 1));
    if (!fits(api, doodad, x, y)) continue;
    const result = putDoodad(tx, doodad, x, y);
    if (result) placed.push(result);
  }
  return placed;
}

/* ── Listing the terrain ────────────────────────────────────── */

export interface TerrainRow { id: number; name: string; height: number; buildable: boolean; tiles: number; share: number; letter: string }

export interface TerrainListing {
  file: string;
  tileset: string;
  width: number;
  height: number;
  /** Whether the map has the isometric lattice the brush paints on; without it terrain cannot be painted by type. */
  isometric: boolean;
  /** The copy of the game the tileset was read from. */
  game: string;
  /** The tileset's terrains, with how much of the map (or of the area asked for) each covers. */
  terrains: TerrainRow[];
  /** Tiles that are the edge between two terrains, a cliff or a shore (`#` in the grid). */
  edges: number;
  /** Tiles of a doodad the lattice gives no terrain (`*`), and tiles that are none of these (`?`). */
  doodads: number;
  unknown: number;
  /** The area as text, a character a cell of `cell` × `cell` tiles: the letter of the terrain most of the cell is. */
  grid: { x0: number; y0: number; x1: number; y1: number; cell: number; rows: string[]; legend: Record<string, string> };
}

/** What a tile is when it is no terrain's: an edge, a doodad's, or none of these; and the grid's character for each. */
const EDGE = -2, DOODAD = -3, UNKNOWN = -1;
const MARKS: Record<number, string> = { [EDGE]: "#", [DOODAD]: "*", [UNKNOWN]: "?" };

/** Columns the grid is kept to unless a cell size is asked for. */
export const GRID_COLUMNS = 64;

/** A letter a terrain: one of its name, lower case for low ground and upper case above it, no two alike. */
function letters(types: readonly TerrainType[]): Map<number, string> {
  const taken = new Set<string>();
  const out = new Map<number, string>();
  for (const type of types) {
    const base = type.name.replace(/^(High|Raised|Low)\s+/gi, "").replace(/[^a-z]/gi, "");
    const cased = (c: string) => (type.height > 0 ? c.toUpperCase() : c.toLowerCase());
    const pick = [...base, ...type.name.replace(/[^a-z]/gi, ""), ..."abcdefghijklmnopqrstuvwxyz"].map(cased).find((c) => !taken.has(c)) ?? [..."0123456789"].find((c) => !taken.has(c)) ?? "?";
    taken.add(pick);
    out.set(type.id, pick);
  }
  return out;
}

/**
 * The map's terrain: the tileset's terrains with the tiles each covers in the area (the whole map without one), and
 * the area as a grid of letters. `cell` is tiles a character; left out, the grid is kept to `GRID_COLUMNS` columns.
 */
export async function listTerrain(doc: OpenedMap, file: string, o: { area?: Area; cell?: number; starcraft?: string } = {}): Promise<TerrainListing> {
  const game = await needTileset(doc, o.starcraft);
  const host = openHost(doc, "map terrain");
  try {
    const { api } = host;
    const scn = doc.scenario;
    const box = o.area ? areaRect(scn, o.area) : null;
    const cells = box ? tileRect(box) : { x0: 0, y0: 0, x1: scn.width, y1: scn.height };
    const types = api.terrain.types();
    const letter = letters(types);
    const counts = new Map<number, number>();
    const at = new Int32Array((cells.x1 - cells.x0) * (cells.y1 - cells.y0));
    for (let y = cells.y0; y < cells.y1; y++) {
      for (let x = cells.x0; x < cells.x1; x++) {
        // A tile that is no flat ground and that the lattice does not place: what kind of tile it is instead.
        const kind = () => api.terrain.tileInfo(scn.tiles[y * scn.width + x])?.kind;
        const id = api.terrain.terrainAt(x, y) ?? (kind() === "edge" ? EDGE : kind() === "doodad" ? DOODAD : UNKNOWN);
        at[(y - cells.y0) * (cells.x1 - cells.x0) + (x - cells.x0)] = id;
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    const total = at.length;
    const cell = Math.max(1, Math.floor(o.cell ?? Math.ceil((cells.x1 - cells.x0) / GRID_COLUMNS)));
    const rows: string[] = [];
    const used = new Set<number>();
    for (let y = cells.y0; y < cells.y1; y += cell) {
      let row = "";
      for (let x = cells.x0; x < cells.x1; x += cell) {
        const votes = new Map<number, number>();
        for (let dy = 0; dy < cell && y + dy < cells.y1; dy++) for (let dx = 0; dx < cell && x + dx < cells.x1; dx++) {
          const id = at[(y + dy - cells.y0) * (cells.x1 - cells.x0) + (x + dx - cells.x0)];
          votes.set(id, (votes.get(id) ?? 0) + 1);
        }
        let best = -1, most = 0;
        for (const [id, n] of votes) if (n > most) { best = id; most = n; }
        used.add(best);
        row += MARKS[best] ?? letter.get(best) ?? "?";
      }
      rows.push(row);
    }
    return {
      file, tileset: api.tileset.name(), width: scn.width, height: scn.height, isometric: api.terrain.hasIsom(), game: game.label,
      terrains: types.map((x) => ({ id: x.id, name: x.name, height: x.height, buildable: x.buildable, tiles: counts.get(x.id) ?? 0, share: total ? (counts.get(x.id) ?? 0) / total : 0, letter: letter.get(x.id) ?? "?" })),
      edges: counts.get(EDGE) ?? 0, doodads: counts.get(DOODAD) ?? 0, unknown: counts.get(UNKNOWN) ?? 0,
      grid: {
        ...cells, cell, rows,
        legend: {
          ...Object.fromEntries(types.filter((x) => used.has(x.id)).map((x) => [letter.get(x.id) ?? "?", x.name])),
          ...(used.has(EDGE) ? { "#": "the edge between two terrains: a cliff or a shore" } : {}),
          ...(used.has(DOODAD) ? { "*": "a doodad" } : {}),
          ...(used.has(UNKNOWN) ? { "?": "a tile of no terrain the tileset names" } : {}),
        },
      },
    };
  } finally {
    host.dispose();
  }
}

/** A height by the editor's words for it (the Terrain palette's Low, Mid, High). */
const HEIGHTS = () => [t("low"), t("mid"), t("high")];

/** The listing as lines: the terrains as a table, then the grid with its tile numbers and what each letter is. */
export function printTerrain(name: string, r: TerrainListing, { grid = true } = {}): string[] {
  const heights = HEIGHTS();
  const lines = [`${pc.bold(name)}  ${r.width} × ${r.height}${dot}${r.tileset}${r.isometric ? "" : `${dot}${pc.yellow(t("no isometric lattice: terrain cannot be painted by type until the editor rebuilds it"))}`}`];
  lines.push(...table([
    [t("letter"), t("terrain"), t("id"), t("height"), t("buildable"), t("tiles"), t("share")].map((h) => pc.dim(h)),
    ...r.terrains.map((x) => [x.letter, x.name, String(x.id), heights[x.height] ?? String(x.height), x.buildable ? t("yes") : t("no"), num(x.tiles), x.tiles ? `${Math.max(1, Math.round(x.share * 100))}%` : pc.dim("0")]),
  ], 2));
  const others = [
    r.edges ? `# ${t("{n, plural, one {# tile} other {# tiles}} of an edge between two terrains (a cliff or a shore)", { n: r.edges })}` : null,
    r.doodads ? `* ${t("{n, plural, one {# tile} other {# tiles}} of a doodad", { n: r.doodads })}` : null,
    r.unknown ? `? ${t("{n, plural, one {# tile} other {# tiles}} of no terrain the tileset names", { n: r.unknown })}` : null,
  ].filter((l): l is string => l !== null);
  for (const line of others) lines.push(pc.dim(`  ${line}`));
  if (!grid) return lines;
  const g = r.grid;
  const label = (n: number) => String(n).padStart(String(g.y1).length);
  // A ruler over the columns: the tile number every ten characters.
  let ruler = "";
  for (let c = 0; c < g.rows[0]?.length; c += 10) ruler = ruler.padEnd(c) + String(g.x0 + c * g.cell);
  lines.push("", pc.dim(`  ${g.cell === 1 ? t("Tiles {x0},{y0} to {x1},{y1}, a character a tile", { x0: g.x0, y0: g.y0, x1: g.x1, y1: g.y1 }) : t("Tiles {x0},{y0} to {x1},{y1}, a character every {cell} tiles", { x0: g.x0, y0: g.y0, x1: g.x1, y1: g.y1, cell: g.cell })}`));
  lines.push(pc.dim(`  ${" ".repeat(label(0).length)} ${ruler}`));
  g.rows.forEach((row, i) => lines.push(`  ${pc.dim(label(g.y0 + i * g.cell))} ${row}`));
  return lines;
}

/* ── Listing the doodads ────────────────────────────────────── */

export interface DoodadRow extends PlacedDoodad { index: number; category: string | null; ramp: boolean }
export interface PaletteDoodad { id: number; name: string; width: number; height: number; ramp: boolean; ground: string; scenery?: string }

export interface DoodadListing {
  file: string;
  tileset: string;
  game: string;
  total: number;
  /** The doodads on the map (in the area, of the category, when asked for), with the index each has in the file. */
  doodads: DoodadRow[];
  /** The tileset's categories, with how many doodads each has. */
  categories: { name: string; count: number; ramps: number }[];
  /** The doodads that can be placed, when asked for: those of one category, or of all. */
  palette: (PaletteDoodad & { category: string })[] | null;
}

/** Rows listed before the rest is cut (`--all` lists them). */
export const DOODAD_ROWS = 40;

/**
 * The map's doodads as rows, and the tileset's doodads that can be placed: `category` narrows both to one category
 * (or to the ramps, with "ramp"), `palette` asks for the placeable ones, an area keeps the placed ones whose centre
 * is inside it.
 */
export async function listDoodads(doc: OpenedMap, file: string, o: { area?: Area; category?: string; palette?: boolean; starcraft?: string } = {}): Promise<DoodadListing> {
  const game = await needTileset(doc, o.starcraft);
  const host = openHost(doc, "map doodads");
  try {
    const { api } = host;
    const scn = doc.scenario;
    const categories = api.palette.doodadCategories();
    const only = o.category === undefined ? null : new Set(doodadsOf(api, o.category, true).map((d) => d.id));
    const box = o.area ? areaRect(scn, o.area) : null;
    const doodads: DoodadRow[] = [];
    scn.doodads.forEach((d, index) => {
      if (only && !only.has(d.doodadId)) return;
      if (box && !(d.x >= box.left && d.x < box.right && d.y >= box.top && d.y < box.bottom)) return;
      const info = api.palette.doodadInfo(d.doodadId);
      const width = info?.width ?? 1, height = info?.height ?? 1;
      doodads.push({ index, id: d.doodadId, name: info?.name ?? t("doodad {id}", { id: d.doodadId }), category: info?.category ?? null, ramp: info?.ramp ?? false, tileX: Math.round(d.x / TILE - width / 2), tileY: Math.round(d.y / TILE - height / 2), width, height });
    });
    const palette = o.palette || only
      ? categories.flatMap((c) => c.doodads.filter((d) => !only || only.has(d.id)).map((d) => ({ category: c.name, id: d.id, name: d.name, width: d.width, height: d.height, ramp: d.ramp, ground: groundFor(api, d), scenery: sceneryKind(api, d.id) })))
      : null;
    return {
      file, tileset: api.tileset.name(), game: game.label, total: scn.doodads.length, doodads,
      categories: categories.map((c) => ({ name: c.name, count: c.doodads.length, ramps: c.doodads.filter((d) => d.ramp).length })),
      palette,
    };
  } finally {
    host.dispose();
  }
}

/** The listing as lines: the placed doodads, then the categories, or the doodads of the palette asked for. */
export function printDoodads(name: string, r: DoodadListing, all = false): string[] {
  const head = r.doodads.length === r.total
    ? t("{n, plural, one {# doodad} other {# doodads}}", { n: r.total })
    : t("{matched} of {n, plural, one {# doodad} other {# doodads}}", { matched: num(r.doodads.length), n: r.total });
  const lines = [`${pc.bold(name)}  ${head}${dot}${r.tileset}`];
  const shown = all ? r.doodads : r.doodads.slice(0, DOODAD_ROWS);
  if (shown.length) {
    lines.push(...table([
      [t("index"), t("doodad"), t("id"), t("tile"), t("size")].map((h) => pc.dim(h)),
      ...shown.map((d) => [String(d.index), d.ramp ? `${d.name} ${pc.dim(t("(ramp)"))}` : d.name, String(d.id), `${d.tileX},${d.tileY}`, `${d.width} × ${d.height}`]),
    ], 2));
  }
  if (r.doodads.length > shown.length) lines.push(pc.dim(`  ${t("… and {n} more (--all lists them)", { n: num(r.doodads.length - shown.length) })}`));
  if (r.palette) {
    const rows = all ? r.palette : r.palette.slice(0, DOODAD_ROWS);
    lines.push("", `${mark.info} ${t("{n, plural, one {# doodad} other {# doodads}} to place", { n: r.palette.length })}`);
    lines.push(...table([
      [t("id"), t("doodad"), t("size"), t("goes on")].map((h) => pc.dim(h)),
      ...rows.map((d) => [String(d.id), d.ramp ? `${d.name} ${pc.dim(t("(ramp)"))}` : d.scenery ? `${d.name} (${d.scenery})` : d.name, `${d.width} × ${d.height}`, d.ground]),
    ], 2));
    if (r.palette.length > rows.length) lines.push(pc.dim(`  ${t("… and {n} more (--all lists them)", { n: num(r.palette.length - rows.length) })}`));
  } else {
    lines.push("", pc.dim(`  ${t("The tileset's categories:")} ${r.categories.map((c) => `${c.name} (${c.count}${c.ramps ? `, ${t("{n, plural, one {# ramp} other {# ramps}}", { n: c.ramps })}` : ""})`).join(", ")}`));
  }
  return lines;
}
