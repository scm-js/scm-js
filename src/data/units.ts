import { msg, t, translate } from "../i18n";
import { raceUnitIds } from "../formats/mod/races";
import { dataSetRaces } from "./races";
/** Unit type catalogue: StarEdit names by units.dat id, and the palette's grouping of them. */

export type RaceKey = "terran" | "zerg" | "protoss" | "neutral";

/** StarEdit's display names, indexed by units.dat id (0–227). */
export const UNIT_NAMES: readonly string[] = [
  msg("Terran Marine"), msg("Terran Ghost"), msg("Terran Vulture"), msg("Terran Goliath"), msg("Goliath Turret"),
  msg("Terran Siege Tank (Tank Mode)"), msg("Siege Tank Turret (Tank Mode)"), msg("Terran SCV"), msg("Terran Wraith"), msg("Terran Science Vessel"),
  msg("Gui Montag (Firebat)"), msg("Terran Dropship"), msg("Terran Battlecruiser"), msg("Spider Mine"), msg("Nuclear Missile"),
  msg("Terran Civilian"), msg("Sarah Kerrigan (Ghost)"), msg("Alan Schezar (Goliath)"), msg("Alan Schezar Turret"), msg("Jim Raynor (Vulture)"),
  msg("Jim Raynor (Marine)"), msg("Tom Kazansky (Wraith)"), msg("Magellan (Science Vessel)"), msg("Edmund Duke (Tank Mode)"), msg("Edmund Duke Turret (Tank Mode)"),
  msg("Edmund Duke (Siege Mode)"), msg("Edmund Duke Turret (Siege Mode)"), msg("Arcturus Mengsk (Battlecruiser)"), msg("Hyperion (Battlecruiser)"), msg("Norad II (Battlecruiser)"),
  msg("Terran Siege Tank (Siege Mode)"), msg("Siege Tank Turret (Siege Mode)"), msg("Terran Firebat"), msg("Scanner Sweep"), msg("Terran Medic"),
  msg("Zerg Larva"), msg("Zerg Egg"), msg("Zerg Zergling"), msg("Zerg Hydralisk"), msg("Zerg Ultralisk"),
  msg("Zerg Broodling"), msg("Zerg Drone"), msg("Zerg Overlord"), msg("Zerg Mutalisk"), msg("Zerg Guardian"),
  msg("Zerg Queen"), msg("Zerg Defiler"), msg("Zerg Scourge"), msg("Torrasque (Ultralisk)"), msg("Matriarch (Queen)"),
  msg("Infested Terran"), msg("Infested Kerrigan (Infested Terran)"), msg("Unclean One (Defiler)"), msg("Hunter Killer (Hydralisk)"), msg("Devouring One (Zergling)"),
  msg("Kukulza (Mutalisk)"), msg("Kukulza (Guardian)"), msg("Yggdrasill (Overlord)"), msg("Terran Valkyrie"), msg("Mutalisk Cocoon"),
  msg("Protoss Corsair"), msg("Protoss Dark Templar"), msg("Zerg Devourer"), msg("Protoss Dark Archon"), msg("Protoss Probe"),
  msg("Protoss Zealot"), msg("Protoss Dragoon"), msg("Protoss High Templar"), msg("Protoss Archon"), msg("Protoss Shuttle"),
  msg("Protoss Scout"), msg("Protoss Arbiter"), msg("Protoss Carrier"), msg("Protoss Interceptor"), msg("Protoss Dark Templar (Hero)"),
  msg("Zeratul (Dark Templar)"), msg("Tassadar/Zeratul (Archon)"), msg("Fenix (Zealot)"), msg("Fenix (Dragoon)"), msg("Tassadar (Templar)"),
  msg("Mojo (Scout)"), msg("Warbringer (Reaver)"), msg("Gantrithor (Carrier)"), msg("Protoss Reaver"), msg("Protoss Observer"),
  msg("Protoss Scarab"), msg("Danimoth (Arbiter)"), msg("Aldaris (Templar)"), msg("Artanis (Scout)"), msg("Rhynadon (Badlands Critter)"),
  msg("Bengalaas (Jungle Critter)"), msg("Cargo Ship (Unused)"), msg("Mercenary Gunship (Unused)"), msg("Scantid (Desert Critter)"), msg("Kakaru (Twilight Critter)"),
  msg("Ragnasaur (Ashworld Critter)"), msg("Ursadon (Ice World Critter)"), msg("Lurker Egg"), msg("Raszagal (Corsair)"), msg("Samir Duran (Ghost)"),
  msg("Alexei Stukov (Ghost)"), msg("Map Revealer"), msg("Gerard DuGalle (Battlecruiser)"), msg("Zerg Lurker"), msg("Infested Duran"),
  msg("Disruption Web"), msg("Terran Command Center"), msg("Terran Comsat Station"), msg("Terran Nuclear Silo"), msg("Terran Supply Depot"),
  msg("Terran Refinery"), msg("Terran Barracks"), msg("Terran Academy"), msg("Terran Factory"), msg("Terran Starport"),
  msg("Terran Control Tower"), msg("Terran Science Facility"), msg("Terran Covert Ops"), msg("Terran Physics Lab"), msg("Starbase (Unused)"),
  msg("Terran Machine Shop"), msg("Repair Bay (Unused)"), msg("Terran Engineering Bay"), msg("Terran Armory"), msg("Terran Missile Turret"),
  msg("Terran Bunker"), msg("Norad II (Crashed)"), msg("Ion Cannon"), msg("Uraj Crystal"), msg("Khalis Crystal"),
  msg("Zerg Infested Command Center"), msg("Zerg Hatchery"), msg("Zerg Lair"), msg("Zerg Hive"), msg("Zerg Nydus Canal"),
  msg("Zerg Hydralisk Den"), msg("Zerg Defiler Mound"), msg("Zerg Greater Spire"), msg("Zerg Queen's Nest"), msg("Zerg Evolution Chamber"),
  msg("Zerg Ultralisk Cavern"), msg("Zerg Spire"), msg("Zerg Spawning Pool"), msg("Zerg Creep Colony"), msg("Zerg Spore Colony"),
  msg("Unused Zerg Building 1"), msg("Zerg Sunken Colony"), msg("Zerg Overmind (With Shell)"), msg("Zerg Overmind"), msg("Zerg Extractor"),
  msg("Mature Chrysalis"), msg("Zerg Cerebrate"), msg("Zerg Cerebrate Daggoth"), msg("Unused Zerg Building 2"), msg("Protoss Nexus"),
  msg("Protoss Robotics Facility"), msg("Protoss Pylon"), msg("Protoss Assimilator"), msg("Unused Protoss Building 1"), msg("Protoss Observatory"),
  msg("Protoss Gateway"), msg("Unused Protoss Building 2"), msg("Protoss Photon Cannon"), msg("Protoss Citadel of Adun"), msg("Protoss Cybernetics Core"),
  msg("Protoss Templar Archives"), msg("Protoss Forge"), msg("Protoss Stargate"), msg("Stasis Cell/Prison"), msg("Protoss Fleet Beacon"),
  msg("Protoss Arbiter Tribunal"), msg("Protoss Robotics Support Bay"), msg("Protoss Shield Battery"), msg("Khaydarin Crystal Formation"), msg("Protoss Temple"),
  msg("Xel'Naga Temple"), msg("Mineral Field (Type 1)"), msg("Mineral Field (Type 2)"), msg("Mineral Field (Type 3)"), msg("Cave (Unused)"),
  msg("Cave-in (Unused)"), msg("Cantina (Unused)"), msg("Mining Platform (Unused)"), msg("Independent Command Center (Unused)"), msg("Independent Starport (Unused)"),
  msg("Independent Jump Gate (Unused)"), msg("Ruins (Unused)"), msg("Khaydarin Crystal Formation (Unused)"), msg("Vespene Geyser"), msg("Warp Gate"),
  msg("Psi Disrupter"), msg("Zerg Marker"), msg("Terran Marker"), msg("Protoss Marker"), msg("Zerg Beacon"),
  msg("Terran Beacon"), msg("Protoss Beacon"), msg("Zerg Flag Beacon"), msg("Terran Flag Beacon"), msg("Protoss Flag Beacon"),
  msg("Power Generator"), msg("Overmind Cocoon"), msg("Dark Swarm"), msg("Floor Missile Trap"), msg("Floor Hatch (Unused)"),
  msg("Left Upper Level Door"), msg("Right Upper Level Door"), msg("Left Pit Door"), msg("Right Pit Door"), msg("Floor Gun Trap"),
  msg("Left Wall Missile Trap"), msg("Left Wall Flame Trap"), msg("Right Wall Missile Trap"), msg("Right Wall Flame Trap"), msg("Start Location"),
  msg("Flag"), msg("Young Chrysalis"), msg("Psi Emitter"), msg("Data Disk"), msg("Khaydarin Crystal"),
  msg("Mineral Cluster Type 1"), msg("Mineral Cluster Type 2"), msg("Protoss Vespene Gas Orb Type 1"), msg("Protoss Vespene Gas Orb Type 2"), msg("Zerg Vespene Gas Sac Type 1"),
  msg("Zerg Vespene Gas Sac Type 2"), msg("Terran Vespene Gas Tank Type 1"), msg("Terran Vespene Gas Tank Type 2"),
];

export const UNIT_TYPE_COUNT = UNIT_NAMES.length;

export const START_LOCATION = 214;

/**
 * Names read out of the loaded game data (`data/gameNames.ts#namesFromAssets`), one slot per
 * id, `null` where the built-in table applies. Installed by the unit loader when the tables
 * arrive and cleared when they are dropped, so `unitName` and its siblings follow whatever
 * data set is in use without every caller being told.
 */
export interface LoadedNames {
  units: readonly (string | null)[];
  weapons: readonly (string | null)[];
  upgrades: readonly (string | null)[];
  techs: readonly (string | null)[];
}

let loadedNames: LoadedNames | null = null;

/**
 * What the loaded data set has beyond StarEdit's palette: how many types its units.dat
 * holds, and the ones the palette lists by the data's own race and building — those past
 * the game's 228, and before them any of the game's types the data set renamed into
 * something StarEdit's group for that id no longer describes (`gameNames.ts#unitCatalogue`).
 * A data set made from the game's own files has none.
 */
export interface UnitCatalogue {
  count: number;
  extended: readonly { id: number; race: RaceKey; building: boolean }[];
  /** Every type the data set's units.dat flags as a building, for the types a declared race lists (`DataSetRace.units`). */
  buildings?: ReadonlySet<number>;
}

let loadedCatalogue: UnitCatalogue | null = null;

/** Put the names the data gives in front of the tables here (`null` goes back to the tables alone), with what the data has past the game's types. */
export function installNames(names: LoadedNames | null, catalogue: UnitCatalogue | null = null): void {
  loadedNames = names;
  loadedCatalogue = catalogue;
}

/**
 * How many unit types the loaded data set has: 228 for the game's own files (and when
 * nothing is loaded), more for a data set whose units.dat is wider. Ids from 228 on have
 * no per-map settings — the CHK format's settings sections hold 228 — but can be placed.
 */
export function unitTypeCount(): number {
  return Math.max(UNIT_NAMES.length, loadedCatalogue?.count ?? 0);
}

/**
 * StarEdit's groups less the types the data set groups itself (a mod's Zerg unit in the slot
 * of a Terran building, a type one of its declared races lists): `UNIT_GROUPS` as it is for
 * the game's own data.
 */
export function starEditUnitGroups(): UnitGroup[] {
  const moved = new Set((loadedCatalogue?.extended ?? []).filter((u) => u.id < UNIT_NAMES.length).map((u) => u.id));
  for (const id of raceClaims().keys()) if (id < UNIT_NAMES.length) moved.add(id);
  if (moved.size === 0) return UNIT_GROUPS;
  return UNIT_GROUPS.map((g) => ({ ...g, units: g.units.filter((id) => !moved.has(id)) })).filter((g) => g.units.length > 0);
}

interface RaceWithUnits { id: number; name: string; like?: 0 | 1 | 2; units: readonly number[] }

/**
 * The races the data set in use declares (`data/races.ts`, installed with the session's source, so they always belong to
 * the data set in use) that list unit types of their own (`DataSetRace.units`).
 */
function racesWithUnits(): RaceWithUnits[] {
  return dataSetRaces().map((r) => ({ id: r.id, name: r.name, ...(r.like !== undefined ? { like: r.like } : {}), units: raceUnitIds(r) })).filter((r) => r.units.length > 0).sort((a, b) => a.id - b.id);
}

/** Which declared race lists each type, among the types the data set has: the first race (by byte) to list it. */
function raceClaims(races: readonly RaceWithUnits[] = racesWithUnits()): Map<number, RaceWithUnits> {
  const claims = new Map<number, RaceWithUnits>();
  const count = unitTypeCount();
  for (const race of races) for (const id of race.units) if (id < count && !claims.has(id)) claims.set(id, race);
  return claims;
}

/** Whether a type is a building: the data set's units.dat where it was read, else StarEdit's groups for the game's types. */
function isBuildingType(id: number): boolean {
  if (loadedCatalogue?.buildings) return loadedCatalogue.buildings.has(id);
  const own = loadedCatalogue?.extended.find((u) => u.id === id);
  if (own) return own.building;
  return UNIT_GROUPS.some((g) => g.label.endsWith(" Buildings") && g.units.includes(id));
}

const LIKE_RACE: Record<0 | 1 | 2, RaceKey> = { 0: "zerg", 1: "terran", 2: "protoss" };

/**
 * The palette groups for the types the data set groups itself; empty for the game's own data. First each
 * declared race that lists types (`DataSetRace.units`): its units, then its buildings, in the order the race lists them.
 * Then the rest — the types past the game's 228 and any it moved that no race lists — by race and building, in id order.
 */
export function dataSetUnitGroups(): UnitGroup[] {
  const extended = loadedCatalogue?.extended ?? [];
  const races = racesWithUnits();
  const claims = raceClaims(races);
  const out: UnitGroup[] = [];
  for (const race of races) {
    const mine = race.units.filter((id) => claims.get(id) === race);
    for (const building of [false, true]) {
      const units = mine.filter((id) => isBuildingType(id) === building);
      if (units.length > 0) out.push({ race: race.like !== undefined ? LIKE_RACE[race.like] : "neutral", label: `${race.name} ${building ? "Buildings" : "Units"}`, units, dataSetRace: race.id, building });
    }
  }
  for (const race of ["terran", "zerg", "protoss", "neutral"] as const) {
    for (const building of [false, true]) {
      const units = extended.filter((u) => u.race === race && u.building === building && !claims.has(u.id)).map((u) => u.id);
      if (units.length > 0) out.push({ race, label: DATA_SET_GROUP_LABELS[race][building ? 1 : 0], units });
    }
  }
  return out;
}

/**
 * Every group a unit list shows, as shown: StarEdit's, then the data set's own with its
 * name in front (`dataSet`, the data set's name). Built per call: the names and the data
 * set's types follow what is loaded.
 */
export function shownUnitGroups(dataSet: string): { key: string; label: string; race: RaceKey; units: number[] }[] {
  return [
    ...starEditUnitGroups().map((g) => ({ key: g.label, label: unitGroupLabel(g), race: g.race, units: g.units })),
    ...dataSetUnitGroups().map((g) => ({ key: `dataset:${g.label}`, label: `${dataSet} · ${unitGroupLabel(g)}`, race: g.race, units: g.units })),
  ];
}

const DATA_SET_GROUP_LABELS: Record<RaceKey, readonly [string, string]> = {
  terran: [msg("Terran Units"), msg("Terran Buildings")],
  zerg: [msg("Zerg Units"), msg("Zerg Buildings")],
  protoss: [msg("Protoss Units"), msg("Protoss Buildings")],
  neutral: [msg("Neutral Units"), msg("Neutral Buildings")],
};

/** The names currently in front of the tables, or null when the data's are the game's own or nothing is loaded. */
export function currentLoadedNames(): LoadedNames | null {
  return loadedNames;
}

/** A unit type's display name: the loaded data's where it differs from the game's own, else StarEdit's. */
export function unitName(id: number): string {
  return loadedNames?.units[id] ?? UNIT_NAMES[id] ?? `Unit #${id}`;
}

/**
 * `unitName` in the user's language, for the chrome. The English name stays the
 * vocabulary of the text trigger format and the plugin API (`unitName`); a name the
 * game data supplied has no catalogue entry and shows as the data spells it.
 */
export const unitLabel = (id: number) => translate(unitName(id));
export const upgradeLabel = (id: number) => translate(upgradeName(id));
export const techLabel = (id: number) => translate(techName(id));

export interface UnitGroup {
  race: RaceKey;
  /** In English: StarEdit's group name, or a declared race's name and "Units" or "Buildings". */
  label: string;
  /** units.dat ids, in palette order. */
  units: number[];
  /** For a group of a race the data set declares: the race's byte (`DataSetRace.id`). */
  dataSetRace?: number;
  /** For a group of a race the data set declares: whether it holds the race's buildings. */
  building?: boolean;
}

/** A group's heading in the user's language: a declared race's name stays as the data set spells it. */
export function unitGroupLabel(g: UnitGroup): string {
  if (g.dataSetRace === undefined) return translate(g.label);
  const race = dataSetRaces().find((r) => r.id === g.dataSetRace)?.name ?? g.label;
  return g.building ? t("{race} Buildings", { race }) : t("{race} Units", { race });
}

/** SCMDraft-style palette grouping. Every id 0–227 appears exactly once (see tests/dat.test.ts). */
export const UNIT_GROUPS: UnitGroup[] = [
  { race: "terran", label: msg("Terran Units"), units: [0, 1, 2, 3, 5, 30, 7, 8, 9, 11, 12, 32, 34, 58, 15, 13, 14] },
  { race: "terran", label: msg("Terran Buildings"), units: [106, 107, 108, 109, 110, 111, 112, 113, 120, 114, 115, 116, 117, 118, 122, 123, 124, 125] },
  { race: "terran", label: msg("Terran Heroes"), units: [20, 19, 16, 21, 22, 28, 29, 17, 10, 23, 25, 27, 99, 100, 102] },
  { race: "zerg", label: msg("Zerg Units"), units: [35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 50, 103, 62, 59, 97] },
  { race: "zerg", label: msg("Zerg Buildings"), units: [131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 141, 142, 143, 144, 146, 149, 130] },
  { race: "zerg", label: msg("Zerg Heroes"), units: [48, 49, 51, 52, 53, 54, 55, 56, 57, 104] },
  { race: "protoss", label: msg("Protoss Units"), units: [64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 83, 85, 84, 61, 63, 60] },
  { race: "protoss", label: msg("Protoss Buildings"), units: [154, 155, 156, 157, 159, 160, 162, 163, 164, 165, 166, 167, 169, 170, 171, 172] },
  { race: "protoss", label: msg("Protoss Heroes"), units: [74, 75, 76, 77, 78, 79, 80, 81, 82, 86, 87, 88, 98] },
  { race: "neutral", label: msg("Critters"), units: [89, 90, 93, 94, 95, 96] },
  { race: "neutral", label: msg("Resources"), units: [176, 177, 178, 188] },
  { race: "neutral", label: msg("Powerups"), units: [215, 216, 217, 218, 219, 128, 129, 220, 221, 222, 223, 224, 225, 226, 227] },
  {
    race: "neutral",
    label: msg("Special"),
    units: [214, 101, 183, 194, 195, 196, 197, 198, 199, 191, 192, 193, 175, 174, 190, 127, 148, 147, 201, 151, 152, 173, 189, 200, 150, 168, 126, 202, 105, 33],
  },
  {
    race: "neutral",
    label: msg("Installation Doodads"),
    units: [186, 203, 209, 210, 211, 212, 213, 205, 206, 207, 208, 204, 187],
  },
  {
    race: "neutral",
    label: msg("Turrets & Unused"),
    units: [4, 6, 18, 24, 26, 31, 91, 92, 119, 121, 145, 153, 158, 161, 179, 180, 181, 182, 184, 185],
  },
];

export const RACE_LABEL: Record<RaceKey, string> = {
  terran: msg("Terran"),
  zerg: msg("Zerg"),
  protoss: msg("Protoss"),
  neutral: msg("Neutral"),
};

/**
 * StarEdit's upgrade names by upgrades.dat id (0–60); 46 exist in the original game, Brood War
 * added the rest. The order is the game's (`upgrades.dat`'s `label` column, pinned against the
 * real file in `tests/names.test.ts`): the armour upgrades first, then the weapons, then Plasma
 * Shields at 15 — an earlier table had Plasma Shields at 7, which shifted ids 7–15 by one.
 */
export const UPGRADE_NAMES: readonly string[] = [
  msg("Terran Infantry Armor"), msg("Terran Vehicle Plating"), msg("Terran Ship Plating"), msg("Zerg Carapace"), msg("Zerg Flyer Carapace"),
  msg("Protoss Ground Armor"), msg("Protoss Air Armor"), msg("Terran Infantry Weapons"), msg("Terran Vehicle Weapons"), msg("Terran Ship Weapons"),
  msg("Zerg Melee Attacks"), msg("Zerg Missile Attacks"), msg("Zerg Flyer Attacks"), msg("Protoss Ground Weapons"), msg("Protoss Air Weapons"),
  msg("Protoss Plasma Shields"), msg("U-238 Shells"), msg("Ion Thrusters"), msg("Burst Lasers (Unused)"), msg("Titan Reactor"),
  msg("Ocular Implants"), msg("Moebius Reactor"), msg("Apollo Reactor"), msg("Colossus Reactor"), msg("Ventral Sacs"),
  msg("Antennae"), msg("Pneumatized Carapace"), msg("Metabolic Boost"), msg("Adrenal Glands"), msg("Muscular Augments"),
  msg("Grooved Spines"), msg("Gamete Meiosis"), msg("Metasynaptic Node"), msg("Singularity Charge"), msg("Leg Enhancements"),
  msg("Scarab Damage"), msg("Reaver Capacity"), msg("Gravitic Drive"), msg("Sensor Array"), msg("Gravitic Boosters"),
  msg("Khaydarin Amulet"), msg("Apial Sensors"), msg("Gravitic Thrusters"), msg("Carrier Capacity"), msg("Khaydarin Core"),
  msg("Unused (45)"), msg("Unused (46)"), msg("Argus Jewel"), msg("Unused (48)"), msg("Argus Talisman"),
  msg("Unused (50)"), msg("Caduceus Reactor"), msg("Chitinous Plating"), msg("Anabolic Synthesis"), msg("Charon Boosters"),
  msg("Unused (55)"), msg("Unused (56)"), msg("Unused (57)"), msg("Unused (58)"), msg("Unused (59)"), msg("Unused (60)"),
];

/** StarEdit's technology names by techdata.dat id (0–43); 24 exist in the original game. */
export const TECH_NAMES: readonly string[] = [
  msg("Stim Packs"), msg("Lockdown"), msg("EMP Shockwave"), msg("Spider Mines"), msg("Scanner Sweep"), msg("Tank Siege Mode"), msg("Defensive Matrix"),
  msg("Irradiate"), msg("Yamato Gun"), msg("Cloaking Field"), msg("Personnel Cloaking"), msg("Burrowing"), msg("Infestation"), msg("Spawn Broodlings"),
  msg("Dark Swarm"), msg("Plague"), msg("Consume"), msg("Ensnare"), msg("Parasite"), msg("Psionic Storm"), msg("Hallucination"), msg("Recall"), msg("Stasis Field"),
  msg("Archon Warp"), msg("Restoration"), msg("Disruption Web"), msg("Unused (26)"), msg("Mind Control"), msg("Dark Archon Meld"), msg("Feedback"),
  msg("Optical Flare"), msg("Maelstrom"), msg("Lurker Aspect"), msg("Unused (33)"), msg("Healing"),
  msg("Unused (35)"), msg("Unused (36)"), msg("Unused (37)"), msg("Unused (38)"), msg("Unused (39)"), msg("Unused (40)"), msg("Unused (41)"), msg("Unused (42)"), msg("Unused (43)"),
];

/** How many upgrades / technologies the loaded data set names: the game's 61 / 44, more for a mod whose tables are wider (the map's settings hold the game's). */
export const upgradeTypeCount = () => Math.max(UPGRADE_NAMES.length, loadedNames?.upgrades.length ?? 0);
export const techTypeCount = () => Math.max(TECH_NAMES.length, loadedNames?.techs.length ?? 0);
export const upgradeName = (id: number) => loadedNames?.upgrades[id] ?? UPGRADE_NAMES[id] ?? `Upgrade #${id}`;
export const techName = (id: number) => loadedNames?.techs[id] ?? TECH_NAMES[id] ?? `Technology #${id}`;

const T = "terran", Z = "zerg", P = "protoss";
/** Which race researches each upgrade, for grouping the list; null for the unused slots. */
export const UPGRADE_RACE: readonly (RaceKey | null)[] = [
  T, T, T, Z, Z, P, P, T, T, T, Z, Z, Z, P, P, P, T, T, T, T, T, T, T, T, Z, Z, Z, Z, Z, Z, Z, Z, Z, P, P, P, P, P, P, P, P, P, P, P, P,
  null, null, P, null, P, null, T, Z, Z, T, null, null, null, null, null, null,
];
export const TECH_RACE: readonly (RaceKey | null)[] = [
  T, T, T, T, T, T, T, T, T, T, T, Z, Z, Z, Z, Z, Z, Z, Z, P, P, P, P, P, T, P, null, P, P, P, T, P, Z, null, T,
  null, null, null, null, null, null, null, null, null,
];

/** Ids whose name is a placeholder: nothing in the game refers to them, so the dialogs list them last. */
export const isUnusedUpgrade = (id: number) => UPGRADE_RACE[id] === null;
export const isUnusedTech = (id: number) => TECH_RACE[id] === null;

