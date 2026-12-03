import { Reader } from "./binary";
import { msg, t } from "../../i18n";
import { combine, parseChk, serializeChk, type ChkFile, type ChkSection } from "./reader";
import { sizeOf, specFor } from "./sections/registry";
import { decodeStrings, encodeStrings, getString, setString, type StringTable } from "./sections/strings";
import { DEFAULT_TEXT_ENCODING, type TextEncoding } from "../text/encoding";
import {
  decodeDoodads, decodeLocations, decodeSprites, decodeUnits,
  encodeDoodads, encodeLocations, encodeSprites, encodeUnits, locationSlots,
  type DoodadRecord, type LocationRecord, type SpriteRecord, type UnitRecord,
} from "./sections/objects";
import {
  decodeBytes, decodeForces, decodePlayerRgb, encodeBytes, encodeForces, encodePlayerRgb, defaultForces,
  FORCE_SLOTS, PLAYER_SLOTS, type Forces, type PlayerRgb,
} from "./sections/players";
import {
  defaultTechRestrictions, defaultTechSettings, defaultUnitAvailability, defaultUnitSettings, defaultUpgradeRestrictions, defaultUpgradeSettings,
  decodeTechRestrictions, decodeTechSettings, decodeUnitAvailability, decodeUnitSettings, decodeUpgradeRestrictions, decodeUpgradeSettings,
  encodeTechRestrictions, encodeTechSettings, encodeUnitAvailability, encodeUnitSettings, encodeUpgradeRestrictions, encodeUpgradeSettings,
  layTechSettings, layUnitSettings, layUpgradeSettings,
  TECHS_BW, TECHS_ORIGINAL, UPGRADES_BW, UPGRADES_ORIGINAL, WEAPONS_BW, WEAPONS_ORIGINAL,
  type TechRestrictions, type TechSettings, type UnitAvailability, type UnitSettings, type UpgradeRestrictions, type UpgradeSettings,
} from "./sections/settings";
import { decodeWavs, encodeWavs } from "./sections/sounds";
import { requiredSections } from "./create";
import { vcodPasses } from "./game";
import { defaultVcod } from "./sections/vcod";
import { decodeCuwp, decodeCuwpUsed, encodeCuwp, encodeCuwpUsed, type CuwpSlot } from "./sections/cuwp";
import {
  decodeIsom, decodeMask, decodeTiles, encodeIsom, encodeTiles,
} from "./sections/terrain";
import {
  decodeSwitchNames, decodeTriggers, encodeSwitchNames, encodeTriggers, type TriggerRecord,
} from "./sections/triggers";

/**
 * A parsed scenario.
 *
 * `chk` holds every original section in file order and is the fidelity anchor: sections
 * we do not model are re-emitted byte for byte, so opening and saving a map we only
 * partly understand does not destroy the parts we don't. Only names listed in `dirty`
 * are re-encoded on save.
 */
export interface Scenario {
  chk: ChkFile;
  dirty: Set<string>;
  warnings: string[];

  /** TYPE, e.g. "RAWB" for Brood War. */
  type: string;
  /** VER: 59 original, 63 hybrid, 205 Brood War, 206 Remastered. */
  fileVersion: number;

  width: number;
  height: number;
  /** ERA value as stored; the meaningful tileset is `tilesetId`. */
  era: number;

  strings: StringTable;
  nameIndex: number;
  descriptionIndex: number;

  playerTypes: number[];
  /**
   * IOWN: StarEdit's own copy of the player types — what its Player Settings dialog
   * shows, where the game reads OWNR. The editor keeps the two in step; a file where they
   * differ (another tool wrote one and not the other) is flagged by Check Map. Null when
   * the file has no section.
   */
  editorPlayerTypes: number[] | null;
  playerRaces: number[];
  playerColors: number[];
  /** CRGB, Remastered's per-slot colour choice; null when the file has none (every client then reads COLR). */
  playerRgb: PlayerRgb | null;
  forces: Forces;
  /** UNIx if the file has one, else UNIS; null when it has neither (every type on its dat defaults). */
  unitSettings: UnitSettings | null;
  /** PUNI; null when the file has none (everything buildable by everyone). */
  unitAvailability: UnitAvailability | null;
  /** UPGx if the file has one, else UPGS; null when it has neither (every upgrade on its dat costs). */
  upgradeSettings: UpgradeSettings | null;
  /** PUPx else UPGR; null when absent (every player on the dat level caps, starting at 0). */
  upgradeRestrictions: UpgradeRestrictions | null;
  /** TECx else TECS; null when absent. */
  techSettings: TechSettings | null;
  /** PTEx else PTEC; null when absent (everything researchable, nothing researched). */
  techRestrictions: TechRestrictions | null;
  /** WAV: 512 string indices of the map's sound paths; null when the file has no section. */
  wavs: number[] | null;
  /** UPRP: the 64 Create Unit with Properties slots (the action names one 1-based); null when the file has no section. */
  cuwp: CuwpSlot[] | null;
  /** UPUS: StarEdit's "slot in use" byte per CUWP slot; null when the file has no section. */
  cuwpUsed: boolean[] | null;

  /** MTXM: what the game draws — terrain with the doodads stamped over it. */
  tiles: Uint16Array;
  /**
   * TILE: StarEdit's copy of the terrain *without* doodads (a doodad's cells hold the
   * ground it was placed on). Terrain brushes write both arrays; placing a doodad writes
   * only `tiles`, and removing one restores its cells from here. A file without TILE
   * starts with a copy of MTXM.
   */
  editorTiles: Uint16Array;
  isom: Uint16Array | null;
  mask: Uint8Array | null;

  units: UnitRecord[];
  sprites: SpriteRecord[];
  doodads: DoodadRecord[];
  locations: LocationRecord[];

  /** TRIG, in execution order. */
  triggers: TriggerRecord[];
  /** MBRF: mission briefings, same record layout with briefing action types. */
  briefing: TriggerRecord[];
  /** SWNM: string index per switch (0 = unnamed); null when the file has no section. */
  switchNames: number[] | null;
}

export type TilesetIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** ERA is stored as a full u16 but the game masks it to three bits. */
export function tilesetIndex(scn: Scenario): TilesetIndex {
  return (scn.era & 7) as TilesetIndex;
}

export function scenarioName(scn: Scenario): string | null {
  return getString(scn.strings, scn.nameIndex);
}

export function scenarioDescription(scn: Scenario): string | null {
  return getString(scn.strings, scn.descriptionIndex);
}

/**
 * Mark sections for re-encoding on save. Only a modelled section can be named: a misspelt
 * name would be accepted by the set and then change nothing in the file, and a section the
 * editor does not model has no encoder, so marking it would drop it from the file.
 */
export function markDirty(scn: Scenario, ...names: SectionName[]) {
  for (const n of names) scn.dirty.add(n);
}

export function setScenarioName(scn: Scenario, text: string) {
  scn.nameIndex = setString(scn.strings, scn.nameIndex, text);
  markDirty(scn, strSectionName(scn), "SPRP");
}

export function setScenarioDescription(scn: Scenario, text: string) {
  scn.descriptionIndex = setString(scn.strings, scn.descriptionIndex, text);
  markDirty(scn, strSectionName(scn), "SPRP");
}

/** Which section the string table is written to: STRx for Remastered maps, STR otherwise. */
export function strSectionName(scn: Scenario): "STRx" | "STR " {
  return scn.strings.extended ? "STRx" : "STR ";
}

/* ── Map revision ────────────────────────────────────────── */

/**
 * The revisions. `remasteredHybrid` is Remastered's VER 64: read like a hybrid 63 file, with
 * no Brood War needed, and allowed STRx. The editor keeps it but does not offer it for a map
 * that is not already one.
 */
export type MapVersion = "original" | "hybrid" | "broodwar" | "remastered" | "remasteredHybrid";

/**
 * VER values StarEdit writes for each revision. `label` and `playsIn` (which versions of the
 * game open a map of the revision) are English, shown through `translate`.
 */
export const MAP_VERSIONS: Record<MapVersion, { ver: number; type: string; label: string; extension: string; playsIn: string }> = {
  original: { ver: 59, type: "RAWS", label: msg("StarCraft 1.00"), extension: "scm", playsIn: msg("Plays in every version of StarCraft.") },
  hybrid: { ver: 63, type: "RAWS", label: msg("Hybrid 1.04"), extension: "scm", playsIn: msg("Plays in every version of StarCraft.") },
  broodwar: { ver: 205, type: "RAWB", label: msg("Brood War 1.04"), extension: "scx", playsIn: msg("Plays in Brood War and StarCraft: Remastered.") },
  remastered: { ver: 206, type: "RAWB", label: msg("Remastered 1.21+"), extension: "scx", playsIn: msg("Plays in StarCraft: Remastered only.") },
  remasteredHybrid: { ver: 64, type: "RAWS", label: msg("Remastered 1.21+ without Brood War"), extension: "scm", playsIn: msg("Plays in StarCraft: Remastered only.") },
};

export function mapVersionOf(fileVersion: number): MapVersion {
  if (fileVersion >= 206) return "remastered";
  if (fileVersion >= 205) return "broodwar";
  if (fileVersion === 64) return "remasteredHybrid";
  if (fileVersion >= 63) return "hybrid";
  return "original";
}

/** Whether only Remastered opens a file of this revision: VER 64 and 206, the two whose STRx the game reads. */
export function isRemasteredRevision(fileVersion: number): boolean {
  return fileVersion === 64 || fileVersion >= 206;
}

/** Whether the game reads the Brood War (`x`) settings sections for this file. */
export function isExpansion(scn: Scenario): boolean {
  return scn.fileVersion >= 63;
}

/**
 * Change the file's revision: VER and TYPE, and the string table's width when moving
 * to or from Remastered. Sections of the other revision are left alone — a hybrid map
 * legitimately carries both UNIS and UNIx.
 */
export function setMapVersion(scn: Scenario, version: MapVersion, extendedStrings = isRemasteredRevision(MAP_VERSIONS[version].ver)) {
  const v = MAP_VERSIONS[version];
  if (scn.fileVersion !== v.ver) {
    // The number of location slots goes with the revision (64 below 63, 255 from there).
    if (locationSlots(scn.fileVersion) !== locationSlots(v.ver)) markDirty(scn, "MRGN");
    scn.fileVersion = v.ver;
    markDirty(scn, "VER ");
    while (scn.locations.length < locationSlots(v.ver)) scn.locations.push({ left: 0, top: 0, right: 0, bottom: 0, nameIndex: 0, elevationFlags: 0 });
    addMissingSections(scn);
  }
  if (scn.type !== v.type) { scn.type = v.type; markDirty(scn, "TYPE"); }
  setExtendedStrings(scn, extendedStrings && isRemasteredRevision(v.ver));
}

/**
 * Write every section the file's revision needs and the file lacks. A Brood War map moved
 * to 1.00 or Hybrid has only UNIx and its kin, and the game refuses a Use Map Settings
 * start without UNIS, UPGS, TECS, UPGR and PTEC; one moved up from 1.00 lacks COLR and the
 * `x` tables. A settings model the file never had starts from the defaults.
 */
function addMissingSections(scn: Scenario) {
  scn.unitSettings ??= defaultUnitSettings();
  scn.unitAvailability ??= defaultUnitAvailability();
  scn.upgradeSettings ??= defaultUpgradeSettings();
  scn.upgradeRestrictions ??= defaultUpgradeRestrictions();
  scn.techSettings ??= defaultTechSettings();
  scn.techRestrictions ??= defaultTechRestrictions();
  const names = new Set<string>([
    ...requiredSections(scn.fileVersion).filter((n) => n !== "STR " && MODELLED_SECTIONS.has(n)),
    ...unitSettingsSections(scn), ...upgradeSettingsSections(scn), ...upgradeRestrictionSections(scn),
    ...techSettingsSections(scn), ...techRestrictionSections(scn),
  ]);
  for (const name of names) {
    if (scn.dirty.has(name) || scn.chk.sections.some((s) => s.name === name)) continue;
    if (encodeSection(scn, name)) markDirty(scn, name as SectionName);
  }
}

/**
 * Switch the string table between STR (16-bit) and STRx (32-bit). Both names go dirty:
 * the one that no longer applies encodes to null and is dropped on save.
 */
export function setExtendedStrings(scn: Scenario, extended: boolean) {
  if (scn.strings.extended === extended) return;
  scn.strings.extended = extended;
  // Only Remastered reads STRx, and it reads valid UTF-8 as UTF-8, so moving to it moves the
  // text too; moving back keeps UTF-8, which Remastered still reads from STR.
  if (extended) scn.strings.encoding = "utf-8";
  markDirty(scn, "STR ", "STRx");
}

/**
 * How the string table's text is written to bytes (Scenario ▸ Map Revision). The
 * strings themselves are unchanged; the whole table is re-encoded on save.
 */
export function setTextEncoding(scn: Scenario, encoding: TextEncoding) {
  if (scn.strings.encoding === encoding) return;
  scn.strings.encoding = encoding;
  markDirty(scn, strSectionName(scn));
}

/**
 * Which of a revision-specific section pair this file needs written: what the game of
 * its revision reads, plus whichever of the two the file already has (a new map's CHK is
 * empty until its first save, so the dirty set counts as "has").
 */
function revisionSections(scn: Scenario, original: SectionName, expansion: SectionName): SectionName[] {
  const has = (name: string) => scn.chk.sections.some((s) => s.name === name) || scn.dirty.has(name);
  const out: SectionName[] = [];
  if (scn.fileVersion < 205 || has(original)) out.push(original);
  if (isExpansion(scn) || has(expansion)) out.push(expansion);
  return out;
}

/** UNIS and/or UNIx. */
export const unitSettingsSections = (scn: Scenario) => revisionSections(scn, "UNIS", "UNIx");
/** UPGS and/or UPGx. */
export const upgradeSettingsSections = (scn: Scenario) => revisionSections(scn, "UPGS", "UPGx");
/** UPGR and/or PUPx. */
export const upgradeRestrictionSections = (scn: Scenario) => revisionSections(scn, "UPGR", "PUPx");
/** TECS and/or TECx. */
export const techSettingsSections = (scn: Scenario) => revisionSections(scn, "TECS", "TECx");
/** PTEC and/or PTEx. */
export const techRestrictionSections = (scn: Scenario) => revisionSections(scn, "PTEC", "PTEx");

/* ── Parsing ─────────────────────────────────────────────── */

/**
 * One model out of a revision-specific pair (UNIS / UNIx and the four like it), read the
 * way StarCraft 1.16.1 reads it at the start of a Use Map Settings game.
 *
 * A Brood War file (`VER` 205 up) is read from the `x` section alone. A `VER` 59 or 63
 * file is read from the original section, and then the `x` section, when the file has one,
 * on top of it — whether or not Brood War is on. The two need not agree: an editor may
 * have changed the original and left the `x` section as it was, and the game still applies
 * the `x` one last. For the costs tables (`lay`) the `x` section changes only the entries
 * it customises; a restrictions table has no such flag, and the `x` one replaces the
 * original whole.
 *
 * The original is decoded over the `x` section, so the columns only the `x` one has (the
 * Brood War upgrades, abilities and weapons) keep their values and are not reset to
 * defaults the next time the pair is written.
 */
function readPair<T>(fileVersion: number, original: Uint8Array | null, expansion: Uint8Array | null, decode: (data: Uint8Array, over?: T) => T, lay?: (base: T, top: T) => T): T | null {
  if (fileVersion >= 205 || !original) return expansion ? decode(expansion) : original ? decode(original) : null;
  if (!expansion) return decode(original);
  if (!lay) return decode(expansion);
  return lay(decode(original, decode(expansion)), decode(expansion));
}

export function parseScenario(bytes: Uint8Array): Scenario {
  const chk = parseChk(bytes);
  const warnings: string[] = [];

  for (const s of chk.sections) {
    if (s.declaredSize < 0) warnings.push(t("Section {name} declares a negative length ({size}); the game seeks backwards there, and nothing after it is read as a section.", { name: s.name.trim(), size: s.declaredSize }));
    else if (s.truncated) warnings.push(t("Section {name} declares {size} bytes but the file ends early.", { name: s.name.trim(), size: s.declaredSize }));
  }

  const take = (name: string, dim = { width: 0, height: 0 }) => {
    const spec = specFor(name);
    if (!spec) return null;
    return combine(chk, name, spec.mode, sizeOf(spec, dim), spec.minimum, spec.entries, spec.fill);
  };

  // DIM has to come first: the terrain sections' buffer sizes are derived from it.
  const dimData = take("DIM ");
  let width = 0;
  let height = 0;
  if (dimData && dimData.length >= 4) {
    const r = new Reader(dimData);
    width = r.u16();
    height = r.u16();
  } else {
    warnings.push(t("No usable DIM section; falling back to 64x64."));
    width = 64;
    height = 64;
  }
  const dim = { width, height };

  const typeData = take("TYPE");
  const verData = take("VER ");
  const fileVersion = verData && verData.length >= 2 ? new Reader(verData).u16() : 205;
  const eraData = take("ERA ");

  // The game reads STRx only in a VER 64 or 206 file: every STR copy first, then every STRx
  // copy, so there a STRx wins whatever the order in the file. In any other revision it never
  // reads STRx, and neither does the editor, unless the file has no STR at all: its text still
  // shows then, and Check Map says why the game refuses the map.
  const strData = take("STR ");
  const strxData = isRemasteredRevision(fileVersion) || !strData ? take("STRx") : null;
  const strings = strxData
    ? decodeStrings(strxData, true)
    : strData
      ? decodeStrings(strData, false)
      : { strings: [null], extended: false, encoding: DEFAULT_TEXT_ENCODING };

  const sprpData = take("SPRP");
  const sprp = sprpData && sprpData.length >= 4 ? new Reader(sprpData) : null;

  const mtxm = take("MTXM", dim);
  const tileData = take("TILE", dim);
  const isomData = take("ISOM", dim);
  const maskData = take("MASK", dim);

  const ownr = take("OWNR");
  const iown = take("IOWN");
  const side = take("SIDE");
  const colr = take("COLR");
  const crgb = take("CRGB");
  const forcData = take("FORC");
  const unix = take("UNIx");
  const unis = take("UNIS");
  const puni = take("PUNI");
  const upgx = take("UPGx");
  const upgs = take("UPGS");
  const pupx = take("PUPx");
  const upgr = take("UPGR");
  const tecx = take("TECx");
  const tecs = take("TECS");
  const ptex = take("PTEx");
  const ptec = take("PTEC");
  const wav = take("WAV ");
  const swnm = take("SWNM");
  const uprp = take("UPRP");
  const upus = take("UPUS");

  const scn: Scenario = {
    chk,
    dirty: new Set(),
    warnings,
    type: typeData ? new TextDecoder("latin1").decode(typeData.subarray(0, 4)) : "RAWB",
    fileVersion,
    width,
    height,
    era: eraData && eraData.length >= 2 ? new Reader(eraData).u16() : 0,
    strings,
    nameIndex: sprp ? sprp.u16() : 0,
    descriptionIndex: sprp ? sprp.u16() : 0,
    playerTypes: ownr ? decodeBytes(ownr, PLAYER_SLOTS) : Array.from({ length: PLAYER_SLOTS }, () => 0),
    editorPlayerTypes: iown ? decodeBytes(iown, PLAYER_SLOTS) : null,
    playerRaces: side ? decodeBytes(side, PLAYER_SLOTS) : Array.from({ length: PLAYER_SLOTS }, () => 7),
    playerColors: colr ? decodeBytes(colr, FORCE_SLOTS) : [0, 1, 2, 3, 4, 5, 6, 7],
    playerRgb: crgb ? decodePlayerRgb(crgb) : null,
    forces: forcData ? decodeForces(forcData) : defaultForces(),
    unitSettings: readPair(fileVersion, unis, unix, decodeUnitSettings, layUnitSettings),
    unitAvailability: puni ? decodeUnitAvailability(puni) : null,
    upgradeSettings: readPair(fileVersion, upgs, upgx, decodeUpgradeSettings, layUpgradeSettings),
    upgradeRestrictions: readPair(fileVersion, upgr, pupx, decodeUpgradeRestrictions),
    techSettings: readPair(fileVersion, tecs, tecx, decodeTechSettings, layTechSettings),
    techRestrictions: readPair(fileVersion, ptec, ptex, decodeTechRestrictions),
    wavs: wav ? decodeWavs(wav) : null,
    cuwp: uprp ? decodeCuwp(uprp) : null,
    cuwpUsed: upus ? decodeCuwpUsed(upus) : null,
    tiles: mtxm ? decodeTiles(mtxm, width, height) : new Uint16Array(width * height),
    editorTiles: tileData ? decodeTiles(tileData, width, height) : mtxm ? decodeTiles(mtxm, width, height) : new Uint16Array(width * height),
    isom: isomData ? decodeIsom(isomData, width, height) : null,
    mask: maskData ? decodeMask(maskData, width, height) : null,
    units: decodeUnits(take("UNIT") ?? new Uint8Array(0)),
    sprites: decodeSprites(take("THG2") ?? new Uint8Array(0)),
    doodads: decodeDoodads(take("DD2 ") ?? new Uint8Array(0)),
    locations: decodeLocations(take("MRGN") ?? new Uint8Array(0)),
    triggers: decodeTriggers(take("TRIG") ?? new Uint8Array(0)),
    briefing: decodeTriggers(take("MBRF") ?? new Uint8Array(0)),
    switchNames: swnm ? decodeSwitchNames(swnm) : null,
  };

  // The game refuses an MRGN copy of any length but its revision's (1280 bytes in a 1.00 file,
  // 5100 after), and scm-js wrote 5100 into 1.00 files before it knew. The model is sound, so
  // the next save writes the right length.
  if (chk.sections.some((s) => s.name === "MRGN" && s.data.length !== locationSlots(fileVersion) * 20)) markDirty(scn, "MRGN");

  return scn;
}

/* ── Serialising ─────────────────────────────────────────── */

/**
 * Encode one modelled section from the live scenario state: the bytes a save would write for it,
 * or null when the model has nothing to write (a section it does not model, or an optional one
 * the file lacks).
 */
export function encodeSection(scn: Scenario, name: string): Uint8Array | null {
  switch (name) {
    case "DIM ": {
      const out = new Uint8Array(4);
      new DataView(out.buffer).setUint16(0, scn.width, true);
      new DataView(out.buffer).setUint16(2, scn.height, true);
      return out;
    }
    case "ERA ": {
      const out = new Uint8Array(2);
      new DataView(out.buffer).setUint16(0, scn.era, true);
      return out;
    }
    case "VER ": {
      const out = new Uint8Array(2);
      new DataView(out.buffer).setUint16(0, scn.fileVersion, true);
      return out;
    }
    case "TYPE": {
      const out = new Uint8Array(4);
      for (let i = 0; i < 4; i++) out[i] = scn.type.charCodeAt(i) & 0xff;
      return out;
    }
    case "SPRP": {
      const out = new Uint8Array(4);
      const v = new DataView(out.buffer);
      v.setUint16(0, scn.nameIndex, true);
      v.setUint16(2, scn.descriptionIndex, true);
      return out;
    }
    case "STR ":
      return scn.strings.extended ? null : encodeStrings(scn.strings);
    case "STRx":
      return scn.strings.extended ? encodeStrings(scn.strings) : null;
    case "OWNR":
      return encodeBytes(scn.playerTypes, PLAYER_SLOTS);
    case "IOWN":
      return encodeBytes(scn.editorPlayerTypes ?? scn.playerTypes, PLAYER_SLOTS);
    case "SIDE":
      return encodeBytes(scn.playerRaces, PLAYER_SLOTS);
    case "COLR":
      return encodeBytes(scn.playerColors, FORCE_SLOTS);
    case "CRGB":
      return scn.playerRgb ? encodePlayerRgb(scn.playerRgb) : null;
    case "FORC":
      return encodeForces(scn.forces);
    case "UNIS":
      return scn.unitSettings ? encodeUnitSettings(scn.unitSettings, WEAPONS_ORIGINAL) : null;
    case "UNIx":
      return scn.unitSettings ? encodeUnitSettings(scn.unitSettings, WEAPONS_BW) : null;
    case "PUNI":
      return scn.unitAvailability ? encodeUnitAvailability(scn.unitAvailability) : null;
    case "UPGS":
      return scn.upgradeSettings ? encodeUpgradeSettings(scn.upgradeSettings, UPGRADES_ORIGINAL) : null;
    case "UPGx":
      return scn.upgradeSettings ? encodeUpgradeSettings(scn.upgradeSettings, UPGRADES_BW) : null;
    case "UPGR":
      return scn.upgradeRestrictions ? encodeUpgradeRestrictions(scn.upgradeRestrictions, UPGRADES_ORIGINAL) : null;
    case "PUPx":
      return scn.upgradeRestrictions ? encodeUpgradeRestrictions(scn.upgradeRestrictions, UPGRADES_BW) : null;
    case "TECS":
      return scn.techSettings ? encodeTechSettings(scn.techSettings, TECHS_ORIGINAL) : null;
    case "TECx":
      return scn.techSettings ? encodeTechSettings(scn.techSettings, TECHS_BW) : null;
    case "PTEC":
      return scn.techRestrictions ? encodeTechRestrictions(scn.techRestrictions, TECHS_ORIGINAL) : null;
    case "PTEx":
      return scn.techRestrictions ? encodeTechRestrictions(scn.techRestrictions, TECHS_BW) : null;
    case "WAV ":
      return scn.wavs ? encodeWavs(scn.wavs) : null;
    case "UPRP":
      return scn.cuwp ? encodeCuwp(scn.cuwp) : null;
    case "UPUS":
      return scn.cuwpUsed ? encodeCuwpUsed(scn.cuwpUsed) : null;
    case "MTXM":
      return encodeTiles(scn.tiles);
    case "TILE":
      return encodeTiles(scn.editorTiles);
    case "ISOM":
      // A map without ISOM stays without it: an all-zero section would tell other
      // editors the lattice is valid when there is none.
      return scn.isom ? encodeIsom(scn.isom) : null;
    case "MASK":
      return scn.mask ?? null;
    case "UNIT":
      return encodeUnits(scn.units);
    case "THG2":
      return encodeSprites(scn.sprites);
    case "DD2 ":
      return encodeDoodads(scn.doodads);
    case "MRGN":
      return encodeLocations(scn.locations, locationSlots(scn.fileVersion));
    case "TRIG":
      return encodeTriggers(scn.triggers);
    case "MBRF":
      return encodeTriggers(scn.briefing);
    case "SWNM":
      return scn.switchNames ? encodeSwitchNames(scn.switchNames) : null;
    default:
      return null;
  }
}

/**
 * Order used when a dirty section has no existing occurrence to replace. Roughly
 * StarEdit's own write order, which keeps diffs against other editors readable.
 * `insertionPoint` places a new section *among* the ones already there by this ranking
 * rather than after all of them: a map that gains its ISOM back (the Repair plugin's
 * rebuild) would otherwise be left with the lattice past FORC, which is a file no editor
 * writes — and which the plugin then reports as out of order all over again.
 */
export const APPEND_ORDER = [
  "TYPE", "VER ", "IVER", "IVE2", "VCOD", "IOWN", "OWNR", "ERA ", "DIM ", "SIDE",
  "MTXM", "PUNI", "UPGR", "PTEC", "UNIT", "ISOM", "TILE", "DD2 ", "THG2", "MASK",
  "STR ", "STRx", "UPRP", "UPUS", "MRGN", "TRIG", "MBRF", "SPRP", "FORC", "WAV ",
  "UNIS", "UPGS", "TECS", "SWNM", "COLR", "PUPx", "PTEx", "UNIx", "UPGx", "TECx", "CRGB",
];

/**
 * The sections `encodeSection` produces from the model. Everything else in a file is
 * carried as bytes and written back unchanged; a raw edit to one of these is only seen
 * by the editor once the file is parsed again (`editor/sections.ts`).
 */
const MODELLED = [
  "TYPE", "VER ", "DIM ", "ERA ", "SPRP", "STR ", "STRx", "OWNR", "IOWN", "SIDE", "COLR", "CRGB", "FORC",
  "UNIS", "UNIx", "PUNI", "UPGS", "UPGx", "UPGR", "PUPx", "TECS", "TECx", "PTEC", "PTEx", "WAV ", "UPRP", "UPUS",
  "MTXM", "TILE", "ISOM", "MASK", "UNIT", "THG2", "DD2 ", "MRGN", "TRIG", "MBRF", "SWNM",
] as const;

/** A section the editor models — the only names `markDirty` takes. */
export type SectionName = typeof MODELLED[number];

export const MODELLED_SECTIONS: ReadonlySet<string> = new Set(MODELLED);

const appendRank = (name: string) => { const i = APPEND_ORDER.indexOf(name); return i < 0 ? APPEND_ORDER.length : i; };

/**
 * Where a section with no occurrence of its own belongs: just past the last section that
 * comes before it in `APPEND_ORDER`, or at the front when nothing does. On a file already
 * in that order the result is still in it; on one that is not — a protected map, whose
 * unknown sections all rank last — the new section lands next to its neighbours rather
 * than after whatever the file happens to end with, and nothing already there moves.
 */
function insertionPoint(sections: readonly ChkSection[], name: string): number {
  // A section the reader could not take whole (a length past the end of the file, or a
  // negative one) is written back with its header as it was, so it must stay the last
  // thing in the file: a section placed after it would sit inside the bytes that header
  // claims, and the game would never see it.
  const tail = sections.findIndex((s) => s.truncated);
  const limit = tail < 0 ? sections.length : tail;
  const rank = appendRank(name);
  for (let i = limit - 1; i >= 0; i--) {
    if (appendRank(sections[i].name) <= rank) return i + 1;
  }
  return 0;
}

export function serializeScenario(scn: Scenario): Uint8Array {
  // The game checks VCOD against OWNR and SIDE, and a table other than StarEdit's passes only
  // for some players: a failing copy means the map does not load at all, so StarEdit's table,
  // which passes for every combination, takes the place of every copy.
  const vcodFails = scn.chk.sections.some((s) => s.name === "VCOD" && !vcodPasses(s.data, scn.playerTypes, scn.playerRaces));
  if (vcodFails) {
    let first = true;
    const sections = scn.chk.sections.flatMap((s) => {
      if (s.name !== "VCOD") return [s];
      if (!first) return [];
      first = false;
      const data = defaultVcod();
      return [{ ...s, data, declaredSize: data.length, truncated: undefined }];
    });
    return serializeScenario({ ...scn, chk: { ...scn.chk, sections } });
  }
  if (scn.dirty.size === 0) return serializeChk(scn.chk);

  // For each dirty name, the last occurrence is the one that decides the final value,
  // so that is where the rewritten section goes; earlier occurrences are dropped.
  const lastIndex = new Map<string, number>();
  scn.chk.sections.forEach((s, i) => { if (scn.dirty.has(s.name)) lastIndex.set(s.name, i); });

  const out: ChkSection[] = [];
  scn.chk.sections.forEach((s, i) => {
    if (!scn.dirty.has(s.name)) { out.push(s); return; }
    if (lastIndex.get(s.name) !== i) return;
    const data = encodeSection(scn, s.name);
    if (data) out.push({ ...s, data, declaredSize: data.length, truncated: undefined });
  });

  const missing = [...scn.dirty].filter((n) => !lastIndex.has(n));
  missing.sort((a, b) => appendRank(a) - appendRank(b));
  for (const name of missing) {
    const data = encodeSection(scn, name);
    if (data) out.splice(insertionPoint(out, name), 0, { name, offset: -1, declaredSize: data.length, data });
  }

  return serializeChk({ sections: out, trailing: scn.chk.trailing });
}
