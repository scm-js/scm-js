/**
 * Blends: the hand-made terrain of a map, cut out so it can be laid somewhere else.
 *
 * A mapper's rock outcrop, ruin or custom ramp is tiles the isometric brush cannot lay:
 * cliff pieces off the lattice and doodad tiles put down as ground. No rule makes one. A
 * fill that picks each tile by `seamStep` scores as well as the mappers do and draws rows
 * of one pillar tile (terrain.md, "Blends"), because the measure sees a tile's outermost
 * pixels and nothing of what the tiles make together. So a blend is taken whole from a map
 * where someone made it.
 *
 * Everything here is pure: a scenario and its tileset in, plain data out.
 */
import type { Scenario } from "../formats/chk/scenario";
import { DOODAD_GROUP_INDEX, megatileForTile, megatileHeight, tileGroupOf, TileFlag, type Tileset } from "../formats/tileset/decode";
import { SEAM_SHOWS, seamStep } from "./blend";
import { latticeMisses, rebuildIsomFromTiles } from "./isom";
import { HOLE, type TileBlock } from "./modTerrain/tileSheet";
import { stampTerrain } from "./terrain";

/** A blend smaller than this is a stray tile or a doodad's leftover, not something to lay again. */
export const BLEND_MIN_CELLS = 6;
/** Hand-laid ground larger than this is a whole landscape: a window of it is taken instead. */
export const BLEND_MAX_CELLS = 400;
/** A blend is at most this many times as long as it is wide. */
export const BLEND_LONGEST = 8;
/** Pieces with this many tiles of plain ground between them, or fewer, are one blend: an outcrop and its boulders. */
export const BLEND_GAP = 2;

export interface HandBlend extends TileBlock {
  /** The arrangement's own name: the same tiles in the same places have it in every map. */
  id: string;
  /** Its top-left tile in the map it was cut from. */
  x: number;
  y: number;
  /** Tiles it lays (the block's cells that are not holes). */
  cells: number;
  /** Of those, doodad tiles laid as ground, and cliff, shore and other edge pieces. */
  doodadTiles: number;
  edgeTiles: number;
  /** Of those, ordinary ground the blend closes in on every side: the top of a hand-made plateau. */
  enclosed: number;
  /** Tiles nothing walks on, and tiles only part of which can be walked on. */
  blocked: number;
  partlyBlocked: number;
  /** Tiles at each of the game's three heights. */
  heights: [number, number, number];
  /** Joins inside it that show (`seamStep` over `SEAM_SHOWS`): the mapper's own, kept as laid. */
  seams: number;
  /**
   * The plain terrain it sits on best (a CV5 index, as `ISOM` stores), its joins with ground
   * laid around it, and those of them that show there. Null on a tileset with no plain ground.
   */
  ground: number | null;
  joins: number;
  shows: number;
  /**
   * The sides it was already sliced along where it was cut from, and still shows it on its best ground:
   * a rock that ran into a palette panel's edge. Told from a straight run of joins, since a short cut is
   * a small share of them all.
   */
  cut: Side[];
  /** Tiles of its rim that are off the map or empty: a piece shown on its own in a palette map. */
  open: number;
}

export type Side = "left" | "top" | "right" | "bottom";
/** Joins in a row, along one straight side, that make a cut rather than a rough spot. */
export const CUT_RUN = 2;

/** Hand-laid ground too large to be one blend: where it is, for a window to be taken from it. */
export interface BlendField {
  x: number;
  y: number;
  cols: number;
  rows: number;
  cells: number;
}

type Laid = Pick<Scenario, "width" | "height" | "tiles" | "editorTiles">;

/** Whether the tile draws anything: the null megatile and group 0 are the map's empty ground. */
function drawn(ts: Tileset, tile: number): boolean {
  const group = ts.groups[tileGroupOf(tile, ts.groups.length)];
  return !!group && group.index !== 0 && megatileForTile(ts, tile) > 0;
}

/**
 * A byte per tile, 1 where the ground was laid by hand: a doodad tile put down as terrain,
 * or a tile that is not the one a lattice made from the tiles themselves resolves to. The
 * map's own ISOM is not asked: most maps that hold blends were made in an editor that left
 * it stale. A placed doodad's tiles are the doodad's and empty ground is nobody's.
 */
export function handLaidMask(scn: Scenario, ts: Tileset): Uint8Array {
  const misses = latticeMisses({ ...scn, isom: rebuildIsomFromTiles(scn, ts).isom }, ts);
  const out = new Uint8Array(scn.width * scn.height);
  for (let at = 0; at < out.length; at++) {
    const tile = scn.tiles[at];
    if (tile !== scn.editorTiles[at] || !drawn(ts, tile)) continue;
    if (ts.groups[tileGroupOf(tile, ts.groups.length)].index === DOODAD_GROUP_INDEX || misses[at]) out[at] = 1;
  }
  return out;
}

/** FNV-1a over the block's shape and tiles, as eight hex digits. */
function nameOf(cols: number, rows: number, ids: readonly number[]): string {
  let h = 0x811c9dc5;
  const eat = (n: number) => {
    for (let i = 0; i < 4; i++) {
      h ^= (n >>> (i * 8)) & 0xff;
      h = Math.imul(h, 0x01000193);
    }
  };
  eat(cols);
  eat(rows);
  for (const id of ids) eat(id);
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** Whether a flat ground's four links are one soft link: plain terrain, not an edge piece. */
function flatGround(ts: Tileset, tile: number): number | null {
  const group = ts.groups[tileGroupOf(tile, ts.groups.length)];
  if (!group || group.index <= DOODAD_GROUP_INDEX) return null;
  const { left, top, right, bottom } = group.edges;
  return left === top && top === right && right === bottom && left <= 48 ? group.index : null;
}

/** The tileset's plain terrains: each flat pair's CV5 index with the even group that lays it, cached. */
const plains = new WeakMap<Tileset, { ground: number; group: number }[]>();
function plainTerrains(ts: Tileset): { ground: number; group: number }[] {
  let list = plains.get(ts);
  if (list) return list;
  list = [];
  const seen = new Set<number>();
  for (let g = 0; g + 1 < ts.groups.length; g += 2) {
    const ground = flatGround(ts, g << 4);
    if (ground === null || seen.has(ground) || flatGround(ts, (g + 1) << 4) !== ground || megatileForTile(ts, g << 4) <= 0) continue;
    seen.add(ground);
    list.push({ ground, group: g });
  }
  plains.set(ts, list);
  return list;
}

export interface PlainFit {
  ground: number;
  /** Joins between the block and the ground beside it, and those of them that show. */
  joins: number;
  shows: number;
  /** Those that show: the block's cell (row by row) and the side of it. */
  where: { cell: number; side: Side }[];
}

/**
 * The plain terrain a block sits on best, found by laying it on each: the one where the
 * fewest of its joins with the ground show. Where a blend stood in its own map says little:
 * a palette map shows a piece of a larger blend on bare dirt it was never made to meet.
 * Which column or row it starts on makes no difference on plain ground (measured over 721
 * Jungle blends), so one trial a terrain is enough.
 */
export function plainFit(ts: Tileset, block: TileBlock): PlainFit | null {
  const width = block.cols + 2, height = block.rows + 2;
  const all = Array.from({ length: width * height }, (_, i) => i);
  let best: PlainFit | null = null;
  for (const { ground, group } of plainTerrains(ts)) {
    const tiles = new Uint16Array(width * height);
    // One run of variations a trial, so the same block gives the same answer every time.
    let seed = 0x2545f491;
    const random = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32;
    for (const c of stampTerrain({ width, height, tiles } as unknown as Scenario, ts, { group }, all, random)) tiles[c.at] = c.after;
    const cells: number[] = [];
    for (let j = 0; j < block.rows; j++) {
      for (let i = 0; i < block.cols; i++) {
        const id = block.ids[j * block.cols + i];
        if (id === HOLE) continue;
        const at = (j + 1) * width + i + 1;
        tiles[at] = id;
        cells.push(at);
      }
    }
    const inside = new Set(cells);
    let joins = 0;
    for (const at of cells) for (const other of [at - 1, at + 1, at - width, at + width]) if (!inside.has(other)) joins++;
    const seen = rimJoins({ width, height, tiles }, ts, cells);
    if (!best || seen.length < best.shows) {
      const where = seen.map(({ at, side }) => ({ cell: (((at / width) | 0) - 1) * block.cols + (at % width) - 1, side }));
      best = { ground, joins, shows: seen.length, where };
    }
  }
  return best;
}

/** The blend whose cells are `cells` (indices into the map), measured against the map around it. */
function describe(scn: Laid, ts: Tileset, cells: readonly number[], enclosed = 0): HandBlend {
  const { width, height, tiles } = scn;
  let x0 = width, y0 = height, x1 = 0, y1 = 0;
  for (const at of cells) {
    const x = at % width, y = (at / width) | 0;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  const cols = x1 - x0 + 1, rows = y1 - y0 + 1;
  const ids = Array.from({ length: cols * rows }, () => HOLE);
  const inside = new Set(cells);
  const megatile = (at: number) => megatileForTile(ts, tiles[at]);
  let doodadTiles = 0, edgeTiles = 0, blocked = 0, partlyBlocked = 0, seams = 0, open = 0;
  const heights: [number, number, number] = [0, 0, 0];
  const rim = new Set<number>();
  for (const at of cells) {
    const x = at % width, y = (at / width) | 0, tile = tiles[at], m = megatile(at);
    ids[(y - y0) * cols + (x - x0)] = tile;
    if (ts.groups[tileGroupOf(tile, ts.groups.length)]?.index === DOODAD_GROUP_INDEX) doodadTiles++;
    else if (flatGround(ts, tile) === null) edgeTiles++;
    let walkable = 0;
    for (let i = 0; i < 16; i++) if (ts.megatileFlags[m * 16 + i] & TileFlag.Walkable) walkable++;
    if (walkable === 0) blocked++;
    else if (walkable < 16) partlyBlocked++;
    heights[megatileHeight(ts, m)]++;
    // Each join once: the right and the lower neighbour, when they are the blend's too.
    if (x + 1 < width && inside.has(at + 1) && seamStep(ts, m, "right", megatile(at + 1)) > SEAM_SHOWS) seams++;
    if (y + 1 < height && inside.has(at + width) && seamStep(ts, m, "bottom", megatile(at + width)) > SEAM_SHOWS) seams++;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      const other = ny * width + nx;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) open++;
      else if (!inside.has(other)) rim.add(other);
    }
  }
  for (const at of rim) if (!drawn(ts, tiles[at])) open++;
  const fit = plainFit(ts, { cols, rows, ids });
  // Sliced where it stood as well as where it is laid: a join that shows only on the plain ground is a poor fit, not a cut.
  const sliced = new Set(rimJoins(scn, ts, cells).map((j) => `${j.side}:${j.at}`));
  const step = { left: -1, right: 1, top: -width, bottom: width };
  const cut = cutSides((fit?.where ?? []).map(({ cell, side }) => ({ x: cell % cols, y: (cell / cols) | 0, side })).filter(({ x, y, side }) => {
    const at = (y0 + y) * width + x0 + x, nx = x0 + x + (side === "left" ? -1 : side === "right" ? 1 : 0), ny = y0 + y + (side === "top" ? -1 : side === "bottom" ? 1 : 0);
    return nx < 0 || ny < 0 || nx >= width || ny >= height || !drawn(ts, tiles[at + step[side]]) || sliced.has(`${side}:${at}`);
  }));
  return {
    id: nameOf(cols, rows, ids), x: x0, y: y0, cols, rows, ids, cells: cells.length, doodadTiles, edgeTiles, enclosed, blocked, partlyBlocked, heights, seams,
    ground: fit?.ground ?? null, joins: fit?.joins ?? 0, shows: fit?.shows ?? 0, cut, open,
  };
}

/**
 * The pieces of a run of hand-laid tiles that stand apart, largest first: a mapper who filled
 * the sea round a ship by hand joined the ship to a scrap of the coast. Pieces are told apart
 * across plain tiles of the terrain the run sits on that can be reached from outside it, and
 * each keeps those beside it: they are the variations its maker matched to it (taken off, a
 * slope that met High Dirt without a seam showed 17 of 64 joins). A run that is one piece is
 * given back whole.
 */
function piecesApart(scn: Laid, ts: Tileset, cells: readonly number[], ground: number | null): number[][] {
  if (ground === null) return [[...cells]];
  const { width, height, tiles } = scn;
  const left = new Set(cells);
  const plain = (at: number) => left.has(at) && flatGround(ts, tiles[at]) === ground;
  const beside = (at: number) => {
    const x = at % width, y = (at / width) | 0;
    return [x > 0 ? at - 1 : -1, x + 1 < width ? at + 1 : -1, y > 0 ? at - width : -1, y + 1 < height ? at + width : -1];
  };
  const queue = cells.filter((at) => plain(at) && beside(at).some((other) => !left.has(other)));
  for (const at of queue) left.delete(at);
  if (!queue.length) return [[...cells]];
  for (let i = 0; i < queue.length; i++) {
    for (const other of beside(queue[i])) if (other >= 0 && plain(other)) { left.delete(other); queue.push(other); }
  }
  const loose = new Set(queue);
  const pieces: number[][] = [];
  const reach = BLEND_GAP + 1;
  for (const start of cells) {
    if (!left.delete(start)) continue;
    const piece = [start];
    for (let i = 0; i < piece.length; i++) {
      const x = piece[i] % width, y = (piece[i] / width) | 0;
      for (let ny = Math.max(0, y - reach); ny <= Math.min(height - 1, y + reach); ny++) {
        for (let nx = Math.max(0, x - reach); nx <= Math.min(width - 1, x + reach); nx++) {
          if (left.delete(ny * width + nx)) piece.push(ny * width + nx);
        }
      }
    }
    pieces.push(piece);
  }
  if (pieces.length < 2) return [[...cells]];
  for (const piece of pieces) {
    // Pieces are over two tiles apart, so no tile is beside two of them.
    for (const at of [...piece]) {
      const x = at % width, y = (at / width) | 0;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
          if (loose.delete(ny * width + nx)) piece.push(ny * width + nx);
        }
      }
    }
  }
  return pieces.sort((a, b) => b.length - a.length);
}

/** The smallest rectangle that holds the cells, its far edges included. */
function boxOf(cells: readonly number[], width: number) {
  let x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0;
  for (const at of cells) {
    const x = at % width, y = (at / width) | 0;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}

/**
 * The ordinary ground a blend closes in: cells of its bounding box that are not its own and
 * that no walk across such cells reaches from the box's edge. A ring of hand-laid cliff
 * around a plateau is nothing without the plateau, so that ground goes with it.
 */
function closedIn(scn: Laid, ts: Tileset, cells: readonly number[], box: { x0: number; y0: number; x1: number; y1: number }): number[] {
  const cols = box.x1 - box.x0 + 1, rows = box.y1 - box.y0 + 1;
  if (cols < 3 || rows < 3) return [];
  // 1 the blend's, 2 reached from the edge.
  const state = new Uint8Array(cols * rows);
  for (const at of cells) state[((at / scn.width | 0) - box.y0) * cols + (at % scn.width - box.x0)] = 1;
  const queue: number[] = [];
  const reach = (i: number) => { if (!state[i]) { state[i] = 2; queue.push(i); } };
  for (let x = 0; x < cols; x++) { reach(x); reach((rows - 1) * cols + x); }
  for (let y = 0; y < rows; y++) { reach(y * cols); reach(y * cols + cols - 1); }
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i], x = at % cols, y = (at / cols) | 0;
    if (x > 0) reach(at - 1);
    if (x + 1 < cols) reach(at + 1);
    if (y > 0) reach(at - cols);
    if (y + 1 < rows) reach(at + cols);
  }
  const out: number[] = [];
  for (let i = 0; i < state.length; i++) {
    if (state[i]) continue;
    const at = (box.y0 + ((i / cols) | 0)) * scn.width + box.x0 + (i % cols);
    // Empty ground and a placed doodad's tiles cannot be taken along: the hole stays a hole.
    if (drawn(ts, scn.tiles[at]) && scn.tiles[at] === scn.editorTiles[at]) out.push(at);
  }
  return out;
}

/** The blend of these cells with the ground they close in. */
function withInside(scn: Laid, ts: Tileset, cells: readonly number[]): HandBlend {
  const inside = closedIn(scn, ts, cells, boxOf(cells, scn.width));
  return describe(scn, ts, inside.length ? [...cells, ...inside] : cells, inside.length);
}

export interface BlendCut {
  /** The blends, largest first. */
  blends: HandBlend[];
  /** Hand-laid ground over `max` cells, largest first: `blendWindow` takes a part of one. */
  fields: BlendField[];
}

/**
 * The map's blends: each run of hand-laid tiles that touch side to side, from `min` to
 * `max` cells, divided where its pieces stand apart (`piecesApart`). Smaller runs are dropped and larger ones listed as `fields`.
 */
export function cutBlends(scn: Scenario, ts: Tileset, { min = BLEND_MIN_CELLS, max = BLEND_MAX_CELLS } = {}): BlendCut {
  const { width, height } = scn;
  const mask = handLaidMask(scn, ts);
  const seen = new Uint8Array(mask.length);
  const blends: HandBlend[] = [], fields: BlendField[] = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    const cells = [start];
    seen[start] = 1;
    for (let i = 0; i < cells.length; i++) {
      const at = cells[i], x = at % width, y = (at / width) | 0;
      for (const other of [x > 0 ? at - 1 : -1, x + 1 < width ? at + 1 : -1, y > 0 ? at - width : -1, y + 1 < height ? at + width : -1]) {
        if (other >= 0 && mask[other] && !seen[other]) { seen[other] = 1; cells.push(other); }
      }
    }
    if (cells.length < min) continue;
    const { x0, y0, x1, y1 } = boxOf(cells, width);
    if (cells.length <= max) {
      const whole = withInside(scn, ts, cells);
      for (const piece of piecesApart(scn, ts, cells, whole.ground)) {
        if (piece.length < min) break;
        const blend = piece.length === cells.length ? whole : withInside(scn, ts, piece);
        // Ground laid flat by hand is no blend, and a line of tiles is a palette map's row of
        // variations: both score a perfect fit on plain ground and are nothing to lay again.
        const shaped = blend.doodadTiles + blend.edgeTiles >= min && Math.max(blend.cols, blend.rows) <= BLEND_LONGEST * Math.min(blend.cols, blend.rows);
        if (shaped) blends.push(blend);
      }
      continue;
    }
    fields.push({ x: x0, y: y0, cols: x1 - x0 + 1, rows: y1 - y0 + 1, cells: cells.length });
  }
  const bySize = (a: { cells: number }, b: { cells: number }) => b.cells - a.cells;
  return { blends: blends.sort(bySize), fields: fields.sort(bySize) };
}

/**
 * The hand-laid tiles inside a rectangle of the map as one blend, whether or not they touch:
 * a part of a field, or several pieces that belong together. With `whole`, every drawn tile
 * of the rectangle, the ground between the pieces too. Null when the rectangle holds none.
 */
export function blendWindow(scn: Scenario, ts: Tileset, rect: { x0: number; y0: number; x1: number; y1: number }, whole = false): HandBlend | null {
  const mask = whole ? null : handLaidMask(scn, ts);
  const cells: number[] = [];
  for (let y = Math.max(0, rect.y0); y < Math.min(scn.height, rect.y1); y++) {
    for (let x = Math.max(0, rect.x0); x < Math.min(scn.width, rect.x1); x++) {
      const at = y * scn.width + x;
      if (mask ? mask[at] : drawn(ts, scn.tiles[at]) && scn.tiles[at] === scn.editorTiles[at]) cells.push(at);
    }
  }
  return cells.length ? describe(scn, ts, cells) : null;
}

export interface BlendFit {
  /** The map's cells the blend would write, in the block's order. */
  cells: number[];
  /** Tiles of the blend that fall off the map. */
  outside: number;
  /** Cells that are a placed doodad's: writing them would strand it. */
  doodads: number;
  /** Cells beside the blend that it does not write: where it meets the ground, and how many joins that is. */
  rim: number[];
  joins: number;
  /**
   * Tiles under it that are not plain ground and would change: a cliff, a shore, another
   * blend it would cut into; and such tiles of the rim, that it would stand against.
   */
  covers: number;
  against: number;
  /** The terrain most of the ground under and around it is, as `HandBlend.ground`. */
  ground: number | null;
}

/** What laying `blend` with its top-left at tile (x, y) of `scn` would touch. */
export function blendFit(scn: Laid, ts: Tileset, blend: TileBlock, x: number, y: number): BlendFit {
  const { width, height, tiles, editorTiles } = scn;
  const cells: number[] = [];
  let outside = 0, doodads = 0;
  for (let j = 0; j < blend.rows; j++) {
    for (let i = 0; i < blend.cols; i++) {
      if (blend.ids[j * blend.cols + i] === HOLE) continue;
      const tx = x + i, ty = y + j;
      if (tx < 0 || ty < 0 || tx >= width || ty >= height) { outside++; continue; }
      const at = ty * width + tx;
      if (tiles[at] !== editorTiles[at]) doodads++;
      cells.push(at);
    }
  }
  const inside = new Set(cells), rim = new Set<number>();
  const grounds = new Map<number, number>();
  const broken = (at: number) => drawn(ts, tiles[at]) && flatGround(ts, tiles[at]) === null;
  let joins = 0, covers = 0;
  for (let j = 0, k = 0; j < blend.rows; j++) {
    for (let i = 0; i < blend.cols; i++) {
      const id = blend.ids[j * blend.cols + i], tx = x + i, ty = y + j;
      if (id === HOLE || tx < 0 || ty < 0 || tx >= width || ty >= height) continue;
      const at = cells[k++];
      if (tiles[at] !== id && broken(at)) covers++;
    }
  }
  const count = (at: number) => {
    const ground = flatGround(ts, tiles[at]);
    if (ground !== null) grounds.set(ground, (grounds.get(ground) ?? 0) + 1);
  };
  for (const at of cells) {
    count(at);
    const cx = at % width, cy = (at / width) | 0;
    for (const other of [cx > 0 ? at - 1 : -1, cx + 1 < width ? at + 1 : -1, cy > 0 ? at - width : -1, cy + 1 < height ? at + width : -1]) {
      if (other >= 0 && !inside.has(other)) { rim.add(other); joins++; }
    }
  }
  for (const at of rim) count(at);
  let ground: number | null = null, most = 0;
  for (const [id, n] of grounds) if (n > most) { most = n; ground = id; }
  let against = 0;
  for (const at of rim) if (broken(at)) against++;
  return { cells, outside, doodads, rim: [...rim], joins, covers, against, ground };
}

/**
 * The place nearest tile (x, y) where the blend and the tiles beside it are all plain
 * `ground`, none of them `taken` (a byte per tile) or a placed doodad's. Null when the map
 * has none.
 */
export function clearPlace(scn: Laid, ts: Tileset, blend: TileBlock, x: number, y: number, ground: number, taken: Uint8Array | null = null): { x: number; y: number } | null {
  const { width, height, tiles, editorTiles } = scn;
  if (blend.cols > width || blend.rows > height) return null;
  const free = Uint8Array.from(tiles, (tile, at) => +(tile === editorTiles[at] && !taken?.[at] && flatGround(ts, tile) === ground));
  const laid = (i: number, j: number) => i >= 0 && j >= 0 && i < blend.cols && j < blend.rows && blend.ids[j * blend.cols + i] !== HOLE;
  // The blend's own tiles must be free; a tile beside them only where the map has one.
  const own: [number, number][] = [], rim: [number, number][] = [];
  for (let j = -1; j <= blend.rows; j++) {
    for (let i = -1; i <= blend.cols; i++) {
      if (laid(i, j)) own.push([i, j]);
      else if (laid(i - 1, j) || laid(i + 1, j) || laid(i, j - 1) || laid(i, j + 1)) rim.push([i, j]);
    }
  }
  const fits = (left: number, top: number) => own.every(([i, j]) => free[(top + j) * width + left + i])
    && rim.every(([i, j]) => left + i < 0 || top + j < 0 || left + i >= width || top + j >= height || free[(top + j) * width + left + i]);
  let best: { x: number; y: number } | null = null, least = Infinity;
  for (let top = 0; top + blend.rows <= height; top++) {
    for (let left = 0; left + blend.cols <= width; left++) {
      const far = (left - x) ** 2 + (top - y) ** 2;
      if (far < least && fits(left, top)) { least = far; best = { x: left, y: top }; }
    }
  }
  return best;
}

/** Joins between the blend's cells and the ground beside them that show, each once: the blend's cell and its side. */
export function rimJoins(scn: Pick<Scenario, "width" | "height" | "tiles">, ts: Tileset, cells: readonly number[]): { at: number; side: Side }[] {
  const { width, height, tiles } = scn;
  const inside = new Set(cells);
  const megatile = (at: number) => megatileForTile(ts, tiles[at]);
  // Empty ground beside the blend is no join: there is no picture to meet.
  const shows = (a: number, side: "right" | "bottom", b: number) => megatile(a) > 0 && megatile(b) > 0 && seamStep(ts, megatile(a), side, megatile(b)) > SEAM_SHOWS;
  const out: { at: number; side: Side }[] = [];
  for (const at of cells) {
    const x = at % width, y = (at / width) | 0;
    if (x > 0 && !inside.has(at - 1) && shows(at - 1, "right", at)) out.push({ at, side: "left" });
    if (x + 1 < width && !inside.has(at + 1) && shows(at, "right", at + 1)) out.push({ at, side: "right" });
    if (y > 0 && !inside.has(at - width) && shows(at - width, "bottom", at)) out.push({ at, side: "top" });
    if (y + 1 < height && !inside.has(at + width) && shows(at, "bottom", at + width)) out.push({ at, side: "bottom" });
  }
  return out;
}

/** How many of a blend's joins with the ground beside it show. */
export function rimSeams(scn: Pick<Scenario, "width" | "height" | "tiles">, ts: Tileset, cells: readonly number[]): number {
  return rimJoins(scn, ts, cells).length;
}

/** The sides with `CUT_RUN` or more of these joins in a row. */
function cutSides(joins: readonly { x: number; y: number; side: Side }[]): Side[] {
  const has = new Set(joins.map((j) => `${j.side}:${j.x},${j.y}`));
  const cut = new Set<Side>();
  for (const { x, y, side } of joins) {
    const [dx, dy] = side === "left" || side === "right" ? [0, 1] : [1, 0];
    if (Array.from({ length: CUT_RUN }, (_, n) => has.has(`${side}:${x + dx * n},${y + dy * n}`)).every(Boolean)) cut.add(side);
  }
  return [...cut].sort();
}
