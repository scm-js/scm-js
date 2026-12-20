/**
 * The unit types a declared race lists (`DataSetRace.units`): which race a mod's type belongs to is the mod's code, not
 * its files, so the data set says it, and the Units palette and the unit lists group by it under the race's name.
 */
import { afterEach, describe, expect, it } from "vitest";
import { unitCatalogue } from "../src/data/gameNames";
import { installDataSetRaces } from "../src/data/races";
import { dataSetUnitGroups, installNames, shownUnitGroups, starEditUnitGroups, unitGroupLabel } from "../src/data/units";
import { UnitFlag, type UnitsDat } from "../src/formats/dat/dat";
import { raceUnitIds } from "../src/formats/mod/races";
import { dataSetOf } from "../src/services/mapDataSet";
import type { AssetSource } from "../src/gamedata/source";

afterEach(() => { installNames(null); installDataSetRaces([]); });

/** A units table of 232 types: the game's 228 (Marine at 0, Command Center at 106 a building) and four of the set's own, 230 and 231 buildings. */
function load(): void {
  const count = 232, groupFlags = new Uint8Array(count), flags = new Uint32Array(count);
  for (const id of [106, 230, 231]) flags[id] = UnitFlag.Building;
  const units = { flingy: new Uint16Array(count), groupFlags, flags } as unknown as UnitsDat;
  installNames(null, unitCatalogue({ units }, null));
}

const labels = () => dataSetUnitGroups().map((g) => `${g.label}: ${g.units.join(" ")}`);

describe("races that list their units", () => {
  it("leave the default grouping alone when no race lists any", () => {
    load();
    installDataSetRaces([{ id: 69, name: "Askosi" }]);
    expect(labels()).toEqual(["Neutral Units: 228 229", "Neutral Buildings: 230 231"]);
  });

  it("group the types they list under the race's name, units then buildings, in the race's order", () => {
    load();
    installDataSetRaces([{ id: 69, name: "Askosi", units: [229, 231, 228, 999] }]);
    expect(labels()).toEqual(["Askosi Units: 229 228", "Askosi Buildings: 231", "Neutral Buildings: 230"]);
    const [units, buildings] = dataSetUnitGroups();
    expect(units).toMatchObject({ race: "neutral", dataSetRace: 69, building: false });
    expect(buildings).toMatchObject({ dataSetRace: 69, building: true });
  });

  it("file a race under the game's race it plays as", () => {
    load();
    installDataSetRaces([{ id: 70, name: "Bloodsummon", like: 0, units: [228] }]);
    expect(dataSetUnitGroups()[0]).toMatchObject({ race: "zerg", label: "Bloodsummon Units" });
  });

  it("take a game type out of StarEdit's groups when a race lists it", () => {
    load();
    expect(starEditUnitGroups().some((g) => g.units.includes(0))).toBe(true);
    installDataSetRaces([{ id: 69, name: "Askosi", units: [0, 106] }]);
    expect(starEditUnitGroups().some((g) => g.units.includes(0) || g.units.includes(106))).toBe(false);
    expect(labels().slice(0, 2)).toEqual(["Askosi Units: 0", "Askosi Buildings: 106"]);
  });

  it("work without a loaded units table, a building told by StarEdit's groups", () => {
    installDataSetRaces([{ id: 69, name: "Askosi", units: [0, 106] }]);
    expect(labels()).toEqual(["Askosi Units: 0", "Askosi Buildings: 106"]);
  });

  it("give a type two races list to the lower byte", () => {
    load();
    installDataSetRaces([{ id: 71, name: "Kogri", units: [228, 229] }, { id: 69, name: "Askosi", units: [228] }]);
    expect(labels()).toEqual(["Askosi Units: 228", "Kogri Units: 229", "Neutral Buildings: 230 231"]);
  });

  it("name the groups in the unit lists with the data set's name in front", () => {
    load();
    installDataSetRaces([{ id: 69, name: "Askosi", units: [228] }]);
    expect(shownUnitGroups("Cosmonarchy").find((g) => g.key === "dataset:Askosi Units")?.label).toBe("Cosmonarchy · Askosi Units");
    expect(unitGroupLabel(dataSetUnitGroups()[0])).toBe("Askosi Units");
  });
});

describe("raceUnitIds", () => {
  it("keeps whole numbers 0–65535 in order, once each, and reads anything else as none", () => {
    expect(raceUnitIds({ id: 69, name: "A", units: [3, 1, 3, -1, 1.5, "2", 65536, 65535] } as never)).toEqual([3, 1, 65535]);
    expect(raceUnitIds({ id: 69, name: "A", units: "228" } as never)).toEqual([]);
    expect(raceUnitIds({ id: 69, name: "A" })).toEqual([]);
  });
});

describe("a map's data set record", () => {
  it("names the races without their unit lists", () => {
    const source = { kind: "stored", profile: { id: "my-mod", name: "My Mod", races: [{ id: 69, name: "Askosi", units: [228] }] } } as unknown as AssetSource;
    expect(dataSetOf(source)?.races).toEqual([{ id: 69, name: "Askosi" }]);
  });
});
