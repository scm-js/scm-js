/** Evidence for one contextual Heal pass. Only smooth, directed joins vote.
 * Never select a tile here. The ordinary Heal brush owns the gameplay, colour
 * and visible seam constraints. */
import type { Scenario } from "../formats/chk/scenario";
import { DOODAD_GROUP_INDEX, megatileForTile, type Tileset } from "../formats/tileset/decode";
import { SEAM_SHOWS, seamStep } from "./blend";

export interface TerrainSample { tiles: ArrayLike<number>; width: number; height: number }

export function healContext(scn: Scenario, ts: Tileset, references: readonly TerrainSample[]) {
  const across = new Map<number, number>(), down = new Map<number, number>();
  const pair = (a: number, b: number) => a * 65536 + b;
  function record(a: number, b: number, side: "right" | "bottom") {
    if (ts.groups[a >>> 4]?.index === DOODAD_GROUP_INDEX || ts.groups[b >>> 4]?.index === DOODAD_GROUP_INDEX) return;
    const m = megatileForTile(ts, a), n = megatileForTile(ts, b);
    if (!m || !n || seamStep(ts, m, side, n) > SEAM_SHOWS) return;
    const table = side === "right" ? across : down;
    const key = pair(a, b);
    table.set(key, (table.get(key) ?? 0) + 1);
  }
  for (const { tiles, width, height } of [scn, ...references]) {
    for (let i = 0; i < width * height; i++) {
      if (i % width + 1 < width) record(tiles[i], tiles[i + 1], "right");
      if (i + width < width * height) record(tiles[i], tiles[i + width], "bottom");
    }
  }

  const { tiles, width, height } = scn;
  const nearby = new Map<number, number>();
  let last = -1;
  // Prefer tiles already present in a seven-tile neighbourhood and transitions
  // seen on the same side. Diminishing returns keep a large map from dominating.
  const cost = (at: number, tile: number) => {
    const x = at % width, y = Math.floor(at / width);
    if (last !== at) {
      last = at;
      nearby.clear();
      for (let j = Math.max(0, y - 3); j <= Math.min(height - 1, y + 3); j++) {
        for (let i = Math.max(0, x - 3); i <= Math.min(width - 1, x + 3); i++) {
          const k = j * width + i;
          if (k !== at && scn.editorTiles[k] === tiles[k]) nearby.set(tiles[k], (nearby.get(tiles[k]) ?? 0) + 1);
        }
      }
    }
    let score = 2 / (1 + (nearby.get(tile) ?? 0));
    if (x) score += 1 / (1 + (across.get(pair(tiles[at - 1], tile)) ?? 0));
    if (x + 1 < width) score += 1 / (1 + (across.get(pair(tile, tiles[at + 1])) ?? 0));
    if (y) score += 1 / (1 + (down.get(pair(tiles[at - width], tile)) ?? 0));
    if (y + 1 < height) score += 1 / (1 + (down.get(pair(tile, tiles[at + width])) ?? 0));
    return score;
  };
  return { cost, joins: across.size + down.size };
}
