/**
 * Blends cut from a map and laid in another (src/editor/handBlends.ts). The first suite runs on a synthetic tileset
 * where every drawn tile is hand-laid, so pieces stand on empty ground as in a palette map; the second needs the
 * extracted Jungle tileset, where the lattice tells ordinary ground from a blend, and is skipped without it.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { blendFit, blendWindow, clearPlace, cutBlends, handLaidMask, plainFit, rimSeams } from "../src/editor/handBlends";
import { HOLE } from "../src/editor/modTerrain/tileSheet";
import { stampTerrain } from "../src/editor/terrain";
import { createScenario } from "../src/formats/chk/create";
import type { Scenario } from "../src/formats/chk/scenario";
import { loadTileset, type Tileset } from "../src/formats/tileset/decode";
import { seamTilesetFiles } from "./support/seamTileset";

/** The seam tileset with a doodad group: 0x40 and 0x41 are doodad tiles, 0x20 red ground, 0x21 green. */
function tileset(): Tileset {
  const files = seamTilesetFiles();
  const cv5 = new Uint8Array(5 * 52);
  cv5.set(files.cv5);
  const group = cv5.subarray(4 * 52);
  group[0] = 1;
  group[20] = 3; group[22] = 3;
  return loadTileset({ ...files, cv5 });
}
const ts = tileset();
const [RED, GREEN, DOODAD, DOODAD_2] = [0x20, 0x21, 0x40, 0x41];

/** The same with red ground as a flat pair, so that a blend can be tried on it. */
function pairedTileset(): Tileset {
  const files = seamTilesetFiles();
  const cv5 = new Uint8Array(5 * 52);
  cv5.set(files.cv5);
  cv5.copyWithin(3 * 52, 2 * 52, 3 * 52);
  const group = cv5.subarray(4 * 52);
  group[0] = 1;
  group[20] = 3; group[22] = 3;
  return loadTileset({ ...files, cv5 });
}

/** Plain ground that is red throughout, and 0x42: near-red like the doodad tiles, but red that ends on green at its right. */
function slicedTileset(): Tileset {
  const files = seamTilesetFiles();
  const cv5 = new Uint8Array(5 * 52);
  cv5.set(files.cv5);
  for (let slot = 0; slot < 16; slot++) new DataView(cv5.buffer).setUint16(2 * 52 + 20 + slot * 2, 1, true);
  cv5.copyWithin(3 * 52, 2 * 52, 3 * 52);
  const group = cv5.subarray(4 * 52);
  group[0] = 1;
  group[20] = 3; group[22] = 3; group[24] = 4;
  return loadTileset({ ...files, cv5 });
}
const GREEN_END = 0x42;

function map(width: number, height: number, lay: (set: (x: number, y: number, tile: number) => void) => void): Scenario {
  const tiles = new Uint16Array(width * height);
  lay((x, y, tile) => { tiles[y * width + x] = tile; });
  return createScenario({ name: "t", description: "", width, height, era: 4, tiles });
}
const block = (set: (x: number, y: number, tile: number) => void, x0: number, y0: number, cols: number, rows: number, tile = DOODAD) => {
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) set(x0 + x, y0 + y, tile);
};

describe("blends: cutting them from a map", () => {
  it("names a side it was already sliced along: joins in a row that show, not a single one", () => {
    const sliced = slicedTileset();
    const cutOf = (ends: number[]) => cutBlends(map(32, 32, (set) => {
      block(set, 4, 4, 4, 4);
      for (const y of ends) set(7, 4 + y, GREEN_END);
    }), sliced).blends[0];
    expect(cutOf([])).toMatchObject({ shows: 0, cut: [] });
    expect(cutOf([1])).toMatchObject({ shows: 1, cut: [] });
    expect(cutOf([0, 2])).toMatchObject({ shows: 2, cut: [] });
    expect(cutOf([1, 2])).toMatchObject({ shows: 2, cut: ["right"] });
    // Which joins those are, as the block's cells.
    expect(plainFit(sliced, { cols: 2, rows: 2, ids: [DOODAD, GREEN_END, DOODAD, GREEN_END] })!.where).toEqual([{ cell: 1, side: "right" }, { cell: 3, side: "right" }]);
  });

  it("takes each piece on empty ground with its shape, and leaves empty ground a hole", () => {
    const scn = map(32, 32, (set) => {
      block(set, 2, 2, 4, 3);
      set(3, 3, 0); // nothing laid in its middle
      block(set, 20, 10, 3, 2, DOODAD_2);
    });
    const { blends, fields } = cutBlends(scn, ts);
    expect(fields).toEqual([]);
    expect(blends.map((b) => [b.x, b.y, b.cols, b.rows, b.cells])).toEqual([[2, 2, 4, 3, 11], [20, 10, 3, 2, 6]]);
    expect(blends[0].ids).toEqual([DOODAD, DOODAD, DOODAD, DOODAD, DOODAD, HOLE, DOODAD, DOODAD, DOODAD, DOODAD, DOODAD, DOODAD]);
    expect(blends[0]).toMatchObject({ doodadTiles: 11, enclosed: 0, blocked: 11, partlyBlocked: 0, seams: 0 });
    // Every side of both pieces is empty ground or the hole.
    expect(blends[1].open).toBe(10);
  });

  it("gives the same arrangement the same id wherever it is, and another a different one", () => {
    const scn = map(32, 32, (set) => {
      block(set, 1, 1, 3, 2);
      block(set, 10, 20, 3, 2);
      block(set, 20, 5, 2, 3);
    });
    // In the order they are met, row by row: the second copy is the last.
    const [a, c, b] = cutBlends(scn, ts).blends;
    expect(a.id).toMatch(/^[0-9a-f]{8}$/);
    expect(b.id).toBe(a.id);
    expect(c.id).not.toBe(a.id);
  });

  it("drops a stray few tiles, a line of tiles and ground laid flat, and lists what is too large as a field", () => {
    const scn = map(64, 32, (set) => {
      block(set, 1, 1, 2, 2); // four tiles
      block(set, 1, 6, 20, 1); // a palette's row
      block(set, 30, 1, 4, 4, RED); // flat ground, by hand
      block(set, 40, 10, 6, 5); // thirty tiles
    });
    expect(cutBlends(scn, ts).blends.map((b) => b.cells)).toEqual([30]);
    const cut = cutBlends(scn, ts, { max: 20 });
    expect(cut.blends).toEqual([]);
    expect(cut.fields).toEqual([{ x: 40, y: 10, cols: 6, rows: 5, cells: 30 }]);
  });

  it("takes pieces that stand apart on hand-laid plain ground as blends of their own, each with the ground beside it", () => {
    const paired = pairedTileset();
    const pieces = (gap: number) => map(32, 16, (set) => {
      block(set, 2, 2, 20, 6, RED);
      block(set, 4, 3, 4, 3);
      block(set, 8 + gap, 3, 3, 3, DOODAD_2);
    });
    expect(plainFit(paired, { cols: 1, rows: 1, ids: [DOODAD] })?.ground).toBeGreaterThan(1);
    expect(cutBlends(pieces(3), paired).blends.map((b) => [b.x, b.y, b.cols, b.rows, b.cells, b.doodadTiles])).toEqual([[3, 2, 6, 5, 30, 12], [10, 2, 5, 5, 25, 9]]);
    // Two tiles apart they are one blend, and its ground stays as its maker laid it.
    expect(cutBlends(pieces(2), paired).blends.map((b) => [b.x, b.y, b.cells, b.doodadTiles])).toEqual([[2, 2, 120, 21]]);
  });

  it("leaves a placed doodad's tiles out: they are the doodad's", () => {
    const scn = map(16, 16, (set) => block(set, 2, 2, 3, 3));
    scn.editorTiles[2 * 16 + 2] = RED; // the corner tile is a placed doodad's, over red ground
    expect(handLaidMask(scn, ts)[2 * 16 + 2]).toBe(0);
    expect(cutBlends(scn, ts).blends[0].cells).toBe(8);
  });

  it("takes a window of a map as one blend, pieces that do not touch included", () => {
    const scn = map(32, 32, (set) => {
      block(set, 2, 2, 2, 2);
      block(set, 6, 2, 2, 2);
    });
    const blend = blendWindow(scn, ts, { x0: 0, y0: 0, x1: 10, y1: 10 })!;
    expect([blend.x, blend.y, blend.cols, blend.rows, blend.cells]).toEqual([2, 2, 6, 2, 8]);
    expect(blend.ids.filter((id) => id === HOLE)).toHaveLength(4);
    expect(blendWindow(scn, ts, { x0: 20, y0: 20, x1: 30, y1: 30 })).toBeNull();
  });
});

describe("blends: laying one", () => {
  const blend = { cols: 3, rows: 2, ids: [DOODAD, DOODAD, DOODAD, DOODAD, HOLE, DOODAD] };

  it("says which cells it writes, what falls off the map and whose tiles are a doodad's", () => {
    const scn = map(8, 8, (set) => block(set, 0, 0, 8, 8, RED));
    const fit = blendFit(scn, ts, blend, 2, 3);
    expect(fit.cells).toEqual([3 * 8 + 2, 3 * 8 + 3, 3 * 8 + 4, 4 * 8 + 2, 4 * 8 + 4]);
    expect(fit).toMatchObject({ outside: 0, doodads: 0, joins: 12 });
    // The hole is beside four of its cells and is ground it does not write.
    expect(fit.rim).toContain(4 * 8 + 3);
    expect(blendFit(scn, ts, blend, 6, 7)).toMatchObject({ outside: 3, cells: [7 * 8 + 6, 7 * 8 + 7] });
    scn.editorTiles[3 * 8 + 3] = GREEN;
    expect(blendFit(scn, ts, blend, 2, 3).doodads).toBe(1);
  });

  it("counts what it would cut into or stand against, and finds the nearest clear place", () => {
    const paired = pairedTileset();
    const ground = plainFit(paired, blend)!.ground;
    const scn = map(16, 8, (set) => { block(set, 0, 0, 16, 8, RED); block(set, 4, 0, 1, 8, DOODAD_2); });
    expect(blendFit(scn, paired, blend, 6, 2)).toMatchObject({ covers: 0, against: 0 });
    expect(blendFit(scn, paired, blend, 5, 2)).toMatchObject({ covers: 0, against: 2 });
    expect(blendFit(scn, paired, blend, 3, 2)).toMatchObject({ covers: 1 });
    // Laying a tile over itself changes nothing.
    expect(blendFit(scn, paired, { cols: 1, rows: 1, ids: [DOODAD_2] }, 4, 2).covers).toBe(0);
    // Left of the wall it would stand against it; one tile further is clear, on either side.
    expect(clearPlace(scn, paired, blend, 3, 2, ground)).toEqual({ x: 0, y: 2 });
    expect(clearPlace(scn, paired, blend, 5, 2, ground)).toEqual({ x: 6, y: 2 });
    const taken = new Uint8Array(16 * 8);
    taken[2 * 16 + 6] = 1;
    // Beside the taken tile is not clear either.
    expect(clearPlace(scn, paired, blend, 5, 2, ground, taken)).toEqual({ x: 7, y: 3 });
    expect(clearPlace(scn, paired, blend, 5, 2, ground, new Uint8Array(16 * 8).fill(1))).toBeNull();
    expect(clearPlace(scn, paired, { cols: 20, rows: 1, ids: Array(20).fill(DOODAD) }, 0, 0, ground)).toBeNull();
  });

  it("counts the joins with the ground beside it that show, and none against empty ground", () => {
    const cells = [3 * 8 + 3, 3 * 8 + 4];
    // The doodad tiles are near-red: beside red ground nothing shows, beside green every join does.
    const onRed = map(8, 8, (set) => { block(set, 0, 0, 8, 8, RED); block(set, 3, 3, 2, 1); });
    const onGreen = map(8, 8, (set) => { block(set, 0, 0, 8, 8, GREEN); block(set, 3, 3, 2, 1); });
    const onNothing = map(8, 8, (set) => block(set, 3, 3, 2, 1));
    expect(rimSeams(onRed, ts, cells)).toBe(0);
    expect(rimSeams(onGreen, ts, cells)).toBe(6);
    expect(rimSeams(onNothing, ts, cells)).toBe(0);
  });

  it("has no plain ground to try a blend on in a tileset without a flat pair", () => {
    expect(plainFit(ts, blend)).toBeNull();
  });
});

const TILESET_DIR = join(import.meta.dirname, "..", "public", "tileset");
const have = existsSync(join(TILESET_DIR, "jungle.cv5"));

describe.skipIf(!have)("blends: against the Jungle tileset", () => {
  let jungle: Tileset;
  const load = () => {
    if (jungle) return jungle;
    const part = (ext: string) => new Uint8Array(readFileSync(join(TILESET_DIR, `jungle.${ext}`)));
    return (jungle = loadTileset({ cv5: part("cv5"), vf4: part("vf4"), vr4: part("vr4"), vx4: part("vx4"), wpe: part("wpe") }));
  };
  /** A map of plain ground: the flat pair whose CV5 index is `ground`. */
  const plain = (ground: number, width = 32, height = 32) => {
    const real = load();
    const group = real.groups.findIndex((g) => g.index === ground);
    const scn = createScenario({ name: "t", description: "", width, height, era: 4, tiles: new Uint16Array(width * height) });
    let seed = 7;
    const random = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32;
    for (const c of stampTerrain(scn, real, { group }, Array.from({ length: width * height }, (_, i) => i), random)) scn.tiles[c.at] = scn.editorTiles[c.at] = c.after;
    return scn;
  };
  /** A doodad tile of the tileset: one whose group is a doodad's and draws something. */
  const doodadTile = () => {
    const real = load();
    const group = real.groups.findIndex((g, i) => i >= 1024 && g.index === 1 && g.megatiles[0] > 0);
    return group << 4;
  };
  const DIRT = 2;

  it("tells ground the isometric brush laid from a doodad tile put down as ground", () => {
    const scn = plain(DIRT);
    expect(cutBlends(scn, load()).blends).toEqual([]);
    for (let y = 10; y < 13; y++) for (let x = 10; x < 14; x++) scn.tiles[y * 32 + x] = scn.editorTiles[y * 32 + x] = doodadTile();
    const [blend] = cutBlends(scn, load()).blends;
    expect([blend.x, blend.y, blend.cols, blend.rows, blend.cells, blend.doodadTiles]).toEqual([10, 10, 4, 3, 12, 12]);
  });

  it("takes the ordinary ground a blend closes in along with it", () => {
    const scn = plain(DIRT);
    for (let y = 8; y < 14; y++) for (let x = 8; x < 14; x++) {
      if (x === 8 || x === 13 || y === 8 || y === 13) scn.tiles[y * 32 + x] = scn.editorTiles[y * 32 + x] = doodadTile();
    }
    const [blend] = cutBlends(scn, load()).blends;
    expect(blend).toMatchObject({ cols: 6, rows: 6, cells: 36, doodadTiles: 20, enclosed: 16 });
    expect(blend.ids).not.toContain(HOLE);
  });

  it("finds the plain ground a block sits on by laying it there", () => {
    const scn = plain(DIRT, 8, 8);
    const dirt = { cols: 4, rows: 2, ids: Array.from(scn.tiles.slice(0, 4)).concat(Array.from(scn.tiles.slice(8, 12))) };
    expect(plainFit(load(), dirt)).toEqual({ ground: DIRT, joins: 12, shows: 0, where: [] });
  });
});
