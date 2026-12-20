import { patchTilesetFiles, seamTilesetFiles } from "./support/seamTileset";
import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createScenario } from "../src/formats/chk/create";
import { parseScenario, tilesetIndex, type Scenario } from "../src/formats/chk/scenario";
import { loadMap } from "../src/formats/mpq/scm";
import { loadTileset, megatileForTile, tileGroupOf, type Tileset } from "../src/formats/tileset/decode";
import { TILESET_FILENAMES } from "../src/formats/tileset/load";
import { SEAM_SHOWS, seamStep } from "../src/editor/blend";
import { countSeams, healMiss, healTiles, kindKey, shownSeams } from "../src/editor/heal";
import { healPatches } from "../src/editor/healPatches";

/* ── A synthetic tileset ── */

const ts = loadTileset(seamTilesetFiles());
const [R, G, NR, R_TO_G, HALF, WALKABLE] = [0x20, 0x21, 0x22, 0x23, 0x24, 0x30];

function map(width: number, tiles: number[]): Scenario {
  const scn = createScenario({ name: "t", description: "", width, height: tiles.length / width, era: 0, tiles: Uint16Array.from(tiles) });
  scn.dirty.clear();
  return scn;
}
const all = (scn: Scenario) => Array.from({ length: scn.width * scn.height }, (_, i) => i);

describe("the Heal brush", () => {
  it("learns directional joins from the map or examples without changing the gameplay rules", () => {
    const files = seamTilesetFiles();
    // Two interchangeable ends of red ground. Give the second a different
    // interior with exactly the same edges as the first.
    files.vf4.fill(0);
    new DataView(files.cv5.buffer).setUint16(2 * 52 + 20 + 5 * 2, 6, true);
    new DataView(files.vx4.buffer).setUint16((6 * 16 + 5) * 2, 3 << 1, true);
    const tileset = loadTileset(files), alternate = 0x25;
    const scn = map(4, [R, R, G, G]);
    scn.isom = null;
    const example = map(4, [R, alternate, G, G]);
    const got = healPatches(scn, tileset, [1], [example]);
    expect(healPatches(scn, tileset, [1]).changes[0].after).toBe(R_TO_G);
    expect(got.changes).toEqual([{ at: 1, before: R, after: alternate }]);
    expect(got.context).toMatchObject({ references: 1, handLaidSkipped: null });
    // The one tile laid differs from what a plain heal lays, and from what this map's joins alone would choose.
    expect(got.context!.decided).toEqual({ byContext: 1, byReferences: 1 });
    expect(healPatches(scn, tileset, [1], []).context!.decided).toEqual({ byContext: 0, byReferences: null });
    expect(kindKey(tileset, alternate)).toBe(kindKey(tileset, R));
    const local = map(8, [R, R, G, R, alternate, G, G, G]);
    local.isom = null;
    expect(healPatches(local, tileset, [1], []).changes).toEqual(got.changes);
    expect([...scn.tiles]).toEqual([R, R, G, G]);
    expect([...example.tiles]).toEqual([R, alternate, G, G]);
  });

  it("charges the tile in place its context cost too, so a better fitting one can win on context alone", () => {
    // Red after green shows a seam no red tile can mend. With the tile in place costing more in context
    // than another red, the other is laid; were the tile in place free, nothing could ever beat it.
    const scn = map(3, [G, R, R]);
    expect(healTiles(scn, ts, [1], () => 5)).toEqual([]);
    expect(healTiles(scn, ts, [1], (_at, tile) => (tile === R ? 50 : 0))).toEqual([{ at: 1, before: R, after: NR }]);
  });

  it("lays the tile that joins, where the tileset has one that is the same to the game and the same ground", () => {
    // Red, red, green: the middle red ends on a green tile, and red-ending-on-green is in the tileset.
    const scn = map(3, [R, R, G]);
    expect(shownSeams(scn, ts, all(scn))).toBe(1);
    expect(healTiles(scn, ts, all(scn))).toEqual([{ at: 1, before: R, after: R_TO_G }]);
  });

  it("does not take a tile that plays differently, or one that is another kind of ground", () => {
    // Half red and half green ends on green as well, and its mean colour is nowhere near red.
    // The walkable copy of the right picture is in another group and walks: neither is offered.
    const scn = map(3, [R, R, G]);
    const changes = healTiles(scn, ts, all(scn));
    expect(changes.map((c) => c.after)).not.toContain(HALF);
    expect(changes.map((c) => c.after)).not.toContain(WALKABLE);
    // With the walkable one on the map there is no tile of its kind to trade it for.
    const walked = map(3, [R, WALKABLE, R]);
    expect(healTiles(walked, ts, all(walked))).toEqual([]);
  });

  it("leaves ground that joins as it was laid", () => {
    const scn = map(4, [R, NR, R, NR]);
    expect(shownSeams(scn, ts, all(scn))).toBe(0);
    expect(healTiles(scn, ts, all(scn))).toEqual([]);
  });

  it("heals only the cells it is given, against the ones beside them", () => {
    const scn = map(6, [R, R, G, R, R, G]);
    expect(healTiles(scn, ts, [1])).toEqual([{ at: 1, before: R, after: R_TO_G }]);
    expect(healTiles(scn, ts, [0, 3])).toEqual([]);
    expect(healTiles(scn, ts, all(scn)).map((c) => c.at)).toEqual([1, 4]);
  });

  it("leaves a placed doodad's tiles alone", () => {
    const scn = map(3, [R, R, G]);
    // The picture differs from the ground kept under it: a doodad stands on cell 1.
    scn.editorTiles[1] = NR;
    expect(healTiles(scn, ts, all(scn))).toEqual([]);
  });

  it("counts a join once, and only joins on the cells asked about", () => {
    const scn = map(3, [G, R, G]);
    expect(shownSeams(scn, ts, all(scn))).toBe(2);
    expect(shownSeams(scn, ts, [0])).toBe(1);
    expect(shownSeams(scn, ts, [1])).toBe(2);
  });

  it("counts the whole map's seams as the cells' count does, across rows too", () => {
    for (const [width, tiles] of [[3, [G, R, G]], [3, [R, R, G, G, R, R]], [2, [R, G, G, R, R, R]], [4, [R, NR, R, NR]]] as const) {
      const scn = map(width, [...tiles]);
      expect(countSeams(scn, ts), tiles.join()).toBe(shownSeams(scn, ts, all(scn)));
    }
    expect(countSeams(map(2, [R, G, G, R]), ts)).toBe(4);
  });

  it("says why it changed nothing: no seam, a doodad's seam, or no look-alike tile", () => {
    expect(healMiss(map(4, [R, NR, R, NR]), ts, [0, 1, 2, 3])).toEqual({ why: "none" });
    // A seam whose only tile Heal may change is a doodad's.
    const doodad = map(2, [R, G]);
    doodad.editorTiles[0] = NR;
    expect(healMiss(doodad, ts, [0])).toEqual({ why: "doodad", seams: 1 });
    // The walkable tile ends on green beside red, and has no other tile of its kind to trade for.
    const walked = map(2, [WALKABLE, R]);
    expect(healTiles(walked, ts, [0])).toEqual([]);
    expect(healMiss(walked, ts, [0])).toEqual({ why: "noMatch", seams: 1 });
  });
});

describe("healing neighbouring tiles together", () => {
  const set = loadTileset(patchTilesetFiles());
  const original = [0x20, 0x21, 0x30, 0x31];
  const square = () => map(2, original);

  it("gets past a local minimum with four simultaneous changes, without mutating the input", () => {
    const scn = square();
    expect(countSeams(scn, set)).toBe(2);
    expect(healTiles(scn, set, all(scn))).toEqual([]);
    const result = healPatches(scn, set, all(scn));
    expect(result).toEqual({
      patches: 1, extraSeamsRemoved: 2,
      changes: original.map((before, at) => ({ at, before, after: before + 2 })),
    });
    expect([...scn.tiles]).toEqual(original);
    expect(healPatches(scn, set, [0, 1, 2, 3, 3])).toEqual(result);
    const smooth = map(2, result.changes.map((c) => c.after));
    expect(countSeams(smooth, set)).toBe(0);
    expect(healPatches(smooth, set, all(smooth)).changes).toEqual([]);
  });

  it("scores fixed neighbours across the boundary and leaves doodads and omitted cells untouched", () => {
    const scn = square();
    for (const skip of all(scn)) {
      const partial = all(scn).filter((at) => at !== skip);
      expect(healPatches(scn, set, partial).changes).toEqual([]);
      const doodad = square();
      doodad.editorTiles[skip] = 0;
      expect(healPatches(doodad, set, all(scn)).changes).toEqual([]);
    }
    expect(healPatches(scn, set, [0, 1]).changes).toEqual([]);
    expect(healPatches(scn, set, [1, 2]).changes).toEqual([]);
  });

  it("handles a pair at the map edge and preserves the brush's single-tile fixes", () => {
    const row = map(2, original.slice(0, 2));
    expect(healPatches(row, set, all(row))).toMatchObject({ patches: 1, extraSeamsRemoved: 1 });
    const scn = map(3, [R, R, G]);
    expect(healPatches(scn, ts, [1])).toEqual({ changes: healTiles(scn, ts, [1]), patches: 0, extraSeamsRemoved: 0 });
  });

  it("rejects a matching edge that changes the interior pattern despite the same mean colour", () => {
    const files = patchTilesetFiles();
    // Swap two 120-red interior squares in the top left alternative for black
    // and 240-red. The average of the whole tile and every edge stay the same.
    files.wpe.set([240, 0, 0, 255], 4 * 4);
    const middle = 3 * 1024 + 5 * 64;
    files.vr4.fill(0, middle, middle + 64);
    files.vr4.fill(4, middle + 64, middle + 128);
    const scn = square();
    expect(healPatches(scn, loadTileset(files), all(scn)).changes).toEqual([]);
  });
});

/* ── The game's maps, where they are present ── */

const TILESET_DIR = join(import.meta.dirname, "..", "public", "tileset");
const FIXTURES = join(import.meta.dirname, "..", "fixtures", "maps");
const maps = existsSync(FIXTURES) ? readdirSync(FIXTURES).filter((f) => /\.sc[mx]$/i.test(f)) : [];
const have = maps.length > 0 && TILESET_FILENAMES.every((n) => existsSync(join(TILESET_DIR, `${n}.cv5`)));

describe.skipIf(!have)("healing the game's own maps", () => {
  const tilesets = new Map<number, Tileset>();
  const tilesetOf = (era: number) => {
    let tileset = tilesets.get(era);
    if (!tileset) {
      const part = (ext: string) => new Uint8Array(readFileSync(join(TILESET_DIR, `${TILESET_FILENAMES[era]}.${ext}`)));
      tileset = loadTileset({ cv5: part("cv5"), vf4: part("vf4"), vr4: part("vr4"), vx4: part("vx4"), wpe: part("wpe") });
      tilesets.set(era, tileset);
    }
    return tileset;
  };

  it("changes nothing the game could notice, touches little, and leaves fewer joins showing", async () => {
    for (const file of maps) {
      const scn = parseScenario((await loadMap(new Uint8Array(readFileSync(join(FIXTURES, file))))).chk);
      const tileset = tilesetOf(tilesetIndex(scn));
      const cells = all(scn);
      const before = shownSeams(scn, tileset, cells);
      const changes = healTiles(scn, tileset, cells);
      for (const c of changes) {
        // The same flags, minitile for minitile, in a group with the same flag word.
        const a = megatileForTile(tileset, c.before) * 16, b = megatileForTile(tileset, c.after) * 16;
        for (let m = 0; m < 16; m++) expect(tileset.megatileFlags[b + m], `${file} tile ${c.at}`).toBe(tileset.megatileFlags[a + m]);
        expect(tileset.groups[tileGroupOf(c.after, tileset.groups.length)].flags, `${file} tile ${c.at}`).toBe(tileset.groups[tileGroupOf(c.before, tileset.groups.length)].flags);
        // Not under a doodad.
        expect(scn.tiles[c.at], `${file} tile ${c.at}`).toBe(scn.editorTiles[c.at]);
        scn.tiles[c.at] = c.after;
      }
      expect(changes.length / cells.length, file).toBeLessThan(0.05);
      const after = shownSeams(scn, tileset, cells);
      expect(after, file).toBeLessThanOrEqual(before);
      expect(countSeams(scn, tileset), file).toBe(after);
      // A second pass finds little left to do: what could be mended was.
      expect(healTiles(scn, tileset, cells).length, file).toBeLessThanOrEqual(changes.length / 4 + 2);
    }
  }, 60_000);

  it("only removes seams beyond the ordinary brush, preserving gameplay on every map", async () => {
    for (const file of maps) {
      const scn = parseScenario((await loadMap(new Uint8Array(readFileSync(join(FIXTURES, file))))).chk);
      const tileset = tilesetOf(tilesetIndex(scn));
      const cells = all(scn);
      const lines = (tiles: Uint16Array) => {
        const found = new Set<string>();
        shownSeams({ ...scn, tiles }, tileset, cells, (at, side) => found.add(`${at}:${side}`));
        return found;
      };
      const single = scn.tiles.slice(), multi = scn.tiles.slice();
      for (const c of healTiles(scn, tileset, cells)) single[c.at] = c.after;
      const { changes, patches, extraSeamsRemoved } = healPatches(scn, tileset, cells);
      for (const c of changes) {
        expect(kindKey(tileset, c.after), file).toBe(kindKey(tileset, c.before));
        expect(scn.editorTiles[c.at], file).toBe(c.before);
        multi[c.at] = c.after;
      }
      const before = lines(single), after = lines(multi);
      expect([...after].filter((edge) => !before.has(edge)), file).toEqual([]);
      expect(before.size - after.size, file).toBe(extraSeamsRemoved);
      expect(extraSeamsRemoved, file).toBeGreaterThanOrEqual(patches);
    }
  }, 60_000);

  it("draws no line where it laid a tile that was not there before", async () => {
    const file = maps[0];
    const scn = parseScenario((await loadMap(new Uint8Array(readFileSync(join(FIXTURES, file))))).chk);
    const tileset = tilesetOf(tilesetIndex(scn));
    const steps = (at: number) => {
      const x = at % scn.width, y = (at / scn.width) | 0;
      let lines = 0;
      for (const [side, dx, dy] of [["left", -1, 0], ["top", 0, -1], ["right", 1, 0], ["bottom", 0, 1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= scn.width || ny >= scn.height) continue;
        const a = megatileForTile(tileset, scn.tiles[at]), b = megatileForTile(tileset, scn.tiles[ny * scn.width + nx]);
        if (a > 0 && b > 0 && seamStep(tileset, a, side, b) > SEAM_SHOWS) lines++;
      }
      return lines;
    };
    const cells = all(scn);
    const before = new Map(cells.map((at) => [at, steps(at)]));
    const changes = healTiles(scn, tileset, cells);
    for (const c of changes) scn.tiles[c.at] = c.after;
    // Every tile it changed has no more lines around it than it had.
    for (const c of changes) expect(steps(c.at), `tile ${c.at}`).toBeLessThanOrEqual(before.get(c.at)!);
  });
});
