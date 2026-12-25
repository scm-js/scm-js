/**
 * `scmjs map blends` and the `map_terrain_blends` tool: the hand-made terrain of maps (`src/editor/handBlends.ts`),
 * listed with a numbered picture so that one can be chosen and laid with `map edit`'s `stamp_blend`.
 */
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { TILESETS } from "../../src/data/tilesets";
import { cutBlends, type BlendField, type HandBlend } from "../../src/editor/handBlends";
import type { OpenedMap } from "../../src/editor/mapFile";
import { HOLE } from "../../src/editor/modTerrain/tileSheet";
import { tilesetIndex } from "../../src/formats/chk/scenario";
import type { Tileset } from "../../src/formats/tileset/decode";
import { openMap } from "./files";
import { t } from "./i18n";
import type { BlendSource } from "./mapedit";
import { terrainPicture, type Picture } from "./preview";
import { openHost } from "./run";
import { needTileset } from "./terrain";
import { CliError } from "./ui";

/** Blends a page lists and draws. */
export const BLEND_ROWS = 24;
/** Maps one call reads: a folder of palette maps is a few dozen. */
export const BLEND_MAPS = 200;

export const WALK = ["any", "open", "blocked"] as const;
/** What a blend is made of: nine tiles in ten doodad tiles, nine in ten anything else, or both. */
export const MADE_OF = ["doodads", "terrain", "mixed"] as const;
/** How a blend sits on plain ground: 0 cleanly (one join in ten shows, or fewer), 1 with some seams or a side already sliced, 2 as a piece of something larger. */
const sits = (b: { joins: number; shows: number; cut: readonly string[] }) => (b.shows * 10 <= b.joins && !b.cut.length ? 0 : b.shows * 4 <= b.joins ? 1 : 2);
const madeOf = (b: { doodadTiles: number; cells: number }): (typeof MADE_OF)[number] => (b.doodadTiles * 10 >= b.cells * 9 ? "doodads" : b.doodadTiles * 10 <= b.cells ? "terrain" : "mixed");

export interface BlendOptions {
  starcraft?: string;
  /** Only maps of this tileset (its number); the first map's without it. */
  tileset?: number;
  /** The largest a blend may be, in tiles across and down. */
  maxCols?: number;
  maxRows?: number;
  minCells?: number;
  /** `open`: nothing of it blocks a walk. `blocked`: half of it or more does. */
  walk?: (typeof WALK)[number];
  /** Only blends made of this; a blend all of doodad tiles is often one doodad laid as ground. */
  made?: (typeof MADE_OF)[number];
  offset?: number;
  limit?: number;
  /** Draw the page's blends as a numbered sheet. */
  picture?: boolean;
}

export interface BlendRow {
  n: number; id: string; map: string; x: number; y: number; cols: number; rows: number; cells: number;
  blocked: number; partlyBlocked: number; doodadTiles: number; edgeTiles: number; enclosed: number; made: (typeof MADE_OF)[number]; seams: number;
  /** The plain terrain it sits on best, its joins with ground laid around it and those that show there. */
  ground: string | null; joins: number; shows: number;
  /** The sides it was already sliced along in its own map: each shows as a straight edge on open ground. */
  cut: HandBlend["cut"];
  /** Its rim's tiles that are empty or off the map: high for a piece shown on its own. */
  open: number;
  /** Other places the same blend is laid, in these maps. */
  copies: number;
}

export interface BlendListing {
  tileset: string;
  maps: { name: string; blends: number; fields: BlendField[] }[];
  skipped: { name: string; why: string }[];
  /** Blends that passed the filters, of which `rows` is a page. */
  total: number;
  offset: number;
  rows: BlendRow[];
  picture: (Picture & { scale: number }) | null;
}

const isMap = (name: string) => /\.sc[mx]$/i.test(name);

/** The maps the paths name: a file as it is, a folder as the maps in it and in its folders, in name order. */
export function blendMapFiles(paths: readonly string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir).sort()) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (isMap(name)) out.push(p);
    }
  };
  for (const p of paths) {
    let folder = false;
    try { folder = statSync(p).isDirectory(); } catch { /* a missing file is openMap's to report */ }
    if (folder) walk(p);
    else out.push(p);
  }
  if (out.length > BLEND_MAPS) throw new CliError(t("{n} maps is more than one listing reads ({most}): name a smaller folder", { n: out.length, most: BLEND_MAPS }), null, 2);
  if (!out.length) throw new CliError(t("No maps (.scm, .scx) in the folders named."), null, 2);
  return out;
}

/** The maps opened, for `stamp_blend` and for the listing; one that cannot be read is an error naming it. */
export async function openBlendSources(paths: readonly string[]): Promise<{ name: string; doc: OpenedMap }[]> {
  const out: { name: string; doc: OpenedMap }[] = [];
  for (const name of paths) out.push({ name, doc: (await openMap(name)).doc });
  return out;
}

export const blendSourcesOf = (opened: readonly { name: string; doc: OpenedMap }[]): BlendSource[] => opened.map(({ name, doc }) => ({ name, scenario: doc.scenario }));

/* ── The sheet ──────────────────────────────────────────────── */

/** Digits three pixels by five, a row a number, most significant bit left. */
const DIGITS = [0b111101101101111, 0b010110010010111, 0b111001111100111, 0b111001111001111, 0b101101111001001, 0b111100111001111, 0b111100111101111, 0b111001001001001, 0b111101111101111, 0b111101111001111];
const LABEL = 12, PAD = 8, BACK = [26, 24, 34], HOLE_SHADE = [48, 44, 62];

function drawNumber(pic: Picture, n: number, x: number, y: number) {
  let cx = x;
  for (const ch of String(n)) {
    const glyph = DIGITS[Number(ch)];
    for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++) {
      if (!(glyph & (1 << (14 - (gy * 3 + gx))))) continue;
      for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
        const o = ((y + gy * 2 + sy) * pic.width + cx + gx * 2 + sx) * 4;
        pic.pixels[o] = 255; pic.pixels[o + 1] = 240; pic.pixels[o + 2] = 120; pic.pixels[o + 3] = 255;
      }
    }
    cx += 8;
  }
}

/**
 * The blends side by side, each under its number, at the largest of 16, 8 and 4 pixels a tile that keeps the sheet
 * within 1024 by 1536: what an AI client shows whole. A hole is drawn in a shade no tile has.
 */
export function blendSheet(blends: readonly { n: number; blend: HandBlend }[], ts: Tileset): Picture & { scale: number } {
  const WIDTH = 1024;
  const layout = (scale: number) => {
    const at: { x: number; y: number }[] = [];
    let x = PAD, y = PAD, shelf = 0;
    for (const { blend } of blends) {
      const w = Math.max(blend.cols * scale, 24), h = blend.rows * scale + LABEL;
      if (x + w + PAD > WIDTH && x > PAD) { x = PAD; y += shelf + PAD; shelf = 0; }
      at.push({ x, y });
      x += w + PAD;
      shelf = Math.max(shelf, h);
    }
    return { at, height: y + shelf + PAD };
  };
  const scale = [16, 8, 4].find((s) => layout(s).height <= 1536 && blends.every(({ blend }) => blend.cols * s + 2 * PAD <= WIDTH)) ?? 4;
  const { at, height } = layout(scale);
  const pic: Picture = { width: WIDTH, height, pixels: new Uint8Array(WIDTH * height * 4) };
  for (let o = 0; o < pic.pixels.length; o += 4) { pic.pixels[o] = BACK[0]; pic.pixels[o + 1] = BACK[1]; pic.pixels[o + 2] = BACK[2]; pic.pixels[o + 3] = 255; }
  blends.forEach(({ n, blend }, i) => {
    const { x, y } = at[i];
    drawNumber(pic, n, x, y);
    const part = terrainPicture({ width: blend.cols, height: blend.rows, tiles: Uint16Array.from(blend.ids, (id) => (id === HOLE ? 0 : id)) }, ts, scale);
    for (let py = 0; py < part.height; py++) {
      for (let px = 0; px < part.width; px++) {
        const hole = blend.ids[Math.floor(py / scale) * blend.cols + Math.floor(px / scale)] === HOLE;
        const from = (py * part.width + px) * 4, to = ((y + LABEL + py) * WIDTH + x + px) * 4;
        if (x + px >= WIDTH) continue;
        for (let c = 0; c < 3; c++) pic.pixels[to + c] = hole ? HOLE_SHADE[c] : part.pixels[from + c];
      }
    }
  });
  return { ...pic, scale };
}

/* ── The listing ────────────────────────────────────────────── */

/**
 * The blends of the maps: those that sit cleanly on plain ground first, then those with some seams, then pieces
 * of something larger; the largest first in each. The same blend laid in several places is listed once.
 */
export async function listBlends(sources: readonly { name: string; doc: OpenedMap }[], o: BlendOptions = {}): Promise<BlendListing> {
  if (!sources.length) throw new CliError(t("Name the maps to look for blends in."), null, 2);
  const era = o.tileset ?? tilesetIndex(sources[0].doc.scenario);
  const first = sources.find((s) => tilesetIndex(s.doc.scenario) === era);
  if (!first) throw new CliError(t("None of the maps is of the {tileset} tileset.", { tileset: TILESETS[era].name }), null, 1);
  await needTileset(first.doc, o.starcraft, t("Blends are told from ordinary ground with your own installation's tileset"));
  const host = openHost(first.doc, "map blends");
  try {
    const ts = host.api.tileset.raw()!.tileset;
    const types = host.api.terrain.types();
    const named = (id: number | null) => (id === null ? null : types.find((type) => type.id === id)?.name ?? null);
    const maps: BlendListing["maps"] = [], skipped: BlendListing["skipped"] = [];
    const found = new Map<string, { blend: HandBlend; map: string; copies: number }>();
    for (const { name, doc } of sources) {
      const own = tilesetIndex(doc.scenario);
      if (own !== era) { skipped.push({ name, why: TILESETS[own].name }); continue; }
      const { blends, fields } = cutBlends(doc.scenario, ts);
      maps.push({ name, blends: blends.length, fields });
      for (const blend of blends) {
        const seen = found.get(blend.id);
        if (seen) seen.copies++;
        else found.set(blend.id, { blend, map: name, copies: 0 });
      }
    }
    const kept = [...found.values()].filter(({ blend }) => (
      blend.cols <= (o.maxCols ?? Infinity) && blend.rows <= (o.maxRows ?? Infinity) && blend.cells >= (o.minCells ?? 0)
      && (o.walk === "open" ? blend.blocked === 0 : o.walk === "blocked" ? blend.blocked * 2 >= blend.cells : true)
      && (!o.made || madeOf(blend) === o.made)
    )).sort((a, b) => sits(a.blend) - sits(b.blend) || b.blend.cells - a.blend.cells);
    const offset = Math.max(0, o.offset ?? 0);
    const page = kept.slice(offset, offset + (o.limit ?? BLEND_ROWS));
    const rows = page.map(({ blend, map, copies }, i): BlendRow => ({
      n: offset + i + 1, id: blend.id, map, x: blend.x, y: blend.y, cols: blend.cols, rows: blend.rows, cells: blend.cells,
      blocked: blend.blocked, partlyBlocked: blend.partlyBlocked, doodadTiles: blend.doodadTiles, edgeTiles: blend.edgeTiles, enclosed: blend.enclosed, made: madeOf(blend), seams: blend.seams, ground: named(blend.ground), joins: blend.joins, shows: blend.shows, cut: blend.cut, open: blend.open, copies,
    }));
    const picture = o.picture && page.length ? blendSheet(page.map(({ blend }, i) => ({ n: offset + i + 1, blend })), ts) : null;
    return { tileset: host.api.tileset.name() ?? TILESETS[era].name, maps, skipped, total: kept.length, offset, rows, picture };
  } finally { host.dispose(); }
}

/** Where a blend is cut straight, in words; empty when it is whole. */
export function cutLine(cut: HandBlend["cut"]): string {
  const names = { left: t("left"), right: t("right"), top: t("top"), bottom: t("bottom") };
  return cut.length ? t("cut straight in its own map ({sides})", { sides: cut.map((side) => names[side]).join(", ") }) : "";
}

/** A row as one line: what it is, where it came from, how it walks. */
export function blendLine(r: BlendRow): string {
  const walk = r.blocked === 0 && r.partlyBlocked === 0 ? t("walkable") : r.blocked === r.cells ? t("unwalkable")
    : r.blocked === 0 ? t("walkable but for parts of {n, plural, one {# tile} other {# tiles}}", { n: r.partlyBlocked }) : t("{n} unwalkable", { n: r.blocked });
  const made = r.made === "doodads" ? t("doodad tiles") : r.made === "terrain" ? t("terrain tiles") : t("terrain and doodad tiles");
  return [
    `${r.n}`, r.id, `${r.cols} × ${r.rows}`, t("{n, plural, one {# tile} other {# tiles}}", { n: r.cells }), made, walk,
    r.ground ? t("on {ground} {shows} of {joins} joins show", { ground: r.ground, shows: r.shows, joins: r.joins }) : t("no plain ground to try it on"), `${r.map} ${r.x},${r.y}`,
    ...(r.cut.length ? [cutLine(r.cut)] : []),
    ...(r.copies ? [t("laid {n, plural, one {# more time} other {# more times}}", { n: r.copies })] : []),
  ].join(" · ");
}
