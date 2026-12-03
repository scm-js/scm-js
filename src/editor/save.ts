/**
 * Save options: what File ▸ Save As offers before a file is written, and the pure functions
 * behind the dialog's preview and the write itself.
 *
 * Saving has three layers, and the options touch all of them:
 * - the CHK sections `serializeScenario` produces (`currentChk`), which can be thinned —
 *   editor-only sections the game never reads, sections the format reference does not
 *   know, repeated sections collapsed to what the game acts on, bytes after the last
 *   section;
 * - the archive around it (`mpq/scm.ts#saveMap`): compression method, StarEdit-style
 *   encryption, which of the other members ride along;
 * - the file name and extension.
 *
 * `planSave` is the whole decision as data — every section with its fate and every extra
 * member with a tick — so the dialog shows what will be written before it is; `buildChk`
 * and `buildMapFile` turn the same options into bytes. Nothing here touches the store or
 * the scenario: stripping a section from the *file* leaves the open document as it is,
 * which is the point of a "smallest that plays" save that is not the working copy.
 */
import { combine, serializeChk, type ChkFile, type ChkSection } from "../formats/chk/reader";
import { SECTION_SPECS, sizeOf, specFor } from "../formats/chk/sections/registry";
import type { Scenario } from "../formats/chk/scenario";
import { getString, unencodableStrings } from "../formats/chk/sections/strings";
import { textEncodingInfo } from "../formats/text/encoding";
import { t, translate } from "../i18n";
import { fitStored, requiredSectorSize, saveMap, STAREDIT_SECTOR_SIZE, type ArchiveCompression, type MemberInfo, type StoredMembers } from "../formats/mpq/scm";

/**
 * The archive folder the TrigScript plugin keeps its files in (`trigscript\main.ts` and
 * whatever other files the script has, plus the build manifest `trigscript\build.json`),
 * next to `staredit\scenario.chk`. The editor never reads them; it knows the names so the
 * Save dialog can say what leaving them out means, and so a protected map's script can
 * be found by name when the listfile is gone (`scriptMembersFromManifest`).
 */
export const SCRIPT_FOLDER = "trigscript\\";
export const SCRIPT_MEMBER = `${SCRIPT_FOLDER}main.ts`;
export const MANIFEST_MEMBER = `${SCRIPT_FOLDER}build.json`;

/**
 * Every archive path the scenario itself names: the WAV table's entries and the `wav`
 * argument of every trigger and briefing action, plus the members the TrigScript
 * plugin keeps its entry file and build manifest in (the manifest then names the rest,
 * see `scriptMembersFromManifest`). What `readMembers` probes an archive for when its
 * (listfile) is gone — the one way a protected map's sounds get their names back.
 */
export function referencedMembers(scn: Scenario): string[] {
  const out = new Set<string>();
  const add = (index: number) => { const path = index > 0 ? getString(scn.strings, index) : null; if (path) out.add(path); };
  for (const index of scn.wavs ?? []) add(index);
  for (const t of scn.triggers) for (const a of t.actions) for (const s of actionStrings(a, false)) if (s.kind === "wav") add(s.index);
  for (const t of scn.briefing) for (const a of t.actions) for (const s of actionStrings(a, true)) if (s.kind === "wav") add(s.index);
  return [...out, SCRIPT_MEMBER, MANIFEST_MEMBER];
}


/**
 * The script's other files, from its build manifest: the manifest lists every file the
 * block was built from, so an archive without a listfile still gives them up by name.
 * Empty for anything that is not such a manifest.
 */
export function scriptMembersFromManifest(bytes: Uint8Array): string[] {
  try {
    const m = JSON.parse(new TextDecoder().decode(bytes)) as { files?: unknown };
    if (!Array.isArray(m.files)) return [];
    const sane = (f: string) => /^[A-Za-z0-9_\-./]+\.ts$/i.test(f) && !f.split("/").some((seg) => seg === "" || seg === "." || seg === "..");
    return m.files.filter((f): f is string => typeof f === "string" && sane(f)).map((f) => `${SCRIPT_FOLDER}${f.replace(/\//g, "\\")}`);
  } catch {
    return [];
  }
}
import { currentChk } from "./sections";
import { actionStrings } from "./triggers";

export type MapFormat = "scx" | "scm" | "chk";

export interface SaveOptions {
  format: MapFormat;
  /** How every archive member is compressed; ignored for a bare .chk. */
  compression: ArchiveCompression;
  /** Encrypt the members as StarEdit does. Every StarCraft build reads it. */
  encrypt: boolean;
  /** Archive members left out of the file, by name. */
  omitExtras: string[];
  /** Leave out ISOM, TILE and DD2: the terrain-editing data the game never reads. */
  stripTerrainEditing: boolean;
  /** Leave out IVER, IVE2, IOWN, UPUS, SWNM and WAV: editor bookkeeping the game never reads. */
  stripBookkeeping: boolean;
  /** Leave out sections whose names the format reference does not know. */
  stripUnknown: boolean;
  /** Collapse a section that occurs more than once into the bytes the game would act on. */
  mergeRepeats: boolean;
  /** Drop bytes after the last section header the file could parse. */
  dropTrailing: boolean;
}

/** The sections `stripTerrainEditing` removes. */
export const TERRAIN_EDITING_SECTIONS: readonly string[] = ["ISOM", "TILE", "DD2 "];
/** The sections `stripBookkeeping` removes. */
export const BOOKKEEPING_SECTIONS: readonly string[] = ["IVER", "IVE2", "IOWN", "UPUS", "SWNM", "WAV "];

/** Everything kept, no compression: the file as the editor has always written it. */
export const DEFAULT_SAVE_OPTIONS: SaveOptions = {
  format: "scx",
  compression: "none",
  encrypt: false,
  omitExtras: [],
  stripTerrainEditing: false,
  stripBookkeeping: false,
  stripUnknown: false,
  mergeRepeats: false,
  dropTrailing: false,
};

/** The extension of a file name, as a format, when it is one the editor writes. */
export function formatOf(fileName: string | null | undefined): MapFormat | null {
  const ext = fileName?.split(".").pop()?.toLowerCase();
  return ext === "scx" || ext === "scm" || ext === "chk" ? ext : null;
}

/**
 * What Save As starts from: the file's own extension (else `.scm` below the Brood War
 * revision, as StarEdit names them), and the archive stored the way it was opened — a map
 * that came in PKWARE-compressed and encrypted, Blizzard's own layout, goes out the same
 * way. A new map, or one opened from a bare .chk, gets StarEdit's layout too, since it is
 * what every build of the game reads — unless `fresh` names another compression for that
 * case (Preferences ▸ Files ▸ Saving), which then goes without the encryption.
 */
export function defaultSaveOptions(scn: Scenario, origin: MemberInfo | null, fileName: string | null, fresh: "asOpened" | ArchiveCompression = "asOpened"): SaveOptions {
  const format = formatOf(fileName) ?? (scn.fileVersion < 205 ? "scm" : "scx");
  if (origin) {
    const compression: ArchiveCompression = origin.compression === "zlib" || origin.compression === "pkware" ? origin.compression : "none";
    return { ...DEFAULT_SAVE_OPTIONS, format, compression, encrypt: origin.encrypted };
  }
  return fresh === "asOpened"
    ? { ...DEFAULT_SAVE_OPTIONS, format, compression: "pkware", encrypt: true }
    : { ...DEFAULT_SAVE_OPTIONS, format, compression: fresh, encrypt: fresh === "pkware" };
}

/**
 * What the Save dialog opens on for this map: the options it was saved with in this
 * session, else `defaultSaveOptions` with the preferences' fresh-map compression, run
 * through the preset the preferences name (`Preferences.save`).
 */
export function initialSaveOptions(scn: Scenario, origin: MemberInfo | null, fileName: string | null, stored: SaveOptions | null, prefs: { start: "asOpened" | "everything" | "smallest"; compression: "asOpened" | ArchiveCompression }): SaveOptions {
  if (stored) return stored;
  const base = defaultSaveOptions(scn, origin, fileName, prefs.compression);
  return prefs.start === "asOpened" ? base : SAVE_PRESETS[prefs.start](base);
}

/** Two ready-made settings the dialog offers as buttons. */
export const SAVE_PRESETS = {
  /** Every section and member kept; compression as it is. */
  everything: (o: SaveOptions): SaveOptions => ({
    ...o, stripTerrainEditing: false, stripBookkeeping: false, stripUnknown: false, mergeRepeats: false, dropTrailing: false,
  }),
  /** The smallest file that plays the same: StarEdit's compression, editor data left out. */
  smallest: (o: SaveOptions): SaveOptions => ({
    ...o, compression: "pkware", encrypt: true, stripTerrainEditing: true, stripBookkeeping: true, stripUnknown: true, mergeRepeats: true, dropTrailing: true,
  }),
} as const;

export type SectionFate = "kept" | "dropped" | "merged";

/** One occurrence of a section in the output, with what the options do to it. */
export interface PlannedSection {
  /** Position in `currentChk`'s section list. */
  index: number;
  name: string;
  /** The registry's description, or null for a name it does not know. */
  what: string | null;
  size: number;
  fate: SectionFate;
  /** Why it is dropped or merged, in words. */
  reason?: string;
  /** Whether the editor has unsaved changes it encodes into this section. */
  dirty: boolean;
  editorOnly: boolean;
}

export type ExtraKind = "sound" | "script" | "file";

export interface PlannedExtra {
  name: string;
  size: number;
  kind: ExtraKind;
  kept: boolean;
}

/** The members carried as stored — the ones with no name the editor knows — and what happens to them. */
export interface PlannedStored {
  members: StoredMembers;
  count: number;
  /** Bytes they occupy in the archive. */
  size: number;
  /** False for a bare .chk, the one format that cannot carry them. */
  kept: boolean;
  /**
   * How many of them are left out: nothing in the map names them, and the hash table they
   * pin has no room for them and the files the save writes (`fitStored`). The game never
   * opens such a member; a protector puts them there to fill the table.
   */
  dropped: number;
}

export interface SavePlan {
  /** The CHK as it will be written. */
  file: ChkFile;
  sections: PlannedSection[];
  extras: PlannedExtra[];
  /** Null when the archive had nothing the editor could not name. */
  stored: PlannedStored | null;
  /** Bytes of the CHK before and after the options. */
  chkSizeBefore: number;
  chkSize: number;
  /** Counts the dialog shows next to its ticks — what each option would act on, whether or not it is on. */
  counts: { unknown: number; repeated: number; trailing: number; terrainEditing: number; bookkeeping: number };
  /** Consequences worth reading before pressing Save. */
  warnings: string[];
  /** How many of `warnings`, from the front, repeat what a Custom tick already says beside it. */
  tickWarnings: number;
}

/** What an archive member is, from its path. */
export function extraKind(name: string): ExtraKind {
  const key = name.replace(/\//g, "\\").toLowerCase();
  if (key.startsWith(SCRIPT_FOLDER.toLowerCase())) return "script";
  if (key.startsWith("staredit\\wav\\") || /\.(wav|ogg|mp3)$/.test(key)) return "sound";
  return "file";
}

/**
 * Decide every section's and member's fate under `options`, without writing anything.
 * The section list is `currentChk` — the bytes Save would emit with dirty sections
 * re-encoded — so a section the editor is about to rewrite is judged on its new size.
 */
export function planSave(scn: Scenario, extras: Map<string, Uint8Array>, options: SaveOptions, storedMembers: StoredMembers | null = null): SavePlan {
  const source = currentChk(scn);
  const dim = { width: scn.width, height: scn.height };
  const occurrences = new Map<string, number>();
  for (const s of source.sections) occurrences.set(s.name, (occurrences.get(s.name) ?? 0) + 1);

  const counts = {
    unknown: source.sections.filter((s) => !specFor(s.name)).length,
    repeated: [...occurrences.values()].filter((n) => n > 1).length,
    trailing: source.trailing?.length ?? 0,
    terrainEditing: source.sections.filter((s) => TERRAIN_EDITING_SECTIONS.includes(s.name)).length,
    bookkeeping: source.sections.filter((s) => BOOKKEEPING_SECTIONS.includes(s.name)).length,
  };

  const merged = new Set<string>();
  const sections: PlannedSection[] = [];
  const out: ChkSection[] = [];
  source.sections.forEach((s, index) => {
    const spec = specFor(s.name);
    const planned: PlannedSection = {
      index, name: s.name, what: spec?.what ?? null, size: s.data.length, fate: "kept", dirty: scn.dirty.has(s.name), editorOnly: spec?.editorOnly === true,
    };
    if (options.stripTerrainEditing && TERRAIN_EDITING_SECTIONS.includes(s.name)) {
      planned.fate = "dropped"; planned.reason = t("terrain editing data");
    } else if (options.stripBookkeeping && BOOKKEEPING_SECTIONS.includes(s.name)) {
      planned.fate = "dropped"; planned.reason = t("editor bookkeeping");
    } else if (options.stripUnknown && !spec) {
      planned.fate = "dropped"; planned.reason = t("not part of the map format");
    } else if (options.mergeRepeats && spec && (occurrences.get(s.name) ?? 0) > 1) {
      if (merged.has(s.name)) {
        planned.fate = "dropped"; planned.reason = t("merged into the first occurrence");
      } else {
        merged.add(s.name);
        const data = combine(source, s.name, spec.mode, sizeOf(spec, dim), spec.minimum, spec.entries, spec.fill) ?? s.data;
        planned.fate = "merged";
        planned.reason = t("{n} occurrences combined as the game reads them", { n: occurrences.get(s.name) ?? 0 });
        planned.size = data.length;
        out.push({ ...s, data, declaredSize: data.length, truncated: undefined });
      }
    }
    if (planned.fate === "kept") out.push(s);
    sections.push(planned);
  });

  const file: ChkFile = { sections: out };
  if (source.trailing && !options.dropTrailing) file.trailing = source.trailing;

  const omitted = new Set(options.omitExtras.map((n) => n.toLowerCase()));
  const planned: PlannedExtra[] = [...extras].map(([name, data]) => ({
    name, size: data.length, kind: extraKind(name), kept: options.format !== "chk" && !omitted.has(name.toLowerCase()),
  }));

  const fit = storedMembers ? fitStored(storedMembers, 1 + planned.filter((e) => e.kept).length, true, referencedMembers(scn)) : null;
  const stored: PlannedStored | null = storedMembers && storedMembers.members.length > 0
    ? { members: storedMembers, count: storedMembers.members.length, size: storedMembers.members.reduce((n, m) => n + m.data.length, 0), kept: options.format !== "chk", dropped: fit?.dropped ?? 0 }
    : null;

  const warnings: string[] = [];
  if (options.stripTerrainEditing && counts.terrainEditing > 0) {
    warnings.push(t("The terrain editing data (ISOM, TILE, DD2) is left out. The map plays the same, but an editor that opens this file loses the isometric brush and can no longer select or move the doodads."));
  }
  if (options.stripBookkeeping && counts.bookkeeping > 0) {
    warnings.push(t("Switch names and the sound list are left out. The game never reads them, and the sounds themselves stay in the file."));
  }
  if (options.stripUnknown && counts.unknown > 0) {
    warnings.push(t("{unknown, plural, one {# unrecognised section is} other {# unrecognised sections are}} left out. Another editor or a map protector probably added {unknown, plural, one {it} other {them}}.", { unknown: counts.unknown }));
  }
  const tickWarnings = warnings.length;
  if (options.format === "chk" && (extras.size > 0 || stored)) {
    warnings.push(t("A bare .chk is the scenario alone: the archive's other files are not written."));
  }
  if (stored?.kept && stored.dropped > 0) {
    warnings.push(t("{n, plural, one {# archive member nothing in the map names is} other {# archive members nothing in the map names are}} left out: the archive's hash table has no room for them and the files this save writes. The game never opens them; a protector puts them there to fill the table.", { n: stored.dropped }));
  }
  if (stored?.kept && stored.count > stored.dropped) {
    const n = stored.count - stored.dropped;
    warnings.push(t("{n, plural, one {# archive member has no name the editor knows{decoded}; it is} other {# archive members have no name the editor knows{decoded}; they are}} written back exactly as stored, and the archive keeps its {sectorSize}-byte sectors{zlib}.", { n, decoded: stored.members.unreadable.length > 0 ? t(", or could not be decoded") : "", sectorSize: stored.members.sectorSize, zlib: options.compression === "zlib" && stored.members.sectorSize !== 0x10000 ? t(" (zlib would otherwise use 64 KB ones)") : "" }));
  }
  const sounds = planned.filter((e) => e.kind === "sound" && !e.kept && options.format !== "chk").length;
  if (sounds > 0) warnings.push(t("{n, plural, one {# sound file} other {# sound files}} left out will not play.", { n: sounds }));
  if (planned.some((e) => e.kind === "script" && !e.kept && options.format !== "chk")) {
    warnings.push(t("Without the TrigScript files the generated triggers stay but their source is gone."));
  }
  if (options.compression === "zlib" && options.format !== "chk") {
    warnings.push(t("Only StarCraft: Remastered reads zlib; 1.16.1 and older builds cannot open the map."));
  }
  const lost = unencodableStrings(scn.strings).length;
  if (lost > 0) {
    warnings.push(t("{n, plural, one {# string has} other {# strings have}} characters {encoding} cannot hold; they are written as '?'. Scenario ▸ Map Revision chooses the text encoding.", { n: lost, encoding: translate(textEncodingInfo(scn.strings.encoding).label) }));
  }

  const chkSize = out.reduce((n, s) => n + 8 + s.data.length, 0) + (file.trailing?.length ?? 0);
  const chkSizeBefore = source.sections.reduce((n, s) => n + 8 + s.data.length, 0) + (source.trailing?.length ?? 0);
  return { file, sections, extras: planned, stored, chkSizeBefore, chkSize, counts, warnings, tickWarnings };
}

/** The scenario bytes the plan describes. */
export function buildChk(plan: SavePlan): Uint8Array {
  return serializeChk(plan.file);
}

/** The archive members the plan keeps. */
export function keptExtras(plan: SavePlan, extras: Map<string, Uint8Array>): Map<string, Uint8Array> {
  const kept = new Map<string, Uint8Array>();
  for (const e of plan.extras) {
    const data = extras.get(e.name);
    if (e.kept && data) kept.set(e.name, data);
  }
  return kept;
}

/**
 * The whole file: the CHK alone for `.chk`, else the archive around it. zlib works best
 * with big sectors; PKWARE and uncompressed use StarEdit's 4 KB, the layout the game's own
 * maps carry.
 */
export async function buildMapFile(scn: Scenario, extras: Map<string, Uint8Array>, options: SaveOptions, plan?: SavePlan, stored: StoredMembers | null = null): Promise<Uint8Array> {
  plan ??= planSave(scn, extras, options, stored);
  const chk = buildChk(plan);
  if (options.format === "chk") return chk;
  const kept = plan.stored?.kept && plan.stored.count > plan.stored.dropped ? plan.stored.members : null;
  return saveMap(chk, {
    extras: keptExtras(plan, extras),
    stored: kept,
    referenced: referencedMembers(scn),
    compress: options.compression,
    encrypt: options.encrypt,
    sectorSize: requiredSectorSize(kept, options.compression === "zlib" ? 0x10000 : STAREDIT_SECTOR_SIZE),
  });
}

/* ── Built files, kept while options are tried ───────────── */

/** One string per distinct file the options would write: the order of the keys and of the omitted names does not matter. */
export function saveOptionsKey(options: SaveOptions): string {
  const sorted = Object.keys(options).sort().map((k) => {
    const value = options[k as keyof SaveOptions];
    return [k, Array.isArray(value) ? [...value].sort() : value];
  });
  return JSON.stringify(sorted);
}

export interface BuiltFiles {
  get(options: SaveOptions): Uint8Array | undefined;
  put(options: SaveOptions, bytes: Uint8Array): void;
}

/**
 * The files the Save dialog has built, by the options they were built with. A build is the
 * whole save, compression included, so going back to a choice already tried should not run
 * it again. `of(inputs)` answers for one set of inputs — the scenario, the extras, the
 * stored members, compared by identity — and forgets everything when any of them is another
 * object; the handle it returns stays with the inputs it was asked for, so a build that
 * finishes after they changed cannot be served for the new ones. The oldest build goes
 * once there are more than `limit`.
 */
export function createBuildCache(limit = 4): { of(inputs: readonly unknown[]): BuiltFiles } {
  let held: readonly unknown[] = [];
  let builds = new Map<string, Uint8Array>();
  return {
    of(inputs) {
      if (inputs.length !== held.length || inputs.some((x, i) => x !== held[i])) {
        held = [...inputs];
        builds = new Map();
      }
      const mine = builds;
      return {
        get: (options) => mine.get(saveOptionsKey(options)),
        put: (options, bytes) => {
          const key = saveOptionsKey(options);
          mine.delete(key);
          mine.set(key, bytes);
          while (mine.size > Math.max(1, limit)) mine.delete(mine.keys().next().value!);
        },
      };
    },
  };
}

/** The names the registry marks editor-only, for the tests that keep the two lists above in step with it. */
export function editorOnlySections(): string[] {
  return [...SECTION_SPECS.values()].filter((s) => s.editorOnly).map((s) => s.name);
}

/** Human-readable size. */
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}
