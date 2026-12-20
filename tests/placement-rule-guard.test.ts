import { afterEach, describe, expect, it } from "vitest";
import { logEntries, resetLogForTests } from "../src/app/log";
import { guardedPlacementRule } from "../src/plugins/host/palette";
import { DEFAULT_PLACEMENT, type PlacementRuleContext } from "../src/editor/placement";

const ctx = (unitId: number) => ({ scenario: {} as never, tileset: null, options: DEFAULT_PLACEMENT, unitId, x: 0, y: 0 }) satisfies PlacementRuleContext;

describe("a plugin's placement rule", () => {
  afterEach(() => resetLogForTests());

  it("raises no objection when it throws, and its first failure is logged under the plugin's name", () => {
    const rule = guardedPlacementRule("Ships", () => { throw new Error("onWater is not defined"); });
    expect(rule(ctx(300))).toBeNull();
    expect(rule(ctx(301))).toBeNull();
    const errors = logEntries().filter((e) => e.level === "error");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ source: "Ships", data: { unitId: 300 } });
    expect(errors[0].message).toContain("onWater is not defined");
  });

  it("answers as the rule does when it does not throw", () => {
    const rule = guardedPlacementRule("Ships", ({ unitId }) => unitId === 300 ? { problem: "terrain", reason: "it goes on water only" } : null);
    expect(rule(ctx(300))).toEqual({ problem: "terrain", reason: "it goes on water only" });
    expect(rule(ctx(0))).toBeNull();
    expect(logEntries().filter((e) => e.level === "error")).toHaveLength(0);
  });
});
