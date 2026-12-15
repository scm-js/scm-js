import { describe, expect, it } from "vitest";
import { addPlacementRule, checkPlacement, DEFAULT_PLACEMENT } from "../src/editor/placement";

describe("placement rules a plugin adds", () => {
  const scn = { units: [], width: 8, height: 8, tiles: new Uint16Array(64) } as never;
  it("are asked after the built-in checks, get the options, and go away when removed", () => {
    const seen: boolean[] = [];
    const remove = addPlacementRule(({ unitId, options }) => {
      seen.push(options.checkTerrain);
      return unitId === 300 && options.checkTerrain ? { problem: "terrain", reason: "it goes on water only" } : null;
    });
    expect(checkPlacement(scn, null, null, DEFAULT_PLACEMENT, 300, 64, 64)).toEqual({ problem: "terrain", blocker: -1, reason: "it goes on water only" });
    expect(checkPlacement(scn, null, null, DEFAULT_PLACEMENT, 0, 64, 64).problem).toBeNull();
    expect(checkPlacement(scn, null, null, { ...DEFAULT_PLACEMENT, checkTerrain: false }, 300, 64, 64).problem).toBeNull();
    expect(seen).toEqual([true, true, false]);
    remove();
    expect(checkPlacement(scn, null, null, DEFAULT_PLACEMENT, 300, 64, 64).problem).toBeNull();
  });
  it("a rule that throws counts as no objection", () => {
    const remove = addPlacementRule(() => { throw new Error("broken rule"); });
    expect(checkPlacement(scn, null, null, DEFAULT_PLACEMENT, 300, 64, 64).problem).toBeNull();
    remove();
  });
});
