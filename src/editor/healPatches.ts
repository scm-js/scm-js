/**
 * A single replacement can spoil a clean edge that only its new neighbour would
 * match. Try both together, including the corners of the transition in a 2×2 block.
 * Work on a scratch copy so the entire edit can be previewed and undone as one.
 */
import type { Scenario } from "../formats/chk/scenario";
import { megatileForTile, type Tileset } from "../formats/tileset/decode";
import { SEAM_SHOWS, seamStep, SIDES, type Side } from "./blend";
import { HEAL_GAIN, healTiles, patchCandidates, shownSeams } from "./heal";
import { healContext, type TerrainSample } from "./healContext";
import { hasIsom, isomReport, latticeMisses } from "./isom";
import type { TileChange } from "./terrain";

// A block has at most 12 distinct edges. One visible seam outweighs all their
// steps (at most 255 each) plus a small preference for leaving ground alone.
const LINE = 4096;
const CHOICES = 8;

interface Choice {
  tile: number;
  mega: number;
  cost: number;
}
interface Cell {
  at: number;
  choices: Choice[];
  // Each shared edge is scored once, by the later cell in the block.
  links: { earlier: number; cost: number[][] }[];
}

function edgeCost(step: number, visible: boolean): number {
  if (step > SEAM_SHOWS) return visible ? LINE + step : Infinity;
  return Math.max(0, step);
}

/** The current tile is always choice zero. Search at most 8^4 assignments. */
function improve(block: Cell[], lines: number, tiles: Uint16Array): number {
  let best = lines * LINE; // only accept a strict drop in visible seams
  const picked: number[] = [];
  let result: number[] | undefined;
  function search(i: number, total: number) {
    const { choices, links } = block[i];
    for (let j = 0; j < choices.length; j++) {
      let cost = total + choices[j].cost;
      for (const link of links) cost += link.cost[j][picked[link.earlier]];
      if (cost >= best - 1e-6) continue;
      picked[i] = j;
      if (i + 1 < block.length) search(i + 1, cost);
      else {
        best = cost;
        result = picked.slice();
      }
    }
  }
  search(0, 0);
  if (!result) return 0;
  for (let i = 0; i < block.length; i++) tiles[block[i].at] = block[i].choices[result[i]].tile;
  return lines - Math.floor(best / LINE);
}

/** Include both sides of a seam, even if one end is outside the selection.
 * On a one-row or one-column map a window is just a pair. */
function patchWindows(width: number, height: number, tiles: Uint16Array, tileset: Tileset, open: Set<number>) {
  const lastX = Math.max(0, width - 2), lastY = Math.max(0, height - 2);
  const windows = new Map<number, number>();
  const mark = (at: number, step: number) => {
    if (!open.has(at)) return;
    const x = at % width, y = Math.floor(at / width);
    for (let top = Math.max(0, y - 1); top <= Math.min(y, lastY); top++) {
      for (let left = Math.max(0, x - 1); left <= Math.min(x, lastX); left++) {
        const corner = top * width + left;
        windows.set(corner, Math.max(windows.get(corner) ?? 0, step));
      }
    }
  };
  shownSeams({ width, height, tiles }, tileset, open, (a, _side, b, step) => {
    mark(a, step);
    mark(b, step);
  });
  return [...windows].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([corner]) => corner);
}

/**
 * Run the ordinary brush first. Around the remaining seams try overlapping blocks,
 * strongest seams first. A block may remove seams but never move one to a clean edge.
 * Only cells supplied by the caller can change. Pins must be omitted from indices.
 */
export interface PatchHeal {
  changes: TileChange[];
  patches: number;
  extraSeamsRemoved: number;
  context?: { references: number; joins: number; handLaidSkipped: number | null; decided: { byContext: number; byReferences: number | null } };
}

export function healPatches(scn: Scenario, tileset: Tileset, indices: Iterable<number>, references?: readonly TerrainSample[]): PatchHeal {
  const cells = [...indices];
  const context = references && healContext(scn, tileset, references);
  // A stale lattice, or one describing less than half the ground, calls everything hand-laid: nothing can be told apart.
  const misses = context && hasIsom(scn) && isomReport(scn, tileset)?.stale === false ? latticeMisses(scn, tileset) : null;
  const handLaid = misses && misses.reduce((n, m) => n + m, 0) * 2 <= misses.length ? misses : null;
  const { protectedTiles, ...result } = patchHeal(scn, tileset, cells, context, handLaid);
  if (!context) return result;
  // What the context decided: the tiles laid otherwise than a heal without it would lay them, and, with
  // examples, otherwise than this map's own joins alone would. Spared hand-laid tiles are not compared.
  const open = handLaid ? cells.filter((at) => !handLaid[at]) : cells;
  const differ = (other: TileChange[]) => {
    const laid = new Map(result.changes.map((c) => [c.at, c.after]));
    const alt = new Map(other.map((c) => [c.at, c.after]));
    let n = 0;
    for (const at of new Set([...laid.keys(), ...alt.keys()])) if ((laid.get(at) ?? scn.tiles[at]) !== (alt.get(at) ?? scn.tiles[at])) n++;
    return n;
  };
  const byContext = differ(patchHeal(scn, tileset, open, undefined, null).changes);
  const byReferences = references!.length ? differ(patchHeal(scn, tileset, open, healContext(scn, tileset, []), null).changes) : null;
  return { ...result, context: { references: references!.length, joins: context.joins, handLaidSkipped: handLaid ? protectedTiles : null, decided: { byContext, byReferences } } };
}

function patchHeal(scn: Scenario, tileset: Tileset, indices: Iterable<number>, context: ReturnType<typeof healContext> | undefined, handLaid: Uint8Array | null) {
  const { width, height } = scn;
  let protectedTiles = 0;
  const tiles = scn.tiles.slice();
  const candidates = patchCandidates(tileset);
  const mega = (tile: number) => megatileForTile(tileset, tile);
  const open = new Set<number>();
  for (const at of indices) {
    if (handLaid?.[at]) { protectedTiles++; continue; }
    if (at >= 0 && at < tiles.length && tiles[at] === scn.editorTiles[at] && mega(tiles[at]) > 0) open.add(at);
  }
  for (const c of healTiles(scn, tileset, open, context?.cost)) tiles[c.at] = c.after;

  const offsets: Record<Side, number> = { left: -1, right: 1, top: -width, bottom: width };
  const corners = [0];
  if (width > 1) corners.push(1);
  if (height > 1) corners.push(...corners.map((i) => i + width));
  let patches = 0, extraSeamsRemoved = 0;
  for (const corner of patchWindows(width, height, tiles, tileset, open)) {
    const cells = corners.map((i) => corner + i).filter((at) => open.has(at) && candidates(scn.tiles[at]).length > 1);
    if (cells.length < 2) continue;
    const block: Cell[] = [];
    let lines = 0;
    for (const at of cells) {
      const base = mega(tiles[at]);
      const cell: Cell = { at, choices: [{ tile: tiles[at], mega: base, cost: context?.cost(at, tiles[at]) ?? 0 }], links: [] };
      const shared: { earlier: number; side: Side; visible: boolean }[] = [];
      const border: { side: Side; other: number; visible: boolean }[] = [];
      for (const side of SIDES) {
        if ((side === "left" && at % width === 0) || (side === "right" && at % width === width - 1)) continue;
        const next = at + offsets[side];
        if (next < 0 || next >= tiles.length) continue;
        const earlier = cells.indexOf(next);
        if (earlier >= block.length) continue; // counted by the later cell
        const other = mega(tiles[next]);
        if (other <= 0) continue;
        const step = seamStep(tileset, base, side, other);
        const visible = step > SEAM_SHOWS;
        if (visible) lines++;
        if (earlier < 0) {
          cell.choices[0].cost += edgeCost(step, visible);
          border.push({ side, other, visible });
        } else {
          shared.push({ earlier, side, visible });
        }
      }
      // Shortlist by fit to fixed neighbours only. A poor match to the current
      // interior edge is exactly what a coordinated change can repair.
      const alternatives: Choice[] = [];
      // Compare colours to the original, even across overlapping blocks.
      for (const { tile, mega: m, difference } of candidates(scn.tiles[at])) {
        if (m === base) continue;
        let cost = HEAL_GAIN + difference + (context?.cost(at, tile) ?? 0);
        for (const edge of border) {
          cost += edgeCost(seamStep(tileset, m, edge.side, edge.other), edge.visible);
          if (!Number.isFinite(cost)) break;
        }
        if (Number.isFinite(cost)) alternatives.push({ tile, mega: m, cost });
      }
      alternatives.sort((a, b) => a.cost - b.cost || a.tile - b.tile);
      cell.choices.push(...alternatives.slice(0, CHOICES - 1));
      for (const { earlier, side, visible } of shared) {
        const prev = block[earlier];
        const cost = cell.choices.map((a) => prev.choices.map((b) => edgeCost(seamStep(tileset, a.mega, side, b.mega), visible)));
        cell.links.push({ earlier, cost });
      }
      block.push(cell);
    }
    if (!lines) continue;
    const removed = improve(block, lines, tiles);
    if (removed) {
      patches++;
      extraSeamsRemoved += removed;
    }
  }
  const changes: TileChange[] = [];
  for (const at of open) if (tiles[at] !== scn.tiles[at]) changes.push({ at, before: scn.tiles[at], after: tiles[at] });
  return { changes: changes.sort((a, b) => a.at - b.at), patches, extraSeamsRemoved, protectedTiles };
}
