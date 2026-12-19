import { afterEach, describe, expect, it } from "vitest";
import { dataSetUnitGroups, installNames, setPluginDataSetGroups } from "../src/data/units";

// A data set with four types of its own past the game's 228 (no StarEdit race bits: grouped as Neutral by default).
const catalogue = {
  count: 232,
  extended: [
    { id: 228, race: "neutral" as const, building: false },
    { id: 229, race: "neutral" as const, building: false },
    { id: 230, race: "neutral" as const, building: true },
    { id: 231, race: "neutral" as const, building: true },
  ],
};

describe("palette.setDataSetGroups", () => {
  afterEach(() => installNames(null));

  it("replaces the default grouping of the data set's types, listing only types the data set has", () => {
    installNames(null, catalogue);
    expect(dataSetUnitGroups().map((g) => g.label)).toEqual(["Neutral Units", "Neutral Buildings"]);
    const remove = setPluginDataSetGroups([
      { race: "neutral", label: "Race A Units", units: [228, 999] },
      { race: "neutral", label: "Race B Units", units: [229] },
      { race: "neutral", label: "Empty", units: [500] },
      { race: "neutral", label: "Buildings", units: [230, 231] },
    ]);
    expect(dataSetUnitGroups()).toEqual([
      { race: "neutral", label: "Race A Units", units: [228] },
      { race: "neutral", label: "Race B Units", units: [229] },
      { race: "neutral", label: "Buildings", units: [230, 231] },
    ]);
    remove();
    expect(dataSetUnitGroups().map((g) => g.label)).toEqual(["Neutral Units", "Neutral Buildings"]);
  });

  it("falls back to the default grouping when none of the plugin's groups has a type of the data set", () => {
    installNames(null, catalogue);
    const remove = setPluginDataSetGroups([{ race: "neutral", label: "Nothing", units: [5] }]);
    expect(dataSetUnitGroups().map((g) => g.label)).toEqual(["Neutral Units", "Neutral Buildings"]);
    remove();
  });
});
