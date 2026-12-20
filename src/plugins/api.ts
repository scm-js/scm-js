/**
 * The plugin API: everything a plugin can see and do, as types.
 *
 * This file is the contract. `host.ts` implements it over the editor's store; a plugin
 * repository type-checks against the single declaration file `npm run build:plugin-types`
 * bundles from it, published to `github.com/scm-js/plugin-api` and taken as a
 * devDependency. Nothing here is React, and nothing here is a Jotai atom: a plugin gets plain
 * functions and plain data. Changing a signature or a meaning in a way an existing
 * plugin would notice is an API change — bump `PLUGIN_API_VERSION`.
 *
 * `docs/plugins.md` is the prose tour; keep the two in step.
 */
import type { Scenario } from "../formats/chk/scenario";
import type { DoodadRecord, LocationRecord, SpriteRecord, UnitRecord } from "../formats/chk/sections/objects";
import type { LoadedTileset } from "../formats/tileset/load";
import type { TerrainType, TileInfo } from "../formats/tileset/palette";
import type { TilesetId } from "../data/tilesets";
import type { Rect } from "../editor/terrain";
import type { CommitParts, CommitReason } from "../editor/history";
import type { Diamond, IsomReport } from "../editor/isom";
import type { Bounds, LocationPatch } from "../editor/locations";
import type { FogMode } from "../editor/fog";
import type { SpriteKind } from "../editor/sprites";
import type { UnitGroup } from "../data/units";
import type { SpriteGroup } from "../data/sprites";
import type { EditorLayer, TerrainMode, ViewFlags, Toast } from "../app/view";
import type { Align, BleedingLine, CodeEffect, RunOptions, StackedLine, TextCode, TextLine, TextRun } from "../editor/textColors";
import type { DialogId } from "../components/dialogs/ids";
import type { MapImageOptions } from "../services/mapImage";
import type { TestMapOutcome } from "../services/testMap";
import type { RebuildResult, SectionInfo, SectionKnowledge } from "../editor/sections";
import type { CombineMode } from "../formats/chk/reader";
import type { ActionRecord, ConditionRecord, ReadonlyTrigger, TriggerRecord } from "../formats/chk/sections/triggers";
import type {
  ActionFlag, ActionType, AllianceStatus, BriefingActionType, Comparison, ConditionFlag, ConditionType,
  Order, PlayerGroup, ResourceType, ScoreType, SetModifier, SwitchAction, SwitchState, TriggerFlag,
  UnitClass, UnitState as TriggerUnitState,
} from "../formats/chk/sections/triggers";
import type { ActionDef, ArgDef, ArgKind, Choice, ConditionDef } from "../data/triggerDefs";
import type { TextTrigger, TriggerNames } from "../formats/triggers/text";
import type { TriggerRef, TriggerRefAccess, TriggerRefKind, TriggerRefs } from "../editor/triggerRefs";
import type { Issue, IssueLevel, IssueTarget } from "../editor/validate";
import type { MapStatistics } from "../editor/statistics";
import type { FindKind, FindOptions, FindResult } from "../editor/find";
import type { StringUsage } from "../editor/strings";
import type { PlacementProblem, PlacementRule, PlacementRuleContext, PlacementVerdict } from "../editor/placement";
import type { FlingyDat, ImagesDat, Race, SpritesDat, TechdataDat, UnitsDat, UpgradesDat, WeaponsDat } from "../formats/dat/dat";
import type {
  ForcePatch, ForceView, MapVersionView, PlayerPatch, PlayerSlotView, TechPatch, TechView, UnitTypePatch, UnitTypeView, UpgradePatch, UpgradeView, WeaponView,
} from "../editor/settings";
import type { MapVersion } from "../formats/chk/scenario";
import type { TextEncoding } from "../formats/text/encoding";
import type { ResizeResult } from "../editor/resize";
import type { SoundRow } from "../editor/sounds";
import type { CuwpSlotPatch, CuwpSlotView } from "../editor/cuwp";
import type { SaveOptions } from "../editor/save";
import type { BuiltBy } from "../editor/mapBuild";
import type { ChangeTilesetResult } from "../editor/tileset";
import type { SyncOp } from "../editor/sync";
import type { TerrainPick } from "../editor/terrain";
import type { SymmetryMode } from "../editor/symmetry";
import type { PlacementOptions } from "../editor/placement";
import type { DoodadPlacementOptions, DoodadVerdict } from "../editor/doodads";
import type { StartLayout, StartPlacementResult } from "../editor/startLocations";
import type { BlendCandidate, BlendOptions, Side } from "../editor/blend";
import type { StretchAxis } from "../editor/stretch";
import type { FairnessPlace, FairnessReport, UnmatchedResource } from "../editor/fairness";
import type { Clip, ClipParts, PasteMode, PasteResult } from "../editor/clipboard";
import type { StringImport } from "../editor/exchange";
import type { Preferences } from "../app/preferences";
import type { IconKind, IconLook } from "../formats/units/icons";

export type {
  TriggerRecord, ConditionRecord, ActionRecord, ConditionDef, ActionDef, ArgDef, ArgKind, Choice, TriggerNames, TextTrigger,
  TriggerRef, TriggerRefs, TriggerRefKind, TriggerRefAccess,
  Issue, IssueLevel, IssueTarget, MapStatistics, FindKind, FindOptions, FindResult, StringUsage, PlacementVerdict, PlacementProblem, PlacementRule, PlacementRuleContext,
  UnitsDat, WeaponsDat, UpgradesDat, TechdataDat, SpritesDat, FlingyDat, ImagesDat, Race, ViewFlags,
};
export type {
  PlayerSlotView, PlayerPatch, ForceView, ForcePatch, UnitTypeView, UnitTypePatch, WeaponView, UpgradeView, UpgradePatch, TechView, TechPatch, MapVersionView, MapVersion, TextEncoding, ResizeResult, SoundRow,
  CuwpSlotView, CuwpSlotPatch, SaveOptions, ChangeTilesetResult, TerrainPick, SymmetryMode, PlacementOptions, DoodadPlacementOptions, DoodadVerdict, StartLayout, StartPlacementResult,
  BlendCandidate, BlendOptions, Side, Clip, ClipParts, PasteMode, PasteResult, Toast, Preferences, StringImport, BuiltBy, IconKind, IconLook,
};
export type { Scenario, UnitRecord, SpriteRecord, DoodadRecord, LocationRecord, LoadedTileset, TerrainType, TileInfo, TilesetId, Rect, Diamond, Bounds, LocationPatch, FogMode, SpriteKind, UnitGroup, SpriteGroup, EditorLayer, TerrainMode, DialogId, MapImageOptions, SectionInfo, SectionKnowledge, CombineMode, RebuildResult, IsomReport };

/**
 * The version a host provides; a manifest that asks for a newer one is refused. It stays
 * at 1 while the API is only used by the plugins in the scm-js organisation and grows
 * with them — the first incompatible change after outside plugins exist bumps it.
 */
export const PLUGIN_API_VERSION = 1;

export interface Disposable {
  dispose(): void;
}

type Primitive = string | number | boolean | bigint | symbol | null | undefined;

/** A typed array without the calls that write to it, and with a read-only index. */
export type ReadonlyTyped<T> = { readonly [K in keyof T as K extends "set" | "fill" | "copyWithin" | "reverse" | "sort" ? never : K]: T[K] };

/**
 * `T` with every property, element and entry read-only, all the way down: arrays become
 * `readonly` arrays, a `Set` or `Map` its read-only form, a typed array `ReadonlyTyped`.
 */
export type DeepReadonly<T> =
  T extends Primitive | ((...args: never[]) => unknown) ? T
  : T extends Uint8Array | Uint16Array | Uint32Array ? ReadonlyTyped<T>
  : T extends Set<infer V> ? ReadonlySet<DeepReadonly<V>>
  : T extends Map<infer K, infer V> ? ReadonlyMap<K, DeepReadonly<V>>
  : T extends readonly (infer V)[] ? readonly DeepReadonly<V>[]
  : { readonly [K in keyof T]: DeepReadonly<T[K]> };

/**
 * The open map as a plugin sees it: the editor's own live object, typed so that writing
 * to it does not compile. A direct write would skip undo, the file's dirty tracking, the
 * repaint and a shared map's other editors — every change goes through `document.edit`,
 * `document.update` or `document.sections`.
 *
 * The object is live, so a read after an edit sees the edit; copy what you need to keep
 * (`[...scn.units]`, `scn.tiles.slice()`). A copy of a record is an ordinary one:
 * `{ ...scn.units[0], x: 64 }` is a `UnitRecord` to hand to `tx.addUnits`.
 */
export type ReadonlyScenario = DeepReadonly<Scenario>;

export type { ReadonlyTrigger };
export type { StretchAxis, FairnessPlace, FairnessReport, UnmatchedResource };

/**
 * A transaction builder's return type: whatever it likes, so long as it is not a promise.
 *
 * Everything asynchronous in this API is a promise — `await` it. The two transaction
 * builders (`document.edit` and `document.update`) are the exception, and deliberately
 * so: their operations apply as they are called and one commit closes the transaction
 * when the builder returns, so an `async` builder would commit the part of its work that
 * ran before the first `await` and leave the rest with nowhere to land: the transaction
 * is closed once the builder returns, and every call on it throws from then on. Do the
 * awaiting *before* the call:
 *
 * ```ts
 * await api.tileset.load();                       // the async part, first
 * api.document.edit("Fill", tx => tx.stampTerrain(rect, id));  // then the write
 * ```
 *
 * TypeScript refuses an `async` builder because of this type; `runTransaction` and
 * `runUpdate` also catch one at runtime, for a plugin written in plain JavaScript.
 */
export type Sync<T> = T extends PromiseLike<unknown>
  ? "a transaction builder must be synchronous: await before document.edit() / update(), not inside it"
  : T;

/* ── Manifest and module ────────────────────────────────── */

/** `plugin.json`, next to the entry file. Only `name` is required. */
export interface PluginManifest {
  name: string;
  /** Stable identifier (storage prefix, log prefix); derived from the name when absent. */
  id?: string;
  version?: string;
  description?: string;
  author?: string;
  homepage?: string;
  /** Entry file relative to the manifest; `plugin.ts` by default, then `plugin.js`. */
  entry?: string;
  /**
   * A built, self-contained JavaScript bundle of the plugin, relative to the manifest
   * (`"dist/plugin.js"`). When there is one the editor loads **it** and never `entry`:
   * one fetch, no TypeScript compiler, no import graph to walk — and the plugin may use
   * npm dependencies, which the source path cannot (`bundleModule` refuses a bare
   * specifier because it has no resolver).
   *
   * `entry` stays the source of truth and stays in the manifest: it is what a person
   * reads, what `npm run typecheck` checks, and what loads when there is no build. A
   * repository that publishes one builds it in CI at the tag it is loaded from — see
   * `docs/plugins.md`.
   */
  build?: string;
  /**
   * The plugin's face in Manage Plugins and on its own dialogs: an emoji (`"🗺️"`), a
   * `data:image/…` URI, an `https://…` image, or an image file beside the manifest
   * (`"icon.svg"`). Anything else is ignored — see `resolveIcon` in `loader.ts`.
   */
  icon?: string;
  /** The `PLUGIN_API_VERSION` the plugin was written against. */
  api?: number;
  /**
   * Plugins this one needs running, as the specs Manage Plugins takes
   * (`"github:owner/repo"`, `"github:owner/repo@v1.2.0"`, a URL to a `plugin.json`,
   * `"builtin:name"`). Adding this plugin installs them first, enabling it enables them,
   * and the editor starts them before it; a required plugin cannot be turned off or
   * removed while something enabled needs it.
   *
   * Which *version* of the required plugin is enough is not said here. The two plugins
   * meet through `api.services`: the required one provides a service with a `version`
   * (`ServiceOptions`), and this one checks `ServiceInfo.version` in its `watch` and says
   * so in its own words when it is too old. A version range in the manifest would have
   * the editor arbitrate a contract it never reads.
   */
  requires?: string[];
}

/** What `activate` may hand back: nothing, a cleanup function, or a Disposable. */
export type Deactivate = void | (() => void) | Disposable;

export type PluginActivate = (api: PluginApi) => Deactivate | Promise<Deactivate>;

/**
 * The shape of the entry module: `export default function activate(api) {…}`, or
 * `export default { activate }`, or `export function activate(api) {…}`.
 */
export interface PluginModule {
  activate: PluginActivate;
}

/** A manifest `icon` after resolution: a glyph to print, or an image to show. */
export type PluginIcon = { kind: "text"; text: string } | { kind: "image"; url: string };

export interface PluginInfo {
  /** Manifest id (or slug of the name). */
  id: string;
  name: string;
  /** The spec the plugin was installed from (`builtin:…`, `github:…`, a URL). */
  source: string;
  version?: string;
  /** The manifest's `icon`, resolved; absent when it declared none (or an unusable one). */
  icon?: PluginIcon;
}

/* ── The API ────────────────────────────────────────────── */

export interface PluginApi {
  readonly apiVersion: number;
  readonly plugin: PluginInfo;
  /**
   * The open map: what it says, and the three ways of writing to it — `edit` (terrain and
   * objects, one undo entry), `update` (the tables every dialog's OK writes) and
   * `sections` (raw bytes). Opening, saving, exporting and closing are here too.
   */
  readonly document: DocumentApi;
  /** The settings dialogs' tables, read-only; `document.update` writes them. */
  readonly settings: SettingsApi;
  readonly triggers: TriggersApi;
  /**
   * Reading the terrain: the tileset's paintable types, the ISOM lattice, flood regions,
   * blend candidates and the symmetry mode. Painting goes through `document.edit`.
   */
  readonly terrain: TerrainApi;
  /** The loaded tileset graphics: whether they are there, and the decoded files behind them. */
  readonly tileset: TilesetApi;
  /** What is selected on each object layer, the marked area, the active layer and the locked ones. */
  readonly selection: SelectionApi;
  /** Cut / Copy / Paste: the clip, its parts, and pasting — what the clipboard layer does. */
  readonly clipboard: ClipboardApi;
  /** The file formats behind File ▸ Import / Export: `.trg` and the strings text. */
  readonly exchange: ExchangeApi;
  /**
   * The palettes' current picks — the terrain brush, the unit, sprite and doodad, the fog
   * mode — and the placement options a plugin that places things should honour.
   */
  readonly palette: PaletteApi;
  readonly names: NamesApi;
  /** StarCraft's `<XX>` text control codes: what they mean, and what a string looks like drawn. */
  readonly text: TextApi;
  readonly query: QueryApi;
  readonly data: DataApi;
  /** Which set of game files the editor draws from — the game's own or a mod's — and installing, switching and removing sets. */
  readonly gameData: GameDataApi;
  /** Bit masks, special unit ids and the pixels-per-tile every record is written in. */
  readonly consts: ConstsApi;
  readonly graphics: GraphicsApi;
  readonly view: ViewApi;
  /**
   * Everything a plugin puts on the screen: the status line, toasts, dialogs, floating
   * panels, `confirm` / `alert` / `prompt` / `progress`, a map tool that owns the pointer,
   * a passive overlay drawn over the map, and picking an area or a tile.
   */
  readonly ui: UiApi;
  /** Items in the editor's menu bar. A path whose last segment names no submenu makes one. */
  readonly menu: MenuApi;
  /** Items in the right-click menus of the map and the terrain palette. */
  readonly contextMenu: ContextMenuApi;
  /** Key combinations, tried before the editor's own, and never while a text field has focus or a dialog is open. */
  readonly hotkeys: HotkeyApi;
  readonly commands: CommandsApi;
  /** Live objects one plugin holds out for others to use, found by name and watched for arriving. */
  readonly services: ServicesApi;
  /** The plugin's words in the editor's language: its own catalogues, and a `t` over them. */
  readonly i18n: I18nApi;
  readonly events: EventsApi;
  /**
   * Editing the map in front together with other editors: every change to it is handed out
   * as an op for the plugin to carry to them, and theirs come back in, in the order a
   * server puts them. The scmjs.dev plugin's shared maps are built on it; the transport,
   * the server and who may join are the plugin's.
   */
  readonly sync: SyncApi;
  /**
   * A small key-value store of the plugin's own, kept in the browser's local storage under
   * the plugin's id and listed with everything else in Preferences ▸ Storage.
   */
  readonly storage: StorageApi;
  /** `console.log` with the plugin's name in front. */
  log(...args: unknown[]): void;
  /**
   * A child of this API with a lifetime of its own. Everything registered through
   * `scope.api` — menu items, hotkeys, event listeners, panels, dialogs, overlays, map
   * tools, commands, services, trigger claims — goes when `scope.dispose()` is called, and
   * with the plugin if it is turned off first. After the dispose, the child's document
   * writes are refused as a turned-off plugin's are, so a timer or a fetch that outlives
   * the scope cannot change the map. Scopes nest.
   *
   * It is for a plugin that runs other code for a while and then takes it all back: the
   * API Playground runs each snippet in one. The child speaks as the same plugin — same
   * id, storage and log name.
   *
   * @example
   * // Register things for ten seconds, then take them all back.
   * const scope = api.scope();
   * scope.api.menu.add("Tools", { label: "Temporary item", run: () => scope.api.ui.status("Still here") });
   * setTimeout(() => scope.dispose(), 10_000);
   */
  scope(): PluginScope;
}

/** A child API that can be taken back as a whole (`PluginApi.scope`). */
export interface PluginScope extends Disposable {
  readonly api: PluginApi;
  /** True once `dispose` has run, or once the plugin that made the scope was turned off. */
  readonly disposed: boolean;
}

/* ── Document ───────────────────────────────────────────── */

export interface DocumentInfo {
  name: string;
  description: string;
  width: number;
  height: number;
  tileset: TilesetId;
  /** ERA as stored (the tileset is `era & 7`). */
  era: number;
  /** CHK VER: 59 original, 63 hybrid, 205 Brood War, 206 Remastered. */
  version: number;
  fileName: string | null;
  modified: boolean;
  /** Open to look at only (`OpenDocumentOptions.viewOnly`): every write throws and it is never saved. */
  viewOnly: boolean;
}

/** What one `document.edit` changed, per list. */
export interface EditResult {
  changed: boolean;
  tiles: number;
  isom: number;
  units: number;
  sprites: number;
  doodads: number;
  locations: number;
  fog: number;
  notes: string[];
}

export type MapFileFormat = "scx" | "scm" | "chk";

export interface ExportOptions {
  /** The container: the open file's (else `scx`) — `scx` / `scm` archives, `chk` the bare scenario. */
  format?: MapFileFormat;
  /** The file's name; defaults to the open file's, or the scenario name plus the format. */
  fileName?: string;
  /**
   * Compression, encryption and what is left out: over the options Save last used for this
   * map (or its defaults — PKWARE and encryption for a new map, the way it was opened for
   * an opened one), so the bytes are what Save would write unless you say otherwise.
   */
  saveOptions?: Partial<Omit<SaveOptions, "format">>;
  /**
   * False gives the map without its build steps (`document.buildSteps`): the scenario as the
   * editor holds it. By default the file is the one Save would write, steps run — except
   * from inside a step, where it is always the map without them.
   */
  built?: boolean;
}

/** `document.save` / `saveAs`. */
export interface SaveDocumentOptions {
  /** Write a copy: the document keeps its own name, handle and clean state. */
  copy?: boolean;
}

export interface ChangeTilesetOptions {
  tileset: TilesetId;
  /** ISOM id of the terrain the map is refilled with; the tileset's default when omitted. */
  terrainId?: number;
  /** Keep the tile numbers and change only ERA (what SCMDraft's switch does). */
  keepTiles?: boolean;
}

/** Why the map is leaving the editor: File ▸ Save (and its copies), Tools ▸ Test Map, or `document.export`. */
export type BuildPurpose = "save" | "test" | "export";

export interface BuildStepInput {
  /**
   * The map as Save would write it without the steps, or the step before this one's
   * output: an `.scx` / `.scm` archive, the archive extras inside.
   */
  map: Uint8Array;
  fileName: string;
  purpose: BuildPurpose;
  /** Aborted when the user chooses to save without waiting. */
  signal: AbortSignal;
}

/**
 * A compiler that stands between the map and the disk. The editor keeps showing the map
 * the user edits; whenever the map leaves — Save, Test Map, `export` — every step that
 * `applies` is run over the bytes, in the order the plugins were activated, and what the
 * last one returns is what is written. The editor stores the map as it was *before* the
 * steps inside the same file and gives that back on open, so a step's output (generated
 * triggers, a payload in the string table) never shows up in the editor.
 *
 * A step that throws, or that the user stops waiting for, does not stop a save: the map is
 * written without the steps and a notice says why. Test Map stops instead, since a map
 * without its built part is not the one to test. A bare `.chk` is never built.
 *
 * @example
 * api.document.buildSteps.add({
 *   id: "stamp",
 *   label: "Build stamp",
 *   // Only maps that carry this file are built; every other Save is untouched.
 *   applies: () => api.document.extras.get("my-plugin\\stamp.txt") !== null,
 *   async run({ map, purpose }) {
 *     api.log(`building ${map.length} bytes for ${purpose}`);
 *     return map; // an archive in, an archive out
 *   },
 * });
 */
export interface BuildStepSpec {
  /** Unique within the plugin; the file remembers `plugin id/id`. */
  id: string;
  /** What the notice says is running: "TrigScript". */
  label: string;
  /** Whether the open map has anything for this step. Cheap and synchronous; false leaves Save exactly as it was. */
  applies(): boolean;
  /**
   * Build. Return an archive (or a bare scenario) — the editor takes the scenario and any
   * *new* members from it and lays the final file out with the user's save options; the
   * map's own members are written as they were. Throw an `Error` whose message says what
   * is wrong in the user's terms. A plain `Error` is logged as a warning, a refusal the step
   * meant; anything else thrown (a `TypeError`, a class of your own) is logged as an error.
   */
  run(input: BuildStepInput): Promise<Uint8Array>;
}

/**
 * Work a plugin does on the *document* before the map's bytes are produced for Save, Test
 * Map or `export` — the place to bring generated content up to date, such as writing a
 * script's triggers into the trigger list with `document.update`. It runs before any
 * build step is asked whether it applies, so a step can rely on what it did.
 */
export interface BeforeBuildSpec {
  /** Unique within the plugin. */
  id: string;
  /** What a failure notice names: "TrigScript". */
  label: string;
  /** Whether there is anything to do for the open map. Cheap and synchronous; every save asks. Always, when omitted. */
  applies?(): boolean;
  /**
   * May be asynchronous and may write to the document. A throw does not stop the save:
   * the map is written as it stands and a notice shows the error's message, so word it
   * for the user. As with a build step, a plain `Error` is logged as a warning and anything
   * else as an error. Inside it `document.export()` answers the map as it stands, without
   * running anything.
   */
  run(ctx: { purpose: BuildPurpose; signal: AbortSignal }): void | Promise<void>;
}

export interface BuildStepsApi {
  add(spec: BuildStepSpec): Disposable;
  /** Run `spec.run` before the map's bytes are produced, every time the map leaves the editor. */
  before(spec: BeforeBuildSpec): Disposable;
  /** The steps behind the file the open map came from or was last saved to; null for a plain map. */
  builtBy(): BuiltBy[] | null;
}

/**
 * The files stored in the map archive next to `staredit\scenario.chk`: custom sounds,
 * graphics, and anything a plugin wants to keep with the map. Names are archive paths
 * with backslashes (`staredit\wav\hello.wav`). They are written on Save.
 *
 * @example
 * // Keep a small JSON file inside the map, in a folder of the plugin's own.
 * const name = "my-plugin\\notes.json";
 * const bytes = api.document.extras.get(name);
 * const notes = bytes ? JSON.parse(new TextDecoder().decode(bytes)) : { opened: 0 };
 * notes.opened++;
 * api.document.extras.set(name, new TextEncoder().encode(JSON.stringify(notes)));
 */
export interface ExtrasApi {
  list(): string[];
  get(name: string): Uint8Array | null;
  /** Add or replace a member; marks the map modified. */
  set(name: string, bytes: Uint8Array): void;
  /** Remove a member; true when there was one. */
  remove(name: string): boolean;
}

/** What `document.history()` answers. */
export interface DocumentHistory {
  /** Label of the entry Undo would take back; null with nothing to undo. */
  undo: string | null;
  redo: string | null;
  undoDepth: number;
  redoDepth: number;
}

/** Scenario ▸ Resize / Crop Map's form. Width and height are clamped to 1…256, the anchor to 0…8. */
export interface ResizeDocumentOptions {
  width: number;
  height: number;
  /** 3 × 3 grid, row-major: 0 top-left … 4 centre … 8 bottom-right. Default 4. */
  anchor?: number;
  /** ISOM id of the terrain for the new area (a `TerrainType.id`); the tileset's default when omitted. */
  terrainId?: number;
  /** Pull locations that hang past the new edge back inside; default true. */
  clampLocations?: boolean;
}

/**
 * Where a map opened or created goes. `"new"` opens it beside the open one, which stays
 * open behind it; `"current"` opens it in place of the open one, through the unsaved-changes
 * gate. Omitted, the editor follows its preference (several maps at once, on by default).
 * Either way the untouched blank map the editor started on is replaced, not kept.
 */
export type OpenInto = "new" | "current";

export interface OpenDocumentOptions {
  into?: OpenInto;
  /**
   * Open the map to look at, not to change — a replay's map, a preview. It always opens
   * beside the open map (`into` is ignored), so nothing is replaced and nothing is asked.
   * Panning, zooming, the layers and selecting work; every tool, menu and dialog that
   * would change it is off, and every write throws — `edit`, `update`, `sections` (except
   * `replaceFile(…, { asOpened: true })`, a reading of the file rather than an edit), `resize`,
   * `changeTileset`, `extras`, the clipboard's `cut` and `paste`, `save` and `saveAs` unless
   * as a copy, `sync.start`. It is never kept in Open Recent, and closing it asks nothing. File ▸ Edit a Copy
   * opens an ordinary copy. `label` is what the tab and the status bar call it ("Replay");
   * `true` is the plain "View only".
   */
  viewOnly?: boolean | { label?: string };
}

/** One open map, as `document.list()` reports it. `active` marks the one in front — the one every other call reads and writes. */
export interface OpenDocumentInfo {
  /** Stable for the map's life in this session; never reused. */
  id: number;
  /** The scenario's name. */
  name: string;
  fileName: string | null;
  tileset: TilesetId;
  width: number;
  height: number;
  modified: boolean;
  active: boolean;
  /** Open to look at only; see `OpenDocumentOptions.viewOnly`. */
  viewOnly: boolean;
}

/** File ▸ New's form: size, tileset, and the two strings the dialog asks for. */
export interface NewDocumentOptions {
  width: number;
  height: number;
  tileset: TilesetId;
  /** `Untitled Scenario` when omitted. */
  name?: string;
  /** Beside the open map or in place of it; see `OpenInto`. */
  into?: OpenInto;
  description?: string;
  /** ISOM id of the terrain to fill with; the tileset's default ground when omitted. */
  terrainId?: number;
  /**
   * Start locations to lay down for players 1..N, as `tx.placeStartLocations` would.
   * Part of making the map, so a fresh scenario has no history to undo them from.
   */
  startLocations?: number;
  startLayout?: StartLayout;
}

export interface DocumentApi {
  isOpen(): boolean;
  info(): DocumentInfo | null;
  /**
   * The live scenario, for reading — see `ReadonlyScenario`. To change the map, use
   * `edit`, `update` or `sections`.
   *
   * @example
   * const scn = api.document.scenario();
   * if (scn) {
   *   const marines = scn.units.filter((u) => u.unitId === 0);
   *   api.ui.status(`${marines.length} marines on a ${scn.width} × ${scn.height} map`);
   * }
   */
  scenario(): ReadonlyScenario | null;
  /**
   * Run `build` against a transaction and record what it did as one undo entry.
   * Operations apply as they are called, so later ones see earlier ones' results.
   * Returns an all-zero result with `changed: false` when no map is open.
   *
   * `build` is synchronous — see `Sync`. Await what you need (graphics, a pick, a
   * fetch) before the call, then write in one go. The transaction is closed when
   * `build` returns; a call on it after that throws.
   *
   * A builder that throws is rolled back: what it had applied is taken off the map
   * again, nothing reaches the history or the modified flag, and the error reaches you.
   *
   * @example
   * // One undo entry called "Fill", however many operations it takes.
   * await api.tileset.load();                 // the async part first
   * const [, ground] = api.terrain.types();   // the tileset's second flat terrain; none without the graphics
   * const result = api.document.edit("Fill", (tx) => {
   *   if (ground) tx.stampTerrain({ x0: 0, y0: 0, x1: 8, y1: 8 }, ground.id);
   *   tx.placeUnit(api.consts.unit.startLocation, 0, 4 * api.consts.tile, 4 * api.consts.tile);
   * });
   * api.ui.status(`${result.tiles} tiles, ${result.units} units`);
   */
  edit<R>(label: string, build: (tx: EditTransaction) => Sync<R>): EditResult;
  /**
   * The second kind of write: the tables and settings the dialogs edit — triggers, the
   * string table, switch names, the scenario's own properties — as one transaction, the
   * way a settings dialog's OK applies its whole form at once. Operations apply as they
   * are called; the commit marks the map modified, bumps what the chrome reads and
   * records what changed as one undo entry under `label`.
   * `build` is synchronous, as `edit`'s is, and closed when it returns.
   *
   * An update is not rolled back, so a builder that throws leaves what it wrote: the
   * sections it touched are committed — the map is modified, the chrome re-reads, the
   * undo entry holds what was written — and the error reaches you.
   *
   * @example
   * api.document.update("Rename", (tx) => {
   *   tx.properties({ name: "Lost Temple", description: "Four players." });
   * });
   */
  update<R>(label: string, build: (tx: UpdateTransaction) => Sync<R>): UpdateResult;
  undo(): string | null;
  redo(): string | null;
  /**
   * The undo and redo stacks' tops — the labels the Edit menu shows — and their depths, without moving anything.
   *
   * @example
   * const { undo } = api.document.history();
   * if (undo && (await api.ui.confirm(`Undo "${undo}"?`))) api.document.undo();
   */
  history(): DocumentHistory;
  /**
   * The id of the map in front — the one `info()`, `scenario()` and every write are
   * about — or null with no map. Stable for the map's life, so a plugin can key what it
   * keeps per map on it. (Null too for a scenario a test put in place without the editor.)
   */
  id(): number | null;
  /**
   * Every open map, in the order the editor lists them, the one in front marked `active`.
   * Empty with no map. The list changes only through `open`, `create`, `activate` and
   * `close` (by any plugin or the user), each of which fires the `"document"` event.
   *
   * @example
   * for (const map of api.document.list()) api.log(map.id, map.name, map.active ? "(in front)" : "");
   */
  list(): OpenDocumentInfo[];
  /**
   * Bring an open map to the front, as clicking its tab does: its history, selections and
   * view come back as they were left, and the `"document"` event fires with reason
   * `"switch"`. Nothing is re-read. True once it is in front (at once, when it already
   * was); false for an id that is not open. Call it for something the user asked for —
   * the map changing under someone mid-stroke is not a thing a plugin should do on its own.
   */
  activate(id: number): boolean;
  /**
   * Open a map file (`.scx` / `.scm` / `.chk`), the way File ▸ Open does: beside the open
   * map or in place of it as `options.into` (or, omitted, the editor's preference) says.
   * In place of a map with unsaved changes, when Preferences say to ask, the Close
   * Scenario dialog comes first and the user may cancel. Resolves true once the file is
   * the map in front, false when the user kept the current map or the file could not be
   * read (the status bar says why). `options.viewOnly` opens it to look at only.
   *
   * @example
   * const [file] = await api.ui.pickFiles({ accept: ".scx,.scm,.chk" });
   * if (file) await api.document.open(file, file.name, { into: "new" });
   * @example
   * // A replay's map, to draw over and not to change.
   * await api.document.open(chk, "Lost Temple.scx", { viewOnly: { label: "Replay" } });
   */
  open(file: File | Blob | Uint8Array, fileName?: string, options?: OpenDocumentOptions): Promise<boolean>;
  /**
   * A blank map the way File ▸ New makes one: flat ground of the tileset's default terrain
   * (or `terrainId`), an ISOM lattice to match, every section a fresh map needs. Beside
   * the open map or in place of it as `open` decides, through the same unsaved-changes
   * gate. Resolves true once the new map is in front, false when the user kept the
   * current one.
   *
   * @example
   * await api.document.create({ width: 128, height: 128, tileset: "jungle", name: "Sketch", startLocations: 4 });
   */
  create(options: NewDocumentOptions): Promise<boolean>;
  /**
   * The open map as a file, as Save would write it — the remembered save options, the
   * archive extras included — unless `saveOptions` says otherwise. Null when no map is open.
   *
   * @example
   * // The bytes Save would write, without saving: ready to upload or hand to another tool.
   * const file = await api.document.export({ format: "scx" });
   * if (file) api.ui.status(`${file.name}: ${file.size} bytes`);
   */
  export(options?: ExportOptions): Promise<File | null>;
  /**
   * File ▸ Save: write the map back where it came from with the options last confirmed
   * for it — into the file when the browser gave a handle, else through the browser's
   * save dialog or as a download; a map with no file yet goes through the Save dialog.
   * Resolves true once written, false when the user dismissed a dialog or the write failed
   * (the status bar and a toast say so).
   */
  save(options?: SaveDocumentOptions): Promise<boolean>;
  /** File ▸ Save As (or Save Copy As with `copy`): the Save dialog, resolving as `save` does. */
  saveAs(options?: SaveDocumentOptions): Promise<boolean>;
  /**
   * File ▸ Close: the map in front, or the open map `id` names, through the same
   * unsaved-changes gate as `open` (a map behind is brought to the front first, so the
   * question is about what the user sees). Resolves true once the map is closed — another
   * open map is then in front, or `isOpen()` is false — false when the user kept it or no
   * map has that id.
   */
  close(id?: number): Promise<boolean>;
  /**
   * A picture of the map as File ▸ Export ▸ Image draws it, as a PNG. `pixelsPerTile`
   * is the one dial (32 is the game's art 1:1, 1 is a minimap); the other options
   * default as the dialog's do. Needs the tileset graphics — without them, or without
   * a map, null.
   *
   * @example
   * // A minimap-sized picture of the whole map, four pixels to a tile.
   * const png = await api.document.renderImage({ pixelsPerTile: 4 });
   * if (png) await api.ui.saveFile(png, "minimap.png");
   */
  renderImage(options?: Partial<MapImageOptions>): Promise<Blob | null>;
  /**
   * Tools ▸ Test Map for bytes of the plugin's own — a built map that is not the open
   * one. On the desktop the file is written into the game's `Maps\scmJS` folder and, with
   * `launch` (the preference when omitted), the game is started; in a browser it is
   * written into the test folder the user picked once. It never downloads: a browser
   * with no folder answers null, so a plugin that has already saved the file says "open
   * it with Test Map" instead of handing out a second copy. `fileName` gets an archive's
   * extension if it lacks one.
   */
  test(bytes: Uint8Array, fileName: string, options?: { launch?: boolean }): Promise<TestMapOutcome | null>;
  /**
   * Scenario ▸ Resize / Crop Map: one undo step, as the dialog is (on a shared map, where
   * it replaces everyone's map, both history stacks are dropped instead). Content keeps its place relative to `anchor`
   * (a 3 × 3 grid, row-major, 4 = centre, the default); the new ground is `terrainId`
   * (the tileset's default when omitted); objects outside the new bounds are dropped,
   * locations clamped unless `clampLocations` is false. Null with no map.
   */
  resize(options: ResizeDocumentOptions): ResizeResult | null;
  /**
   * Scenario ▸ Map Properties ▸ Tileset: change ERA and lay the terrain again with the
   * new tileset's terrain (tile numbers do not carry across tilesets; the doodads go with
   * them, everything else stays). Waits for the new graphics so the fill uses real tiles.
   * Like `resize`, one undo step (on a shared map, the history is dropped instead). Null with no map.
   */
  changeTileset(options: ChangeTilesetOptions): Promise<ChangeTilesetResult | null>;
  readonly extras: ExtrasApi;
  /** The archive's members the editor could not read by name. */
  readonly archive: ArchiveApi;
  readonly sections: SectionsApi;
  readonly buildSteps: BuildStepsApi;
}

/**
 * The members of the map's archive the editor could not read by name — no `(listfile)`
 * names them and the scenario refers to none of them. They are not in `extras`; Save
 * writes them back exactly as they were stored, in the hash-table slots they came from.
 *
 * The game opens a member only by a name the scenario carries, so a member no such name
 * reaches is never opened. On a protected map they are mostly decoys, put there to fill
 * the hash table so that an editor has no room to add a file. When the table has no room
 * for what a save writes, Save leaves them out on its own; `dropUnreachable` does it now.
 *
 * @example
 * api.events.on("document", (e) => {
 *   if (e.reason !== "open") return;
 *   const { count } = api.document.archive.unreachable();
 *   if (count > 0) api.document.archive.dropUnreachable({ asOpened: true });
 * });
 */
export interface ArchiveApi {
  /**
   * The members no name the map refers to reaches, as the scenario stands now: how many,
   * and the bytes they take in the archive. Zero with no map open, for a bare `.chk`, and
   * for a map whose every member has a name.
   */
  unreachable(): { count: number; size: number };
  /**
   * Leave those members out of the next save, which then writes the archive with a hash
   * table of its own size. A member a name reaches — the map refers to it, or it has a name
   * but bytes this build cannot decode — stays. `asOpened` keeps the map unmodified, as
   * `sections.replaceFile` does, for a repair made as the map opens. `undo` puts them back
   * while the same map is in front and nothing else has changed them.
   */
  dropUnreachable(options?: { asOpened?: boolean }): { count: number; undo(): void };
}

/** What a raw section edit reported: the parser's remarks about the file it produced. */
export interface RawEditResult {
  /** Warnings from parsing the edited file (a truncated section, no usable DIM, …); empty when it read cleanly. */
  warnings: string[];
}

/** How `document.sections.replaceFile` installs the bytes. */
export interface ReplaceFileOptions {
  /**
   * Take the bytes as the file that was opened rather than as an edit: the map stays
   * unmodified, so closing it does not ask to save, while Save writes the bytes as given.
   * For a plugin that repairs a map as it opens — nothing the user did changed it. Use it
   * only right after an `"open"`, or to put back what was opened; anything else would
   * hide a change from the user. The history is dropped either way.
   *
   * @example
   * api.events.on("document", (e) => {
   *   if (e.reason !== "open") return;
   *   const fixed = repair(api.document.sections.file());
   *   if (fixed) api.document.sections.replaceFile(fixed, { asOpened: true });
   * });
   */
  asOpened?: boolean;
}

/**
 * The scenario file at the byte level: every section occurrence in the order Save would
 * write them, with the bytes it would write — unsaved edits already encoded — and raw
 * edits to any of them.
 *
 * A raw edit is a different kind of transaction from `document.edit`: the edited file is
 * parsed again from scratch and installed as the open document, so the change reaches
 * every part of the editor whether or not it models the section — and, as with Resize,
 * the undo history is dropped and every selection cleared. The map is marked modified
 * and the `"document"` event fires. Keep your own undo if you need one.
 *
 * Indices are positions in `list()` and shift when a section is inserted or removed
 * before them; take a fresh `list()` after every edit.
 *
 * @example
 * // The file's sections, largest first.
 * const sections = api.document.sections.list().sort((a, b) => b.size - a.size);
 * for (const s of sections) api.log(s.name, `${s.size} bytes`, s.spec ? "" : "(unknown to the editor)");
 */
export interface SectionsApi {
  /** Every occurrence in file order; empty without a map. */
  list(): SectionInfo[];
  /** A copy of one occurrence's payload. */
  bytes(index: number): Uint8Array;
  /**
   * The bytes the game acts on for a name — repeated occurrences combined the way the
   * game combines them (`SectionKnowledge.mode`) — or null when the file has none.
   */
  combined(name: string): Uint8Array | null;
  /** The whole CHK as Save would write it (the archive extras are `document.extras`). */
  file(): Uint8Array;
  /** What the editor knows about a section name, sized for the open map; null for an unknown name. */
  spec(name: string): SectionKnowledge | null;
  /** Every section the editor knows, sized for the open map. */
  known(): SectionKnowledge[];
  /** Replace one occurrence's payload. */
  write(index: number, bytes: Uint8Array): RawEditResult;
  /** Rename one occurrence (four characters; shorter names are padded with spaces). */
  rename(index: number, name: string): RawEditResult;
  /** Insert a section before `index` (`list().length` appends). */
  insert(index: number, name: string, bytes: Uint8Array): RawEditResult;
  remove(index: number): RawEditResult;
  /** Move the occurrence at `from` so that it sits at `to`. */
  move(from: number, to: number): RawEditResult;
  /**
   * Replace the whole CHK, the way File ▸ Open reads one. The map is marked modified,
   * unless `asOpened` says the bytes are a reading of the file as it was opened.
   */
  replaceFile(bytes: Uint8Array, options?: ReplaceFileOptions): RawEditResult;
  /**
   * The CHK inside a map file — an `.scx` / `.scm` archive's `staredit\scenario.chk`, or
   * the bytes themselves for a bare CHK — the way File ▸ Open reads it, for `replaceFile`.
   * Reads only; rejects with the reason for a file it cannot read.
   */
  chkOf(file: Uint8Array): Promise<Uint8Array>;
  /**
   * Bytes after the last chunk the reader could parse — what follows a chunk header with
   * a negative length, say. Save writes them back as they are; a `replaceFile` without
   * them drops them. Null when the file ends cleanly.
   */
  trailing(): Uint8Array | null;
  /** The sections a file of the open map's revision must carry to load, as Check Map tests them (`STRx` in place of `STR ` on a Remastered file). */
  required(): string[];
  /**
   * The bytes File ▸ New would write for a section on a map of this size, tileset and
   * revision — StarEdit's defaults for a settings table, the fixed VCOD, an empty list,
   * null terrain. Null for a section the editor cannot produce: one it does not model,
   * or an optional one a new map has no value for (CRGB, SWNM).
   */
  defaults(name: string): Uint8Array | null;
  /**
   * Re-encode sections from the editor's model, the way Save writes a dirty one, and
   * install the result like any other raw edit. This is what turns a protected file back
   * into a plain one: repeated occurrences collapse into one, a truncated or oversized
   * section comes back at the size the model encodes to, a string table whose offsets
   * point nowhere is rewritten with every string the editor could read. Names the editor
   * does not model, and modelled ones whose model is absent (no ISOM, no settings table),
   * are left as they are and missing from `rebuilt`; omit `names` for every modelled
   * section the map has a model for.
   */
  rebuild(names?: readonly string[]): RebuildResult;
}

/** What `tx.rebuildIsom` did. */
export interface IsomRebuildResult {
  /** The map had no usable ISOM, so one was created. */
  created: boolean;
  /** Lattice values that changed (every one of a created section). */
  changed: number;
  /** Diamonds the rebuild resolved from the tiles. */
  diamonds: number;
  /** Diamonds it had to guess — under doodads or off the edge. */
  unresolved: number;
}

/** Cells for the bulk terrain operations: a tile rect, or cell indices (`y * width + x`). */
export type Cells = Rect | Iterable<number>;

export interface EditTransaction {
  readonly scenario: ReadonlyScenario;
  readonly width: number;
  readonly height: number;

  /** MTXM (what the game draws) at a cell. */
  tileAt(x: number, y: number): number;
  /** TILE (the ground without doodads) at a cell. */
  groundAt(x: number, y: number): number;
  /** One tile into both sections. */
  setTile(x: number, y: number, id: number): void;
  /**
   * Many tiles into both sections; returns how many changed.
   *
   * @example
   * // Copy the tile in the top-left corner over a 4 × 4 square beside it.
   * api.document.edit("Repeat a tile", (tx) => tx.setTiles({ x0: 1, y0: 0, x1: 5, y1: 4 }, tx.tileAt(0, 0)));
   */
  setTiles(cells: Cells, id: number): number;
  /**
   * The Rect brush: flat left/right pairs by column parity, one random variation per
   * pair (`variation` pins it). Needs the tileset graphics; returns tiles changed.
   */
  stampTerrain(cells: Cells, terrainId: number, variation?: number): number;
  /** Lay terrain the way a new map is laid over `rect`, ISOM lattice included when the map has one. */
  fillFlat(rect: Rect, terrainId: number): number;
  /**
   * The isometric brush on one diamond: sets its ISOM value and regenerates the tiles
   * around it, cliffs and shores included. Needs ISOM and the tileset; returns whether
   * the terrain could be painted there.
   *
   * @example
   * await api.tileset.load();
   * const [terrain] = api.terrain.isomTypes();
   * if (terrain !== undefined) {
   *   api.document.edit("Paint a patch", (tx) => {
   *     for (const d of api.terrain.diamondsIn({ x0: 8, y0: 8, x1: 16, y1: 16 })) tx.paintIsom(d, terrain);
   *   });
   * }
   */
  paintIsom(d: Diamond, terrainId: number, extent?: number): boolean;
  /**
   * Paint a whole footprint in one pass, forming the transitions around its perimeter.
   * With keepDoodads, protect the tiles of placed scenery just for this stroke.
   * Where one pass would leave blank tiles (ground no tile joins, such as water beside
   * jungle), the footprint is painted a diamond at a time instead, as `paintIsom` paints,
   * whichever leaves fewer. A seeded random source makes the tile variations repeatable.
   * Returns the counts of changed and spared tiles and of tiles left blank, or null
   * without ISOM or a paintable terrain.
   */
  paintIsomDiamonds(diamonds: readonly Diamond[], terrainId: number, random?: () => number, keepDoodads?: boolean): { tiles: number; kept: number; blank: number } | null;
  /**
   * A terrain of another tileset (`terrain.borrowed()`) painted on `diamonds` by that tileset's own
   * isometric brush, each tile written as this tileset's copy of its picture — what the Isometric
   * tab's "From other tilesets" list paints. The diamonds are set at once, as one stroke. Only the
   * cells the stroke changes are written; pinned tiles are left as they are. Where a drawn border is known for the
   * terrain and the ground it meets (`borrowed()`'s `borders`), the border is laid as the brush lays it. False, with a note,
   * when the terrain is not one `borrowed()` listed, or `borrowed()` was not awaited first (the
   * other tileset's files are read there).
   *
   * @example
   * const [floor] = (await api.terrain.borrowed()).filter((b) => b.name === "Floor");
   * await api.document.edit("Floor room", (tx) => tx.paintBorrowed(api.terrain.diamondsIn({ x0: 8, y0: 8, x1: 24, y1: 20 }), floor.id));
   */
  paintBorrowed(diamonds: readonly Diamond[], terrainId: number): boolean;
  /**
   * A copied terrain (`terrain.copies()`) painted on `diamonds` by the isometric brush — what the Isometric tab's
   * "Copied terrain" list paints: the tileset's own brush lays the terrain, and each tile is written as the tile the
   * tileset holds for it at the copy's height. The block laid is the one that joins the ground under the diamonds best;
   * where its pieces are drawn to meet a terrain of the tileset, that terrain is laid under the diamonds first. The
   * diamonds are set at once, as one stroke; pinned tiles are left as they are. False, with a note, when the terrain is
   * not one `copies()` listed, or `copies()` was not awaited first.
   *
   * @example
   * const [mud] = (await api.terrain.copies()).filter((c) => c.complete);
   * await api.document.edit("Mud", (tx) => tx.paintCopy(api.terrain.diamondsIn({ x0: 8, y0: 8, x1: 24, y1: 20 }), mud.id));
   */
  paintCopy(diamonds: readonly Diamond[], terrainId: number): boolean;
  /**
   * Reconstruct the ISOM section from the tiles — for a map that arrived without one, or
   * whose lattice no longer matches after Rect / Tile edits: exact for terrain that was
   * laid down isometrically, a best guess under doodads and for hand-placed tiles. A
   * missing or wrongly sized ISOM is created (undo removes it again); an existing one gets
   * only the diamonds that differ. Needs the tileset graphics; null without them.
   */
  rebuildIsom(): IsomRebuildResult | null;

  /** A StarEdit-style unit record (fresh serial, valid/used masks) centred on map pixels. */
  makeUnit(unitId: number, owner: number, x: number, y: number): UnitRecord;
  addUnits(records: readonly UnitRecord[]): number[];
  removeUnits(indices: readonly number[]): number;
  /**
   * @example
   * // Give every selected unit to Player 2.
   * const selected = api.selection.units();
   * api.document.edit("Give to Player 2", (tx) => tx.updateUnits(selected, () => ({ owner: 1 })));
   */
  updateUnits(indices: readonly number[], patch: (u: UnitRecord) => Partial<UnitRecord>): number;
  /**
   * A unit the way the Units palette places one: a building snaps its placement box to
   * the tile grid (when the palette's *Snap to grid* is on), anything else lands where
   * you say, and nothing leaves the map. No placement checks — ask `canPlaceUnit` first
   * if you want them. Returns the record's index.
   */
  placeUnit(unitId: number, owner: number, x: number, y: number): number;
  /**
   * Whether the Units palette's placement checks, with its current options, allow a unit of this type centred there.
   *
   * @example
   * const marine = 0;
   * const x = 10 * api.consts.tile;
   * const y = 10 * api.consts.tile;
   * api.document.edit("Place a marine", (tx) => {
   *   if (tx.canPlaceUnit(marine, x, y)) tx.placeUnit(marine, 0, x, y);
   *   else tx.note("no room there");
   * });
   */
  canPlaceUnit(unitId: number, x: number, y: number): boolean;

  makeSprite(kind: SpriteKind, id: number, owner: number, x: number, y: number, opts?: { flipped?: boolean; disabled?: boolean }): SpriteRecord;
  addSprites(records: readonly SpriteRecord[]): number[];
  removeSprites(indices: readonly number[]): number;
  /** `makeSprite` + `addSprites` in one, kept on the map; returns the record's index. */
  placeSprite(kind: SpriteKind, id: number, owner: number, x: number, y: number, opts?: { flipped?: boolean; disabled?: boolean }): number;

  /** Stamp a doodad (a `dddata.bin` id) at a tile; returns its record index, or -1 when unknown or off the map. */
  placeDoodad(doodadId: number, tx: number, ty: number, owner?: number): number;
  /**
   * Place a doodad stretched along one of its axes: a ramp made wider, a bridge made
   * longer or wider (`palette.stretchAxes` lists the axes a doodad stretches along; any
   * of the four is accepted). The ends move apart and the middle is laid again in the gap,
   * `steps` times; a step is two tiles across (and one down or up on a diagonal), or one
   * tile down for `"s"`. A negative count stretches back from where the doodad stands.
   * `(tx, ty)` is the top-left tile the doodad would have unstretched.
   *
   * It goes down as terrain, as the editor's own stretch does: the tiles in both sections
   * and an overlay as a plain sprite, with no doodad record, since a map can only name a
   * doodad as the game ships it. Nothing checks the ground under it. Returns the flat
   * indices of the tiles it covers (pass them to `pin` to keep them), or an empty list
   * when the doodad is unknown, the graphics are missing or the stretch does not fit on
   * the map.
   *
   * @example
   * // A ramp three steps wider along its cliff, and kept as laid.
   * const ramp = api.palette.active().doodad;
   * const [axis] = api.palette.stretchAxes(ramp);
   * if (axis) api.document.edit("Wide ramp", (tx) => { tx.pin(tx.placeStretchedDoodad(ramp, 40, 30, axis, 3)); });
   */
  placeStretchedDoodad(doodadId: number, tx: number, ty: number, axis: StretchAxis, steps: number, owner?: number): number[];
  /** Supply a seeded random source for repeatable ground variations when the underlying tile is missing. */
  removeDoodads(indices: readonly number[], random?: () => number): number;
  /**
   * Make doodads plain terrain: their records go, their tiles stay (in TILE as well as
   * MTXM, so the cells are ground to every tool from here on) and an overlay stays as an
   * ordinary sprite. The way to touch up a ramp or a cliff piece tile by tile.
   * Returns records converted.
   */
  convertDoodads(indices: readonly number[]): number;

  /**
   * Stamp a `Clip` with its top-left tile at (tx, ty) inside this transaction — the
   * clipboard's paste without the clipboard: the clip can come from anywhere (`clipboard.copy`,
   * a library, a file), the user's own clip is left alone, and several stamps, or a stamp
   * and the strokes around it, make one undo step. Every part the clip carries is laid down
   * unless `parts` says otherwise; `mode` is `"merge"` unless given. Terrain and doodads
   * from another tileset are refused, as a paste refuses them, and anything off the map is
   * skipped, both said in the result's `notes`.
   *
   * @example
   * // Stamp the marked area again ten tiles to the right, as one undo step.
   * const area = api.selection.markedArea();
   * const clip = area && api.clipboard.capture({ rect: area });
   * if (area && clip) api.document.edit("Stamp", (tx) => { tx.paste(clip, area.x0 + 10, area.y0); });
   */
  paste(clip: Clip, tx: number, ty: number, options?: PasteOptionsSpec): PasteResult;

  /**
   * A location in the lowest free slot (pixel bounds); returns the slot, or -1 when the table is full.
   *
   * @example
   * const t = api.consts.tile;
   * api.document.edit("Add a location", (tx) => {
   *   const slot = tx.addLocation({ left: 4 * t, top: 4 * t, right: 8 * t, bottom: 8 * t }, "Beacon Alpha");
   *   if (slot < 0) tx.note("the location table is full");
   * });
   */
  addLocation(bounds: Bounds, name?: string, elevationFlags?: number): number;
  editLocation(index: number, patch: LocationPatch): boolean;
  removeLocations(indices: readonly number[]): number;

  /**
   * Set (`"fog"`) or clear the `players` bits (bit n = player n + 1) over cells; creates MASK on first use.
   *
   * @example
   * // Fog the left half of the map for Player 1 and Player 2.
   * const info = api.document.info();
   * if (info) {
   *   const half = { x0: 0, y0: 0, x1: info.width >> 1, y1: info.height };
   *   api.document.edit("Fog the west", (tx) => tx.setFog(half, 0b11, "fog"));
   * }
   */
  setFog(cells: Cells, players: number, mode: FogMode): number;

  /**
   * Tools ▸ Replace Terrain: every tile matching `from` (a flat terrain by ISOM id, or
   * one exact tile) becomes `to`, over `rect` or the whole map; pairs are laid as the
   * Rect brush lays them. Returns tiles changed. Terrain picks need the graphics.
   */
  replaceTerrain(from: TerrainPick, to: TerrainPick, rect?: Rect): number;
  /**
   * The bucket fill: the 4-connected area around (x, y) of the same terrain type (`match:
   * "terrain"`, the Rect fill) or the same exact tile (`"tile"`), laid with `terrainId`
   * as the Rect brush would, or set to `tileId`. Returns tiles changed.
   */
  fillArea(x: number, y: number, fill: { terrainId: number } | { tileId: number }, match?: "terrain" | "tile"): number;
  /**
   * The Blend brush: `id` goes on the cell beside the anchor tile on `side`
   * (`terrain.blendCandidates` ranks what fits). Returns whether the cell was on the map.
   */
  placeBlend(x: number, y: number, side: Side, id: number): boolean;
  /**
   * Lay a block (`terrain.blockFrom`, `terrain.blockOf`, or one you made) with its top-left at
   * tile (x, y), as the Tile brush lays a block: holes and cells off the map are skipped, a
   * pinned tile is written as `setTile` writes it, ISOM is untouched. Returns tiles changed.
   *
   * @example
   * const [piece] = api.terrain.pieces();
   * if (piece) api.document.edit("Lay a piece", (tx) => { tx.placeBlock(api.terrain.blockOf(piece), 12, 8); });
   */
  placeBlock(block: TileBlock, x: number, y: number): number;
  /**
   * Repeat a block over `cells` as a pattern, its copies lined up on `origin` (the map's corner
   * when omitted), as Fill Map does with a block: each cell takes the block's tile for its place
   * in the pattern, a hole leaves it alone. Same rules as `placeBlock`. Returns tiles changed.
   *
   * @example
   * // A strip of wall along the top of the marked area.
   * const area = api.selection.markedArea();
   * const wall = api.terrain.blockFrom({ group: 2314, slot: 0, cols: 4, rows: 9 });
   * if (area && wall) api.document.edit("Wall", (tx) => { tx.fillPattern({ ...area, y1: area.y0 + 9 }, wall, { x: area.x0, y: area.y0 }); });
   */
  fillPattern(cells: Cells, block: TileBlock, origin?: { x: number; y: number }): number;
  /**
   * The Heal brush over `cells`: where a tile joins a neighbour visibly (`terrain.seamStep`
   * over 8, what View ▸ Seam Overlay draws) and the tileset has a tile that joins better
   * and is the same to the game (the same flags bit for bit, the same kind of ground),
   * that tile is laid instead. How the map plays does not change. Tiles under a placed
   * doodad and pinned tiles are left alone. Needs the graphics; returns tiles changed.
   */
  heal(cells: Cells): number;
  /**
   * Heal, then search overlapping 2×2 blocks for neighbouring tiles that fit together.
   * Applies the same restrictions as `heal`. Returns the total tiles changed, the number
   * of blocks improved and how many additional visible seams the block search removed.
   * Pass [] for contextual blending using this map, or same-tileset examples to also
   * favour transitions observed there. Contextual blending spares likely hand-laid
   * tiles when the ISOM is in step with the tiles (`checkIsom` not `stale`) and describes
   * at least half of them. Otherwise, or without ISOM, handLaidSkipped is null. `decided`
   * counts the tiles the context laid otherwise than a heal without it (`byContext`) and,
   * given examples, otherwise than this map's own joins alone (`byReferences`, else null).
   */
  healPatches(cells: Cells, references?: readonly PieceMap[]): {
    tiles: number; patches: number; extraSeamsRemoved: number;
    context?: { references: number; joins: number; handLaidSkipped: number | null; decided: { byContext: number; byReferences: number | null } };
  };
  /**
   * Pin (or with `on` false, unpin) tiles. A pinned tile is left as it is by everything
   * that lays terrain by rule, in the editor and in a transaction alike: `paintIsom`,
   * `stampTerrain`, `fillFlat`, `fillArea`, `replaceTerrain`, `tilesFromIsom`, `heal` and `healPatches`.
   * `setTile`, `setTiles`, `placeBlend`, `paste` and the doodad calls still write it. Pins
   * are saved with the map. Returns how many tiles' pins changed.
   */
  pin(cells: Cells, on?: boolean): number;
  /**
   * What StarEdit does after an isometric edit: regenerate every tile from the ISOM
   * lattice (the reverse of `rebuildIsom`). Needs ISOM and the graphics; returns tiles
   * changed, or null without them.
   */
  tilesFromIsom(): number | null;
  /**
   * The cells and their images under the symmetry mode (Tools ▸ Symmetry…), each once —
   * what the built-in brushes paint over. With the mode off, the cells as given.
   */
  mirror(cells: Cells): number[];
  /**
   * A map pixel and its images under the symmetry mode, the original first.
   *
   * @example
   * // Follow Tools ▸ Symmetry: one marine at the point and one at each of its images.
   * api.document.edit("Marines", (tx) => {
   *   for (const p of tx.mirrorPoint(320, 320)) tx.placeUnit(0, 0, p.x, p.y);
   * });
   */
  mirrorPoint(px: number, py: number): { x: number; y: number }[];

  /** Shift units by a pixel delta; buildings re-snap to the grid when `snap` (the palette's option when omitted). Returns records changed. */
  moveUnits(indices: readonly number[], dx: number, dy: number, snap?: boolean): number;
  /**
   * Tools ▸ Auto-place Start Locations: one per player on a ring or in the corners, each
   * moved to the nearest spot the placement checks accept; `replace` removes the existing
   * ones first. Players count from 1.
   *
   * @example
   * api.document.edit("Four starts", (tx) => {
   *   const { placed } = tx.placeStartLocations({ players: 4, replace: true });
   *   tx.note(`${placed.filter(Boolean).length} of 4 placed`);
   * });
   */
  placeStartLocations(options: { players: number; layout?: StartLayout; margin?: number; replace?: boolean }): StartPlacementResult;

  updateSprites(indices: readonly number[], patch: (r: SpriteRecord) => Partial<SpriteRecord>): number;
  /** Shift sprites by a pixel delta, clamped to the map. Returns records changed. */
  moveSprites(indices: readonly number[], dx: number, dy: number): number;
  /** Change a doodad's owner or disabled flag (its tiles stay). Returns records changed. */
  updateDoodads(indices: readonly number[], patch: { owner?: number; disabled?: number }): number;

  /** Put Anywhere (slot 63) back to the whole map; returns whether it had to move. */
  restoreAnywhere(): boolean;

  /** Flip every tile's fog bit for `players`; returns tiles changed. */
  invertFog(players: number): number;
  /** Copy one player's fog (0-based) onto the players in the `to` bit mask (bit n = player n + 1); returns tiles changed. */
  copyFog(from: number, to: number): number;
  /** Fog or clear the connected area around (x, y) that shares `player`'s fog state, for `players`; returns tiles changed. */
  floodFog(x: number, y: number, player: number, players: number, mode: FogMode): number;

  /** A line for the status bar, appended to the label. */
  note(text: string): void;
}

/* ── Update transactions: tables and settings ───────────── */

/**
 * What one `document.update` changed: every section it marked dirty, in the order the
 * operations touched them, and `changed` false when they were all no-ops.
 */
export interface UpdateResult {
  changed: boolean;
  sections: string[];
  notes: string[];
}

/** TRIG or MBRF as a list. Operations apply as they are called, like `document.edit`'s. */
export interface TriggerListUpdate {
  /** The list as it stands, cloned. */
  list(): TriggerRecord[];
  count(): number;
  /** Replace the whole list. */
  set(list: TriggerRecord[]): void;
  /** Insert one (at the end without `at`); returns its index. */
  add(trigger: TriggerRecord, at?: number): number;
  /** Replace one record; false when there is none at `index`. */
  replace(index: number, trigger: TriggerRecord): boolean;
  remove(indices: readonly number[]): number;
  move(from: number, to: number): boolean;
  /**
   * Parse the text format (`triggers.text.print`'s inverse) and append the result, or
   * replace the list with `replace: true`. Strings the text names are interned as it
   * parses. Throws with the line number when the text does not parse.
   *
   * @example
   * const source = `
   * Trigger("Player 1"){
   * Conditions:
   *   Always();
   * Actions:
   *   Display Text Message(Always Display, "Welcome.");
   * }`;
   * api.document.update("Add a greeting", (tx) => { tx.triggers.fromText(source); });
   */
  fromText(source: string, options?: { replace?: boolean }): number;
}

/**
 * The string table. Nothing is ever renumbered: `set` overwrites a slot (every record
 * pointing at it sees the new text) and `intern` appends rather than reusing a slot
 * something else may share.
 */
export interface StringsUpdate {
  list(): (string | null)[];
  /**
   * The index of `text`: an identical entry when there is one, else a new one. 0 for `""`.
   *
   * @example
   * // Point the first trigger's first action at a new string, without touching the old one.
   * api.document.update("Reword", (tx) => {
   *   const [trigger] = tx.triggers.list();
   *   if (!trigger) return;
   *   trigger.actions[0].text = tx.strings.intern("Hold the line!");
   *   tx.triggers.replace(0, trigger);
   * });
   */
  intern(text: string): number;
  /** Overwrite one slot. */
  set(index: number, text: string): void;
  /** Install a whole table; unreferenced trailing blanks are dropped, other indices keep their place. */
  apply(list: (string | null)[]): void;
  /**
   * File ▸ Import ▸ Strings: `index<TAB>text` lines (`exchange.formatStrings` writes
   * them) set in place, indices past the end appended. Returns how many were replaced and added.
   */
  import(text: string): { replaced: number; added: number };
}

export interface SwitchesUpdate {
  names(): string[];
  /**
   * Name a switch (0-based); `""` clears the name. Creates SWNM on the first one.
   *
   * @example
   * api.document.update("Name a switch", (tx) => tx.switches.setName(0, "Gate is open"));
   */
  setName(index: number, name: string): void;
}

/**
 * The second kind of write (see `document.update`): the tables and settings the editor's
 * own dialogs edit. Operations apply to the scenario as they are called — a string
 * interned on one line is there for the trigger added on the next — and the commit at
 * the end marks the map modified and tells the chrome to re-read.
 */
export interface UpdateTransaction {
  readonly scenario: ReadonlyScenario;
  /** TRIG. */
  readonly triggers: TriggerListUpdate;
  /** MBRF, the mission briefing's own list of the same records. */
  readonly briefing: TriggerListUpdate;
  readonly strings: StringsUpdate;
  /** SWNM. */
  readonly switches: SwitchesUpdate;
  /** SPRP: the scenario's name and description (`""` restores the file-name default). */
  properties(patch: { name?: string; description?: string }): void;
  /** OWNR / SIDE / COLR / CRGB / FORC: the Player Settings and Player Colors dialogs. */
  readonly players: PlayersUpdate;
  /** FORC: the Force Settings dialog. */
  readonly forces: ForcesUpdate;
  /** UNIS / UNIx and PUNI: the Unit Settings dialog. */
  readonly unitTypes: UnitTypesUpdate;
  /** UPGS / UPGx and UPGR / PUPx: the Upgrade Settings dialog. */
  readonly upgrades: UpgradesUpdate;
  /** TECS / TECx and PTEC / PTEx: the Technology Settings dialog. */
  readonly techs: TechsUpdate;
  /** WAV and the archive's sound files: the Sound Editor. */
  readonly sounds: SoundsUpdate;
  /** UPRP / UPUS: the Create Unit with Properties slots (Triggers ▸ Unit Properties Slots…). */
  readonly cuwp: CuwpUpdate;
  /** Scenario ▸ Map Revision: VER / TYPE and, moving to or from Remastered, the string table's width. */
  setVersion(version: MapVersion, extendedStrings?: boolean): void;
  /**
   * Scenario ▸ Map Revision: how the string table's text is written to bytes. A map's
   * file carries no note of it; the editor guesses on open (`document.version().textEncoding`)
   * and this is the correction. The strings are unchanged; the table is re-encoded on save.
   */
  setTextEncoding(encoding: TextEncoding): void;
  /** A line for the status bar, appended to the label. */
  note(text: string): void;
}

/**
 * @example
 * // Make Player 2 a Zerg computer.
 * const computer = api.names.playerTypes().find((t) => t.label === "Computer");
 * const zerg = api.names.races().find((r) => r.label === "Zerg");
 * if (computer && zerg) {
 *   api.document.update("Player 2: Zerg computer", (tx) => { tx.players.set(1, { type: computer.value, race: zerg.value }); });
 * }
 */
export interface PlayersUpdate {
  /** All 12 slots, 0-based, with the effective colour and force. */
  list(): PlayerSlotView[];
  /** Patch one slot; colours and forces apply to the eight playable slots only. */
  set(slot: number, patch: PlayerPatch): boolean;
}

export interface ForcesUpdate {
  list(): ForceView[];
  set(force: number, patch: ForcePatch): boolean;
}

export interface UnitTypesUpdate {
  /** The effective row for a units.dat id — the dat's numbers where the type is on "use default". */
  get(unitId: number): UnitTypeView;
  /**
   * Patch one type. Setting any number turns "use default" off for it (seeding the untouched
   * columns from the dat, as the dialog does); `useDefault: true` puts it back. Hit points are
   * whole points. `name` is the custom name (`""` restores the default); `available` edits PUNI.
   *
   * @example
   * // Marines with 80 hit points and a name of their own.
   * api.document.update("Tougher marines", (tx) => { tx.unitTypes.set(0, { hitPoints: 80, name: "Veteran Marine" }); });
   */
  set(unitId: number, patch: UnitTypePatch): boolean;
}

export interface UpgradesUpdate {
  get(upgradeId: number): UpgradeView;
  set(upgradeId: number, patch: UpgradePatch): boolean;
}

export interface TechsUpdate {
  get(techId: number): TechView;
  set(techId: number, patch: TechPatch): boolean;
}

export interface SoundsUpdate {
  /** The 512 WAV slots in use, joined with the archive (`present` says whether the file is there). */
  list(): SoundRow[];
  /**
   * Put `path` (`staredit\wav\name.wav`, or just `name.wav`) in the first free slot — the
   * existing slot when it is already listed — and, with `bytes`, store the file in the archive.
   * Returns the slot, or -1 when all 512 are taken.
   */
  add(path: string, bytes?: Uint8Array): number;
  /** Clear a slot; with `deleteFile`, remove the archive member too. */
  remove(slot: number, deleteFile?: boolean): boolean;
}

/**
 * The 64 Create Unit with Properties slots. A slot is addressed 0-based here; the action
 * that uses one stores the number 1-based (`target` = slot + 1), as `CuwpSlotView.index`
 * + 1. A view's field is `null` where the created units keep the type's default.
 */
export interface CuwpUpdate {
  list(): CuwpSlotView[];
  get(index: number): CuwpSlotView | null;
  /**
   * Patch one slot: a number sets the field and its "applied" bit, `null` clears the bit;
   * a boolean forces a special state, `null` leaves it to the unit. `used` is StarEdit's
   * "in use" tick, on by itself once the slot sets anything.
   */
  set(index: number, patch: CuwpSlotPatch, used?: boolean): boolean;
  /** Back to an empty, unticked slot. */
  clear(index: number): boolean;
}

/* ── Settings (read) ────────────────────────────────────── */

/**
 * What the settings dialogs show, read without a transaction: the same views
 * `document.update`'s `tx.players` … `tx.techs` hand out. Every list is empty and every
 * single read null when no map is open.
 *
 * @example
 * for (const p of api.settings.players().slice(0, 8)) {
 *   api.log(`Player ${p.slot + 1}: ${p.typeName}, ${p.raceName}, ${p.forceName ?? "no force"}`);
 * }
 */
export interface SettingsApi {
  players(): PlayerSlotView[];
  player(slot: number): PlayerSlotView | null;
  forces(): ForceView[];
  unitType(unitId: number): UnitTypeView | null;
  /** Every type with a name, in id order. */
  unitTypes(): UnitTypeView[];
  upgrade(upgradeId: number): UpgradeView | null;
  upgrades(): UpgradeView[];
  tech(techId: number): TechView | null;
  techs(): TechView[];
  sounds(): SoundRow[];
  /** Whether a player (0-based) may build a unit type — PUNI's per-player byte resolved against its global default. */
  unitAvailable(player: number, unitId: number): boolean;
  /** The Create Unit with Properties slots, 0-based, with how many actions name each. */
  cuwpSlots(): CuwpSlotView[];
  cuwpSlot(index: number): CuwpSlotView | null;
  version(): MapVersionView | null;
}

/* ── Triggers ───────────────────────────────────────────── */

/**
 * What each condition and action type takes: the argument list in the order StarEdit's
 * TrigEdit shows it, each naming the record field it lives in and the kind of value it
 * is (a player group, a unit id, a location, a comparison, …). Everything that displays
 * or edits a trigger reads this table, the editor's own dialogs included.
 *
 * @example
 * // What the first action of the first trigger is, with the name and kind of each argument.
 * const action = api.triggers.list()[0]?.actions[0];
 * const def = action && api.triggers.defs.action(action.type);
 * if (def) api.log(def.name, def.args.map((a) => `${a.label} (${a.kind}) in .${a.field}`));
 */
export interface TriggerDefsApi {
  conditions(): ConditionDef[];
  condition(type: number): ConditionDef | undefined;
  actions(briefing?: boolean): ActionDef[];
  action(type: number, briefing?: boolean): ActionDef | undefined;
  /** The values an enumerated argument kind can take, with their labels. */
  choices(kind: ArgKind): Choice[];
  choiceLabel(kind: ArgKind, value: number): string | undefined;
  /** The value behind a label or one of its aliases, for parsing. */
  choiceValue(kind: ArgKind, text: string): number | undefined;
}

/**
 * Printing and parsing the text trigger format (File ▸ Import / Export ▸ Triggers).
 *
 * @example
 * // Save the triggers as text, the form File ▸ Export ▸ Triggers writes.
 * const text = api.triggers.text.print(api.triggers.list());
 * await api.ui.saveFile(new Blob([text], { type: "text/plain" }), "triggers.txt");
 */
export interface TriggerTextApi {
  print(triggers: readonly ReadonlyTrigger[], options?: { briefing?: boolean }): string;
  /**
   * Parse text into records, resolving names against the open map (and interning the
   * strings it mentions). Throws a `TriggerTextError` carrying the line on bad input,
   * and then no string was added: the map is as it was.
   */
  parse(source: string, options?: { briefing?: boolean }): TextTrigger[];
  /** One trigger as its `Trigger(…)` block. */
  one(trigger: ReadonlyTrigger, options?: { briefing?: boolean }): string;
}

/**
 * Reading triggers, and the pure helpers that make them presentable. Writing goes
 * through `document.update`.
 */
export interface TriggersApi {
  /** TRIG, cloned. */
  list(): TriggerRecord[];
  /** MBRF, cloned. */
  briefing(): TriggerRecord[];
  /** SWNM as names, StarEdit's `Switch N` where there is none. */
  switchNames(): string[];
  /** How many conditions and actions mention each switch. */
  switchUsage(): number[];
  /** The name context the text format resolves against: the map's locations, units, switches and strings. */
  names(): TriggerNames;
  readonly defs: TriggerDefsApi;
  readonly text: TriggerTextApi;
  /** An empty trigger owned by the given player groups (All Players by default). */
  newTrigger(players?: readonly number[]): TriggerRecord;
  /** A condition of a type, with StarEdit's defaults for its arguments. */
  newCondition(type: number): ConditionRecord;
  newAction(type: number, briefing?: boolean): ActionRecord;
  isPreserved(trigger: ReadonlyTrigger): boolean;
  setPreserved(trigger: ReadonlyTrigger, on: boolean): TriggerRecord;
  /** The indices of the triggers any of these player groups own. */
  triggersFor(list: readonly ReadonlyTrigger[], groups: readonly number[]): number[];
  /**
   * The three lines the trigger list shows: players, conditions, actions.
   *
   * @example
   * for (const trigger of api.triggers.list()) {
   *   const line = api.triggers.summarize(trigger);
   *   api.log(`${line.players}: ${line.conditions} → ${line.actions}`);
   * }
   */
  summarize(trigger: ReadonlyTrigger, briefing?: boolean): { players: string; conditions: string; actions: string };
  /** A trigger's `Comment` action text, when it has one. */
  comment(trigger: ReadonlyTrigger): string | null;
  /**
   * EUD: the player value that reaches a memory address through the deaths table
   * (`(address − consts.triggers.deathsTable) / 4`, the address rounded down to a dword)
   * — what a Deaths condition or Set Deaths action stores in `player` with `unitId` 0 to
   * read or write that dword.
   */
  epd(address: number): number;
  /** EUD: the address a record's `player` and `unitId` reach through the deaths table — `epd`'s inverse, and a plain death counter's cell as an address. */
  addressOf(player: number, unitId?: number): number;
  /**
   * A content fingerprint of a trigger: the same wherever it sits in the list and
   * whatever the game's bookkeeping bits say. What a plugin that generates triggers
   * finds its run by (`TriggerClaimSpec.locate`), and what an editor keeps a selection
   * by across a list that changed under it.
   */
  fingerprint(trigger: ReadonlyTrigger): string;
  /**
   * Every death-counter cell (`[player, unit]`) and switch the triggers read or write —
   * TRIG when `list` is omitted. A player group counts as every slot it can resolve to
   * (`Current Player` as the trigger's owners); a class unit (*Any unit*, *Men*, …)
   * counts for nothing, and an EUD player is an address, not a cell. What a plugin that
   * allocates counters or switches of its own must keep clear of.
   *
   * @example
   * // A switch no trigger touches, for a plugin that needs one of its own.
   * const taken = new Set(api.triggers.usage().switches);
   * const free = Array.from({ length: 256 }, (_, i) => i).find((i) => !taken.has(i));
   * api.log(free === undefined ? "every switch is in use" : `${api.names.switch(free)} is free`);
   */
  usage(list?: readonly ReadonlyTrigger[]): { cells: [player: number, unit: number][]; switches: number[] };
  /**
   * What each trigger reads, writes and names — TRIG when `list` is omitted, one entry per
   * trigger in list order. A condition *reads* (a switch, a death counter, the timer, a
   * player's ore, units at a location); an action *writes* (Set Switch, Set Deaths, Create
   * Unit, Move Location's target, Victory) or *uses* something without changing it (the
   * location units appear at, the text a message shows, a sound). Player groups are
   * resolved to slots against the map's forces, *Current Player* as the trigger's owners;
   * a Deaths record past the counters is a `memory` reference with its address.
   *
   * What a plugin needs to draw how triggers depend on each other, find a switch that is
   * set and never tested, or answer "which triggers can end the game". With `briefing`,
   * MBRF, where only strings and sounds are referred to.
   *
   * @example
   * // Switches something tests that nothing ever sets.
   * const refs = api.triggers.references().flatMap((t) => t.refs).filter((r) => r.kind === "switch");
   * const set = new Set(refs.filter((r) => r.access === "write").map((r) => r.id));
   * const never = [...new Set(refs.filter((r) => r.access === "read" && !set.has(r.id)).map((r) => r.id))];
   */
  references(list?: readonly ReadonlyTrigger[], options?: { briefing?: boolean }): TriggerRefs[];
  /**
   * The 0-based player slots a player group names on the open map: a slot itself, the
   * members of a force, players 1–12 for *All Players* (as conditions and the unit actions
   * take it; as a trigger's owner it is players 1–8), and for *Current Player* the slots of
   * `owners` (the groups a trigger is ticked for). `approximate` when the group is only
   * settled while the game runs (*Foes*, *Allies*, *Neutral Players*, *Non Allied Victory
   * Players*); `players` is then every slot it could name.
   */
  resolvePlayers(group: number, owners?: readonly number[]): { players: readonly number[]; approximate: boolean };
  /**
   * Tell the editor that a run of the trigger list is generated by this plugin. The
   * Trigger Editor badges those rows, locks them and offers the plugin's own editor in
   * place of the form; the Text Trigger Editor fences them in comments; Import Triggers
   * says what a replace would remove. The claim lives until `remove()` or the plugin's
   * deactivation; call `refresh()` after a rebuild so the editors ask `locate` again.
   *
   * @example
   * // Fingerprints of the triggers this plugin generated, kept as it generates them.
   * const mine = new Set<string>();
   * const isMine = (t: Parameters<typeof api.triggers.fingerprint>[0]) => mine.has(api.triggers.fingerprint(t));
   * const claim = api.triggers.claim({
   *   label: "the wave generator",
   *   badge: "waves",
   *   locate(list) {
   *     const start = list.findIndex(isMine);
   *     if (start < 0) return null;
   *     let count = 1;
   *     while (start + count < list.length && isMine(list[start + count])) count++;
   *     return { start, count };
   *   },
   *   describe: () => "Made by the wave generator. Change the waves there, not here.",
   * });
   * // After regenerating: update `mine`, then
   * claim.refresh();
   */
  claim(spec: TriggerClaimSpec): TriggerClaimHandle;
  /**
   * Every plugin's claims as located in `list` (TRIG as it stands, when omitted), first
   * run first — what an editor of the trigger list needs to fence or lock the generated
   * runs. A claim whose `locate` finds nothing, or throws, is left out.
   */
  claims(list?: readonly ReadonlyTrigger[]): TriggerClaimRange[];
}

/** One claimed run as `triggers.claims` located it. */
export interface TriggerClaimRange {
  pluginId: string;
  /** `TriggerClaimSpec.label`: what generated the run, as a sentence would use it. */
  label: string;
  /** The badge word the trigger list shows; the plugin's id by default. */
  badge: string;
  start: number;
  count: number;
}

/**
 * A run of triggers a plugin generates and owns. It is found by *content*: the
 * editors work on copies of the list with their own unsaved inserts and removals, so
 * `locate` is asked with whatever list an editor holds and answers where the run is
 * in it — by a hash of the records, say — or null when the records are not there.
 */
export interface TriggerClaimSpec {
  /**
   * What generated the run, in words, as a sentence would use it: `"the trigger script"`.
   * `label`, `badge` and `openLabel` are given in English and shown through the plugin's
   * registered catalogues, so they follow a language change; `api.triggers.claims` hands
   * back the English.
   */
  label: string;
  /** The word on the badge the trigger list shows on each row; the plugin's id by default. */
  badge?: string;
  /** Where the run sits in `list`, or null when it is not there (edited by hand, or gone). */
  locate(list: readonly ReadonlyTrigger[]): { start: number; count: number } | null;
  /** A sentence about one trigger of the run (its index in `list`), shown in place of the editor's form. */
  describe?(index: number, list: readonly ReadonlyTrigger[]): string;
  /** Open the plugin's own editor on that trigger — the button under the sentence. */
  open?(index: number, list: readonly ReadonlyTrigger[]): void;
  /** That button's label; `Open <plugin name>` by default. */
  openLabel?: string;
}

export interface TriggerClaimHandle extends Disposable {
  /** The editors ask `locate` again (after a rebuild, or when the run moved). */
  refresh(): void;
  remove(): void;
}

/* ── Query ──────────────────────────────────────────────── */

/** A start location on the map: the record's index, its owner and where it sits. */
export interface StartLocation {
  index: number;
  owner: number;
  /** Map pixels. */
  x: number;
  y: number;
  /** The tile it is centred on. */
  tx: number;
  ty: number;
}

/**
 * Reading the open map: what is under a point, what lies in a rectangle, and the
 * editor's own analyses — Check Map's issues, Tools ▸ Statistics, the Ctrl+F search and
 * the string usage map the String Editor is built on.
 *
 * Everything here is a read: nothing changes the map, and nothing throws without one
 * (an empty list, or null).
 *
 * @example
 * // Check Map's findings in the log, and the view taken to the first one that has a place.
 * const issues = api.query.validate();
 * for (const issue of issues) api.log(issue.level, issue.where, issue.text);
 * const target = issues.find((i) => i.target)?.target;
 * if (target?.kind === "dialog") api.ui.open(target.id);
 * else if (target) api.view.goTo(target);
 */
export interface QueryApi {
  /** The topmost unit whose sprite box covers a map pixel, or -1. */
  unitAt(px: number, py: number): number;
  /** Every unit whose centre lies in a tile rect. */
  unitsIn(rect: Rect): number[];
  /** Units owned by a player (0-based). */
  unitsOf(owner: number): number[];
  spriteAt(px: number, py: number): number;
  spritesIn(rect: Rect): number[];
  /** The doodad covering a tile, or -1. */
  doodadAt(tx: number, ty: number): number;
  /** The smallest location covering a map pixel (never Anywhere), or -1. */
  locationAt(px: number, py: number): number;
  /** Locations wholly inside a tile rect (never Anywhere). */
  locationsIn(rect: Rect): number[];
  /** The map's start locations, by player. */
  startLocations(): StartLocation[];
  /**
   * Whether a unit type may be placed centred there, and what stops it; null with no map.
   *
   * @example
   * const verdict = api.query.placement(106, 640, 640); // a Terran Command Center
   * api.ui.status(verdict?.problem ? `Blocked: ${verdict.reason}` : "It fits.");
   */
  placement(unitId: number, x: number, y: number): PlacementVerdict | null;
  /**
   * StarEdit's ground check for a doodad with its top-left tile at (tx, ty): `ok`, or the
   * cells (row-major) whose ground is not what `DoodadInfo.required` asks for. It reads the
   * map as it is right now — inside a `document.edit` that is the map with the transaction's
   * earlier changes in — so a plugin can paint a cliff and then look for where a ramp fits.
   * Null with no map or without the tileset graphics.
   */
  doodadPlacement(doodadId: number, tx: number, ty: number): DoodadVerdict | null;
  /** The MASK bits at a tile: bit n set = player n + 1 starts fogged there (every bit when the map has no MASK). */
  fogAt(tx: number, ty: number): number;
  /** The string table as it stands (index 0 is nothing); empty with no map. */
  strings(): (string | null)[];
  /** Check Map: every issue the editor knows how to spot, with a `target` to go to. */
  validate(): Issue[];
  /**
   * Tools ▸ Statistics: tile, unit, resource and player counts. Null without a map.
   *
   * @example
   * const stats = api.query.statistics();
   * if (stats) api.ui.status(`${stats.units.total} units, ${stats.resources.fields} mineral fields, ${stats.triggers.count} triggers`);
   */
  statistics(): MapStatistics | null;
  /**
   * The Ctrl+F search over units, locations, sprites, strings and triggers.
   *
   * @example
   * // Select every unit whose name contains "marine".
   * const hits = api.query.find({ kind: "units", query: "marine" });
   * api.selection.setLayer("units");
   * api.selection.setUnits(hits.map((h) => h.index));
   */
  find(options: FindOptions): FindResult[];
  /** Every record that refers to each string index. */
  stringUsage(): Map<number, StringUsage[]>;
  /**
   * String slots nothing refers to.
   *
   * @example
   * for (const index of api.query.unusedStrings()) api.log(index, api.names.string(index));
   */
  unusedStrings(): number[];
}

/* ── The view ───────────────────────────────────────────── */

/** Where `view.goTo` should take the user. Issues from `query.validate` carry one. */
export type GoTo =
  | { kind: "tile"; x: number; y: number }
  | { kind: "unit"; index: number }
  | { kind: "sprite"; index: number }
  | { kind: "location"; index: number }
  /** Opens the Trigger Editor (or, with `briefing`, the Mission Briefing) on that trigger. */
  | { kind: "trigger"; index: number; briefing?: boolean };

/**
 * The map view: where the viewport is looking, how far in, and what it draws over the
 * terrain. A plugin that finds something needs this to show the user where it is.
 */
export interface ViewApi {
  zoom(): number;
  /** 0.25 … 8, as the zoom control's steps. */
  setZoom(zoom: number): void;
  /** The tiles on screen. */
  visible(): Rect;
  /** Scroll so a tile is in the middle of the viewport. */
  center(x: number, y: number): void;
  /**
   * Bring a tile rect onto the screen, gliding there by the shortest way rather than
   * jumping, and leaving the view alone when the rect is already visible. With `fit` the
   * view zooms out (never in) as far as the rect needs. Resolves once the view is there;
   * `false` when the user, or another request, moved it first — a plugin that follows its
   * own work around the map takes that as its cue to stop.
   *
   * @example
   * const shown = await api.view.reveal({ x0: 0, y0: 0, x1: 16, y1: 16 }, { fit: true });
   * if (!shown) api.log("the user moved the view first");
   */
  reveal(rect: Rect, options?: RevealOptions): Promise<boolean>;
  /**
   * Scroll to an object (and select it, for a unit, sprite or location).
   *
   * @example
   * // Player 1's start location, selected and in the middle of the view.
   * const start = api.query.startLocations().find((s) => s.owner === 0);
   * if (start) api.view.goTo({ kind: "unit", index: start.index });
   */
  goTo(target: GoTo): void;
  /** The tile under the pointer, as the status bar shows it. */
  cursorTile(): { x: number; y: number };
  /** The View menu's ticks: grid, locations, units, sprites, doodads, fog, … */
  flags(): ViewFlags;
  /**
   * Set some of the View menu's ticks, as the person would from the menu. The editor
   * remembers five of them from one session to the next (`grid`, `locationNames`,
   * `animateWater`, `animateUnits`, `hdGraphics`), so a plugin that changes one of those
   * for a moment should put it back; the rest start each session on their defaults.
   * @example
   * api.view.setFlags({ grid: !api.view.flags().grid });
   */
  setFlags(patch: Partial<ViewFlags>): void;
  /** Grid spacing in map pixels (32 = one tile). */
  gridSize(): number;
  setGridSize(size: 8 | 16 | 32 | 64 | 128): void;
  /**
   * Highlight something on the map for a moment: the rect an edit filled, the units it
   * placed, the location it moved. Fades by itself; several may run at once. Nothing to
   * clean up.
   *
   * @example
   * // Mark the top-left corner for Player 1's fog, and show where that was.
   * const rect = { x0: 0, y0: 0, x1: 8, y1: 8 };
   * const r = api.document.edit("Fog a corner", (tx) => tx.setFog(rect, 0b1, "fog"));
   * if (r.changed) api.view.flash({ rect });
   */
  flash(target: FlashTarget): void;
}

/** How `view.reveal` brings a rect on screen. */
export interface RevealOptions {
  /** Zoom out to the zoom control's nearest step that fits the rect (plus the margin); never zooms in. Off by default. */
  fit?: boolean;
  /** Glide rather than jump. On by default. */
  animate?: boolean;
  /** Tiles kept clear between the rect and the viewport's edge when the view has to move. 1 by default. */
  margin?: number;
}

/* ── Commands ───────────────────────────────────────────── */

export interface CommandSpec {
  /**
   * The command's id. One without a dot is namespaced under the plugin
   * (`"paint" → "paint-plugin.paint"`); one with a dot is taken as it is, so a plugin
   * can offer a stable name others call.
   */
  id: string;
  /** What a menu or a command list should call it. */
  title: string;
  enabled?: () => boolean;
  run: (...args: unknown[]) => unknown;
}

export interface CommandInfo {
  id: string;
  title: string;
  pluginId: string;
  enabled: boolean;
}

/**
 * Named things a plugin can do, so a menu item, a hotkey, a context entry and another
 * plugin all reach the same one. `menu.add`, `contextMenu.add` and `hotkeys.add` take a
 * `command` id in place of a `run`.
 *
 * @example
 * api.commands.register({ id: "count", title: "Count units", run: () => api.document.scenario()?.units.length ?? 0 });
 * api.menu.add("Tools", { label: "Count units", command: "count" });
 * api.hotkeys.add("Ctrl+Alt+U", { command: "count" });
 * // Any plugin can run it by its full id, and gets what it returns.
 * api.log(api.commands.run(`${api.plugin.id}.count`));
 */
export interface CommandsApi {
  register(spec: CommandSpec): Disposable;
  /** Run one, whoever registered it; the command's own return value, or undefined when there is no such command. */
  run(id: string, ...args: unknown[]): unknown;
  has(id: string): boolean;
  /** Every command registered by every plugin. */
  list(): CommandInfo[];
}

/* ── Services ───────────────────────────────────────────── */

export interface ServiceInfo {
  id: string;
  pluginId: string;
  version: number;
}

export interface ServiceOptions {
  /** The provider's version of the contract, 1 by default; a consumer that needs a newer one checks `ServiceInfo.version`. */
  version?: number;
}

/**
 * A command is one thing to do; a service is a thing to *hold* — an account another
 * plugin signs in through, a connection, a catalogue. A plugin provides one live object
 * under a name and every other plugin reaches it by that name, whatever order they were
 * activated in: `watch` answers at once with what is there and again whenever the
 * provider arrives or goes.
 *
 * The object's shape is the provider's to publish (a `contract.d.ts` in its repository,
 * taken as a dev dependency and imported with `import type`, which is erased before the
 * loader sees it); the editor never reads it. A name without a dot is namespaced under
 * the plugin (`"account"` → `"scmjs-dev.account"`); one with a dot is taken as it is.
 *
 * @example
 * interface Clock { now(): number }
 * // The provider. The name becomes "<plugin id>.clock".
 * api.services.provide<Clock>("clock", { now: () => Date.now() }, { version: 1 });
 * // A consumer, in any plugin, whichever of the two started first.
 * api.services.watch<Clock>(`${api.plugin.id}.clock`, (clock, info) => {
 *   api.log(clock ? `clock v${info?.version}: ${clock.now()}` : "no clock yet");
 * });
 */
export interface ServicesApi {
  /** Hold an object out under a name. Providing the same name again replaces it; the Disposable withdraws it. */
  provide<T extends object>(id: string, service: T, options?: ServiceOptions): Disposable;
  /** The object under a name, or null when no plugin provides it. */
  get<T extends object>(id: string): T | null;
  has(id: string): boolean;
  /** Called at once with the current object (or null) and again on every change of provider. */
  watch<T extends object>(id: string, listener: (service: T | null, info: ServiceInfo | null) => void): Disposable;
  /** Every service provided by every plugin. */
  list(): ServiceInfo[];
}

/* ── Graphics ───────────────────────────────────────────── */

/** A picture the editor already has: the canvas it draws from, and its size in pixels. */
export interface PluginImage {
  image: HTMLCanvasElement;
  width: number;
  height: number;
}

export interface RenderClipOptions {
  /** Pixels per tile; 32 (the game's own) by default. A thumbnail wants 4–8. */
  pixelsPerTile?: number;
  /** Which parts to draw; every part the clip carries by default. */
  parts?: Partial<ClipParts>;
}

/**
 * The pictures the viewport draws, for a plugin's own lists and previews: the same
 * cached canvases, so asking for one costs nothing after the first time. Everything is
 * null when the graphics it needs were never extracted — a plugin shows a name instead.
 *
 * @example
 * // A marine in Player 2's colours. The picture is the editor's own cached canvas, so draw
 * // from it instead of moving it into your page.
 * await api.graphics.load();
 * api.ui.panel({
 *   title: "Marine",
 *   mount(body) {
 *     const show = () => {
 *       const picture = api.graphics.unitImage(0, { owner: 1 });
 *       if (!picture) { body.textContent = api.names.unit(0); return; } // not loaded, or no graphics
 *       const canvas = api.ui.el("canvas", { width: picture.width, height: picture.height });
 *       canvas.getContext("2d")?.drawImage(picture.image, 0, 0);
 *       body.replaceChildren(canvas);
 *     };
 *     api.graphics.requestUnit(0);
 *     const loaded = api.graphics.onImageLoaded(show);
 *     show();
 *     return () => loaded.dispose();
 *   },
 * });
 */
export interface GraphicsApi {
  /** Whether the tileset graphics and the unit tables are in memory. */
  ready(): { tileset: boolean; units: boolean };
  /** Fetch both; resolves with what is available afterwards. */
  load(): Promise<{ tileset: boolean; units: boolean }>;
  /** A unit type in its editor pose, in a player's colours (`owner` 0 by default). */
  unitImage(unitId: number, options?: { owner?: number }): PluginImage | null;
  /** A THG2 sprite: a sprites.dat image for `"pure"`, a unit for `"unit"`. */
  spriteImage(kind: SpriteKind, id: number, options?: { owner?: number; flipped?: boolean }): PluginImage | null;
  /** One 32 × 32 megatile of the open map's tileset. */
  tileImage(tileId: number): PluginImage | null;
  /** A doodad drawn from its own tiles. */
  doodadImage(doodadId: number): PluginImage | null;
  /**
   * Part of the map as File ▸ Export ▸ Image draws it — the same render, cropped to a
   * tile rect. Everything it needs is loaded first; null without a map or a canvas.
   */
  renderRect(rect: Rect, options?: Partial<MapImageOptions>): Promise<Blob | null>;
  /**
   * A `Clip` drawn as the clipboard layer's paste ghost draws it: the picture (its own
   * tiles, or the catalogue's for a doodad-only clip), then units, sprites and doodad
   * overlays with the viewport's own graphics, then location boxes — a thumbnail for a
   * list of clips, or the ghost under the pointer while a plugin stamps one. It is drawn
   * with the graphics of the clip's *own* tileset (`clip.era`), which are in memory for
   * the open map once loaded; a clip from another tileset answers null until
   * `tileset.load(id)` has fetched that one. So does a missing tileset or a page with no
   * canvas. Synchronous and uncached:
   * keep the result while the clip and the tileset stay the same.
   */
  renderClip(clip: Clip, options?: RenderClipOptions): PluginImage | null;
  /** The colour a player's units are drawn in, `#rrggbb`. */
  playerColor(owner: number): string;
  /**
   * Start fetching the GRPs a unit type needs, and say whether they are already in
   * memory. Graphics load lazily, so the first `unitImage` for a type is often null —
   * ask for it here, redraw on `onImageLoaded`, and the list fills in.
   */
  requestUnit(unitId: number): boolean;
  requestSprite(kind: SpriteKind, id: number): boolean;
  /**
   * The game's own button picture for a unit type, an upgrade or a technology — the icon
   * its command card shows — 36 × 34 at most and transparent round the edges. `look`
   * colours it as the game does: `"normal"` yellow (the default), `"disabled"` grey,
   * `"selected"` white. It does not depend on the map or its tileset. A unit type past 227
   * has a picture only where the data set carries a sheet for every type
   * (`unit\cmdbtns\uniticons.grp`). Null for an id with no picture (a turret, a type past
   * 227 without that sheet) and until `requestIcons` has the pictures;
   * null for good from a game data copy made before the editor kept them (installing the
   * game data again brings them). The canvas is the editor's own cached one: draw from it.
   *
   * @example
   * // A row of what a player researched, as the game's icons, with the names where there are no pictures.
   * const show = () => list.replaceChildren(...done.map((r) => {
   *   const icon = api.graphics.icon(r.kind, r.id);
   *   if (!icon) return api.ui.el("span", {}, r.kind === "tech" ? api.names.tech(r.id) : api.names.upgrade(r.id));
   *   const canvas = api.ui.el("canvas", { width: icon.width, height: icon.height });
   *   canvas.getContext("2d")?.drawImage(icon.image, 0, 0);
   *   return canvas;
   * }));
   * api.graphics.requestIcons();
   * api.graphics.onImageLoaded(show);
   * show();
   */
  icon(kind: IconKind, id: number, options?: { look?: IconLook }): PluginImage | null;
  /**
   * Start fetching the icon pictures (one sheet holds them all), and say whether they are
   * in memory. `onImageLoaded` fires when they arrive.
   */
  requestIcons(): boolean;
  /** A GRP finished loading: anything drawn from one may look different now. */
  onImageLoaded(listener: () => void): Disposable;
  /**
   * Draw one frame of a GRP you hold — a mod's picture, one you made — the way the editor
   * draws a unit's: through a tileset's palette, with the team colour slots in a player's
   * colour, index 0 transparent. Either kind of GRP is read (the run-length one units use,
   * and the uncompressed one of the interface pictures). The canvas is the GRP's whole box,
   * as `unitImage`'s is. Resolves null when the bytes are no GRP, the frame is past its
   * last, or there is no game data to take the palette from. A GRP drawn through
   * `remapping` (fire, sparks) or Remastered's pictures are not drawn here.
   *
   * @example
   * const grp = await api.gameData.read("unit/terran/marine.grp");
   * const pic = grp && (await api.graphics.grpImage(grp, 0, { palette: "jungle", teamColor: 1 }));
   * if (pic) panelBody.append(pic.image);
   */
  grpImage(grp: Uint8Array, frame: number, options?: GrpImageOptions): Promise<PluginImage | null>;
}

/** How `graphics.grpImage` draws a GRP. */
export interface GrpImageOptions {
  /**
   * The tileset whose palette the picture is drawn through, by its file name: `badlands`,
   * `platform`, `install`, `ashworld`, `jungle`, `desert`, `ice` or `twilight`. The open
   * map's by default.
   */
  palette?: string;
  /**
   * The player whose colour the team slots (indices 8–15) take, as the open map colours
   * its players; 0 by default. Null leaves them the palette's own.
   */
  teamColor?: number | null;
  /** Mirrored left to right, as a unit facing the other way is drawn. */
  flipped?: boolean;
  /** As a shadow: a half-transparent black silhouette. */
  shadow?: boolean;
}

/* ── Game data ──────────────────────────────────────────── */

/**
 * The game's own tables, as the editor decoded them: `units.dat` and its neighbours.
 * `names` gives the labels, this gives the numbers — hit points, costs, build times,
 * weapons, flags, the sprite and image each unit draws through.
 *
 * Everything is null until the tables are loaded (`load`), and stays null when the game
 * data was never extracted.
 *
 * @example
 * if (await api.data.load()) {
 *   const units = api.data.units()!;
 *   // units.dat keeps hit points in 256ths.
 *   api.log(`Marine: ${units.hitPoints[0] / 256} HP, ${units.mineralCost[0]} minerals, ${api.data.race(0)}`);
 * } else {
 *   api.log("no game data installed");
 * }
 */
export interface DataApi {
  ready(): boolean;
  load(): Promise<boolean>;
  units(): UnitsDat | null;
  weapons(): WeaponsDat | null;
  upgrades(): UpgradesDat | null;
  techs(): TechdataDat | null;
  sprites(): SpritesDat | null;
  flingy(): FlingyDat | null;
  images(): ImagesDat | null;
  /** Which race a unit type belongs to, from its flags. */
  race(unitId: number): Race;
  /** The GRP path an image id draws from, relative to `unit\`. */
  imagePath(imageId: number): string | null;
}

/* ── Data sets ──────────────────────────────────────────── */

/**
 * A data set: one set of game files the editor draws from. The default is the game's
 * own; any other is installed under an id of its own, the same formats with some of the
 * files replaced — its tables at any width (the game's, DatExtend's expanded layout or
 * GPTP's `.datex`), its tilesets at any size.
 */
export interface GameDataProfile {
  /** Lower-case letters, digits and hyphens, up to 40 characters. */
  id: string;
  /** What the dialog and the status line call it. */
  name: string;
  /**
   * Where the data set's makers publish it, an `http(s)` address. A map saved with the data
   * set records it, and someone who opens that map without the data set is told it. The
   * editor never fetches it.
   */
  url?: string;
  /**
   * The races the data set adds to the game's own, when they are declared (no game file says
   * what a mod's races are called). Kept with the id: a profile handed to `attach` or
   * `install` with races keeps them, and one without gets those kept before for the same id —
   * after a new release of the mod (a new hash) as well. `setRaces` changes them. Absent in an
   * editor from before races a data set adds (`api.gameData.source()?.profile.races ?? []`).
   */
  races?: DataSetRace[];
}

/** A race a data set adds to the game's own. */
export interface DataSetRace {
  /** The race byte: 8–255. (0–7 are the game's and cannot be declared.) */
  id: number;
  /** What it is called, 40 characters at most, trimmed, not empty. */
  name: string;
  /** The lower-case letter its per-race files go by (`game\<letter>console.pcx`, `rez\statbtn<letter>.bin`), when it has them. */
  letter?: string;
  /** The game's race it plays as, where only the game's three are known: 0, 1 or 2. Absent: not declared. */
  like?: 0 | 1 | 2;
  /**
   * The unit types (units.dat ids) that are this race's, when the data set says: the Units palette and the unit lists
   * group them under the race's name, its units and then its buildings, in this order. Which race a type belongs to
   * is the mod's code, not its files (a type's StarEdit race flags may say Terran), so nothing fills it in. A type two
   * races list goes to the race with the lower byte; a type the data set does not have is left out. An editor from
   * before 0.21.0 keeps the field and groups the palette as before.
   */
  units?: number[];
}

/** Where the session's game data comes from. */
export interface GameDataSource {
  /**
   * `bundled` (this build's own files, or the desktop app's extraction), `stored` (a copy kept in the browser),
   * `reader` (a data set read through a function in memory, `gameData.attach`), or `none`.
   */
  kind: "bundled" | "stored" | "reader" | "none";
  /** One line, as Help ▸ Game Data… shows it. */
  label: string;
  /** The data set the files belong to. */
  profile: GameDataProfile;
  /** Set when the desktop app extracted the files from a StarCraft installation. */
  desktop: boolean;
  /**
   * The data set's hash, where one is known: what a map saved with it records. The mod's
   * hash, as the play page and `scmjs mod info` work it out (`docs/mods.md`, "The mod's
   * hash"): sixteen hex digits over every file the set provides — its game files, the
   * plugins it carries and its FireGraft project — never compared with anyone's copy.
   */
  hash?: string;
  /**
   * The data set this one was laid over, when it was: `GameDataFiles.base` for an installed
   * set, and for a set in memory (`kind: "reader"`) the set in use when it was attached.
   */
  base?: string;
}

/** Bytes for an install: a `File` / `Blob`, or already an array. */
export type GameDataBytes = Blob | Uint8Array;

/** What a data set is installed from. */
export interface GameDataFiles {
  /**
   * The archives, `StarDat.mpq` and `BrooDat.mpq` among them — a mod replaces files, it
   * does not bring the rest. The game's own are read first, then the others in the order
   * given, later ones winning as in the game.
   */
  archives: readonly { name: string; data: GameDataBytes }[];
  /** Loose files by member path (`arr/units.dat`, `arr/units.datex`, `unit/terran/marine.grp`), read before any archive. */
  files?: readonly { path: string; data: GameDataBytes }[];
  /**
   * Lay the files over the copy of this data set (an id from `profiles()`; the game's own is
   * `"starcraft"`) instead of over the game's archives, which `archives` then need not hold.
   * A copy the play page has used (one made with the game's files for playing) has every
   * picture the tables name; an older one has only what its own units show.
   */
  base?: string;
}

/**
 * What a `GameDataReader` is told beside the path it is asked for.
 */
export interface GameDataReadContext {
  /**
   * The file as the game's archives name it, in lower case with backslashes:
   * `arr\units.dat` for `arr/units.dat`, `rez\stat_txt.tbl` for `tileset/stat_txt.tbl`,
   * `tileset\jungle\ofire.pcx` for `tileset/jungle.ofire.pcx`. A mod keeps its files under
   * these names, so a reader can look the file up without knowing the copy's layout. Null
   * for `unit/manifest.json` and `tileset/manifest.json`, the extraction's own lists.
   */
  member: string | null;
  /**
   * A file of the data set the reader was attached over, by its path in the extracted copy:
   * the game's own file beneath a mod's, to compare with or to answer from. Null when that
   * set has no such file. The same as `gameData.read(path, { under: true })`.
   */
  under(path: string): Promise<Uint8Array | null>;
}

/**
 * A data set that is a function in memory (`gameData.attach`): asked for a file by its path
 * in the extracted copy (`arr/units.dat`, `unit/zerg/drone.grp`), it answers the bytes, or
 * null to leave the file to the data set underneath. It may answer at once or with a promise.
 * `file` names the same file as the game does and reads the set underneath.
 *
 * It need not answer `unit/manifest.json`: when it answers null the editor takes the list
 * of the set underneath and works out from the reader's own files which tables are in
 * GPTP's `.datex` layout and whether it brings unit names (`rez/unitnames.tbl`) and command
 * card pictures (`unit/cmdbtns/uniticons.grp`). A reader that answers one is taken at its word.
 */
export type GameDataReader = (path: string, file: GameDataReadContext) => Uint8Array | null | undefined | Promise<Uint8Array | null | undefined>;

/** How `gameData.read` reads. */
export interface GameDataReadOptions {
  /**
   * Read the data set under the one in use: when a set in memory is attached
   * (`gameData.attach`), the set it was attached over — the game's own file beneath a mod's,
   * without the reader being asked. The set in use when none is attached.
   */
  under?: boolean;
}

/**
 * The game data as a whole: which set of files the editor draws from, and installing,
 * switching and removing sets — the plugin side of Help ▸ Game Data…. What is *in* the
 * files is `data` (the tables), `tileset` (the graphics), `graphics` (the pictures) and
 * `names` (the labels, which follow the loaded set: a unit, weapon, upgrade or
 * technology a mod renamed shows its new name, and the rest keep StarEdit's).
 *
 * A data set is a name over files in the game's own formats, at whatever width they
 * have: a units.dat of more than 228 types gives the palette more types (named by
 * `rez\unitnames.tbl` and pictured by `unit\cmdbtns\uniticons.grp` where the data set has
 * them), a tileset of more than 2,048 groups draws its extended tiles. Installing lays the
 * files over the game's two archives, as a loader does, or over a copy already here (`base`).
 *
 * @example
 * // A mod plugin: install its files once, then draw with them.
 * const sets = await api.gameData.profiles();
 * if (!sets.some((p) => p.id === "my-mod")) {
 *   const files = await api.ui.pickFiles({ multiple: true }); // an empty list when the user cancels
 *   if (files.length > 0) await api.gameData.install({ id: "my-mod", name: "My Mod" }, { archives: files.map((f) => ({ name: f.name, data: f })) });
 * }
 * await api.gameData.select("my-mod");
 */
export interface GameDataApi {
  /** The session's source, or null while it is still being resolved at startup. */
  source(): GameDataSource | null;
  /** The data set in use — the game's own until another is selected. */
  profile(): GameDataProfile;
  /** Every data set with a copy here, the game's own first. */
  profiles(): Promise<GameDataProfile[]>;
  /**
   * Extract a data set from its files, store it under `profile.id` and switch to it. The
   * archives must include the game's own two; the promise rejects with the reason when
   * they do not or the extraction fails. `progress` is 0–1 with a label, as the dialog's bar.
   */
  install(profile: GameDataProfile, files: GameDataFiles, progress?: (fraction: number, label: string) => void): Promise<GameDataSource>;
  /**
   * Switch to a data set. Everything decoded from the previous one is dropped and the
   * viewport redraws from the new files; a set with no copy here falls back to the game's
   * own. Resolves with the source in use afterwards.
   */
  select(id: string): Promise<GameDataSource>;
  /** Remove a data set's copy (never the game's bundled files). True when there was one. */
  remove(id: string): Promise<boolean>;
  /**
   * One file of the data set in use, by its path in the extracted copy: the archive path in
   * lower case with forward slashes (`arr/units.dat`, `tileset/jungle.cv5`,
   * `unit/zerg/drone.grp`). `tileset/manifest.json` and `unit/manifest.json` list what was
   * extracted. Null when the copy has no such file, or there is no game data.
   *
   * @example
   * // A mod's units.dat against the game's beneath it, while the mod is attached.
   * const mine = await api.gameData.read("arr/units.dat");
   * const theirs = await api.gameData.read("arr/units.dat", { under: true });
   */
  read(path: string, options?: GameDataReadOptions): Promise<Uint8Array | null>;
  /**
   * Where a copy keeps a file the game's archives name `member` — the path `read` and a
   * `GameDataReader` take: `arr\units.dat` is `arr/units.dat`, `rez\stat_txt.tbl` is
   * `tileset/stat_txt.tbl`, `tileset\jungle\ofire.pcx` is `tileset/jungle.ofire.pcx`. Any case,
   * either slash.
   */
  storedPath(member: string): string;
  /**
   * Draw from a data set that is a function in memory: every file is asked of `read` first,
   * and what it leaves (null) comes from the data set in use now. Nothing is stored and the
   * choice is not remembered — `select`, `install` or a reload leave it. The table and
   * picture editor's loop: change a file, `reload()`, see the map drawn with it. Units'
   * Remastered pictures are not drawn from such a data set (what it changed is not known).
   * `options.hash` is what a map saved with the set records and Test Map hands on (sixteen
   * hex digits by the rule of `GameDataSource.hash`); it can follow later with `rehash`.
   * Attaching reads everything again, even with the same profile and function.
   * Resolves with the source in use afterwards.
   *
   * @example
   * // Try a units.dat edit on the open map without installing anything.
   * const edited = new Map<string, Uint8Array>([["arr/units.dat", myUnitsDat]]);
   * await api.gameData.attach({ id: "draft", name: "Draft" }, (path) => edited.get(path) ?? null);
   * // … later, after changing the bytes in `edited`:
   * api.gameData.reload();
   */
  attach(profile: GameDataProfile, read: GameDataReader, options?: { hash?: string }): Promise<GameDataSource>;
  /**
   * Read the data set in use afresh: everything decoded from it (tables, tilesets, pictures,
   * names) is dropped and the map is drawn again — after the files behind `attach` changed.
   */
  reload(): void;
  /**
   * Give the set in memory in use (`attach`) a new hash, or none with null, without reading
   * anything again: for a hash worked out after the files were attached or redrawn. What a
   * map saved from then on records and what Test Map hands on change; nothing is decoded
   * afresh. The `"gameData"` event fires. Returns the source, or null (and nothing
   * changes) when no set in memory is in use.
   *
   * @example
   * // Draw from the edit at once, and name it when its digest is ready.
   * api.gameData.reload();
   * api.gameData.rehash(await modHashOfTheFiles());
   */
  rehash(hash: string | null): GameDataSource | null;
  /**
   * The races the data set in use adds; empty for the game's own or when none is declared.
   * Absent in an editor from before races a data set adds: call it as
   * `api.gameData.races?.() ?? []`.
   */
  races(): DataSetRace[];
  /**
   * Declare the races a data set adds, replacing its table: the data set in use by default,
   * or the profile `id`. Kept with the profile's id (it survives a new release of the mod and
   * a re-attach). Rows are normalized: sorted by id, a row with an id outside 8–255, an id an
   * earlier row has, or no name (or one over 40 characters) dropped; an empty list forgets
   * them. The game's own data set (and a Remastered installation's) takes none: returns null.
   * For the set in use, returns its source with the races, and fires what a change of the
   * data set fires (the `"gameData"` event), so open panels repaint; for another set, keeps
   * them for when it is used and returns null.
   *
   * @example
   * api.gameData.setRaces?.([{ id: 9, name: "Hivemind Remnant", letter: "h", like: 0, units: [228, 229, 230] }]);
   * api.names.race(9); // "Hivemind Remnant"; the Units palette lists 228–230 as Hivemind Remnant Units or Buildings
   */
  setRaces(races: readonly DataSetRace[], id?: string): GameDataSource | null;
  /**
   * What the data set in use suggests about races it adds, for a person naming them: `names`,
   * the strings its `rez\network.tbl` has past the game's own table, and `letters`, the
   * letters other than z, t, p and n with a `game\<letter>console.pcx` or
   * `rez\statbtn<letter>.bin` of its own. Names and letters already declared are left out;
   * empty for the game's own data set. These are hints a person confirms, never names to fill
   * in. A set in memory (`attach`) is asked through its function; a stored copy keeps none of
   * these files, so it gives none. Absent in an editor from before it
   * (`api.gameData.raceCandidates?.()`).
   */
  raceCandidates(): Promise<{ names: string[]; letters: string[] }>;
}

/* ── The numbers a record is written in ─────────────────── */

/**
 * The constants a plugin needs to *write* a record rather than read one: the bit masks in
 * a UNIT / THG2 / MRGN record, the condition, action and argument numbers of a TRIG /
 * MBRF one, the few unit ids the game itself treats specially, and the one conversion —
 * 32 pixels to a tile — every object position goes through.
 *
 * They are the editor's own (`sections/objects.ts`, `editor/units.ts`) and they arrive
 * here at run time rather than in the typings on purpose: `@scm-js/plugin-api` is erased
 * before the loader ever sees the specifier, so a *value* imported from that package
 * type-checks and is then undefined. Anything a plugin needs while it runs has to come
 * off `api`. Without this a plugin writes the hex itself, which is how a sprite's kind
 * came to be read as `flags & 0x1000` in three places.
 *
 * @example
 * // Make the selected units invincible: the state bit, and the two masks that say it is set.
 * const { state, valid, used } = api.consts.unit;
 * const selected = api.selection.units();
 * api.document.edit("Invincible", (tx) => tx.updateUnits(selected, (u) => ({
 *   stateFlags: u.stateFlags | state.Invincible,
 *   validProperties: u.validProperties | valid.Invincible,
 *   validStates: u.validStates | used.State,
 * })));
 */
export interface ConstsApi {
  /** Map pixels to a tile. UNIT and THG2 store pixels; MTXM, MRGN and the brushes count tiles. */
  readonly tile: 32;
  /** UNIT: the special unit ids, the default resource amounts, and the record's four bit masks. */
  readonly unit: UnitConsts;
  /** THG2: the sprite record's flag word. */
  readonly sprite: SpriteConsts;
  /** MRGN: the Anywhere slot, and the elevation bits. */
  readonly location: LocationConsts;
  /** TRIG / MBRF: the condition and action types, and the enumerated arguments. */
  readonly triggers: TriggerConsts;
  /** Whether a unit type is a mineral field or a vespene geyser. */
  isResource(unitId: number): boolean;
}

export interface UnitConsts {
  /** The units.dat id of the Start Location marker. */
  readonly startLocation: 214;
  /** The three mineral field types — a mineral line uses all three so it is not one sprite repeated. */
  readonly mineralFields: readonly [176, 177, 178];
  readonly vespeneGeyser: 188;
  /** What a fresh resource is worth, as StarEdit writes it. */
  readonly defaultMinerals: 1500;
  readonly defaultGas: 5000;
  /** `validProperties` (offset 0x0C): which special-property fields the game reads. */
  readonly valid: { readonly Cloak: 1; readonly Burrow: 2; readonly InTransit: 4; readonly Hallucinated: 8; readonly Invincible: 16 };
  /** `validStates` (offset 0x0E): which of the record's fields are set at all. */
  readonly used: { readonly Owner: 1; readonly HitPoints: 2; readonly Shields: 4; readonly Energy: 8; readonly Resources: 16; readonly Hangar: 32; readonly State: 64 };
  /** `stateFlags` (offset 0x18): the special properties themselves. */
  readonly state: { readonly Cloaked: 1; readonly Burrowed: 2; readonly InTransit: 4; readonly Hallucinated: 8; readonly Invincible: 16 };
  /** `relationType` (offset 0x0A): how `relatedSerial` is linked. */
  readonly relation: { readonly NydusLink: 0x200; readonly Addon: 0x400 };
}

export interface SpriteConsts {
  /**
   * THG2 `flags`. `PureSprite` is what `spriteKind` reads: with it the id is a sprites.dat
   * one and the game only draws it, without it the id is a units.dat one and the game
   * creates the unit (Installation doors and traps).
   */
  readonly flags: { readonly PureSprite: 0x1000; readonly Flipped: 0x4000; readonly Disabled: 0x8000 };
}

export interface LocationConsts {
  /** The MRGN slot that is Anywhere. The editor protects it; nothing else may write it. */
  readonly anywhere: 63;
  /**
   * `elevationFlags`. A *set* bit **excludes** that elevation — the game tests a unit
   * against the location only on the elevations whose bit is clear — so 0 means
   * everywhere, and StarEdit's ticked "Low ground" box is bit 0 clear.
   */
  readonly elevation: { readonly LowGround: 1; readonly MediumGround: 2; readonly HighGround: 4; readonly LowAir: 8; readonly MediumAir: 16; readonly HighAir: 32 };
}

/**
 * The numbers a TRIG / MBRF record is written in: the condition and action types, and the
 * enumerated arguments the game stores as bare bytes.
 *
 * A trigger record is sixteen conditions and sixty-four actions of plain numbers — the
 * codec knows no types — so writing one field by field means knowing that a Countdown
 * Timer condition is type 1 and `AtLeast` is 0. `triggers.defs` says which *field* an
 * argument lives in; this says what to put in it.
 *
 * The keys of the argument groups are `ArgDef.kind`, so a generic argument editor can
 * look one up by the kind the def gave it (`api.consts.triggers[arg.kind]`).
 *
 * Generating a whole run of triggers is usually better done through
 * `tx.triggers.fromText`, which resolves names against the open map; these are for
 * editing a field of an existing record, and for reading one back.
 *
 * @example
 * // "At most 30 seconds on the countdown timer", written field by field.
 * const { condition, comparison } = api.consts.triggers;
 * const timer = api.triggers.newCondition(condition.CountdownTimer);
 * timer.comparison = comparison.AtMost;
 * timer.amount = 30;
 */
export interface TriggerConsts {
  /** Condition `type`. */
  readonly condition: typeof ConditionType;
  /** Action `type` in TRIG. */
  readonly action: typeof ActionType;
  /** Action `type` in MBRF, where the same byte means something else. */
  readonly briefingAction: typeof BriefingActionType;
  /** The 27 player-group values, which are also the indices of a trigger's `players`. */
  readonly player: typeof PlayerGroup;
  readonly comparison: typeof Comparison;
  readonly switchState: typeof SwitchState;
  readonly switchAction: typeof SwitchAction;
  /** Set Resources / Set Score / Modify …: `SetTo`, `Add`, `Subtract`. */
  readonly modifier: typeof SetModifier;
  /** Set Doodad State / Set Invincibility: `Enable`, `Disable`, `Toggle`. */
  readonly unitState: typeof TriggerUnitState;
  readonly order: typeof Order;
  readonly alliance: typeof AllianceStatus;
  readonly resource: typeof ResourceType;
  readonly score: typeof ScoreType;
  /** The unit ids past units.dat that a condition or action accepts: *Any unit*, *Men*, *Buildings*, *Factories*. */
  readonly unitClass: typeof UnitClass;
  /** A condition's `flags`. `UnitTypeUsed` is the hint bit the text format cannot carry. */
  readonly conditionFlags: typeof ConditionFlag;
  /** An action's `flags`. */
  readonly actionFlags: typeof ActionFlag;
  /** A trigger's `flags`; `Preserve` is what `triggers.isPreserved` reads. */
  readonly triggerFlags: typeof TriggerFlag;
  /**
   * The address of the game's death table, which is the base an EUD player value is
   * counted from: `epd = (address - deathsTable) / 4` (`triggers.epd` does the sum).
   */
  readonly deathsTable: number;
  /**
   * The value of a condition's or action's trailing `mask` word that makes it a *masked*
   * record: the game then reads or writes only the bits set in the record's `location`
   * field, which is how one byte, one word or one bit of a dword is reached. StarCraft:
   * Remastered only; 1.16.1 ignores the word.
   */
  readonly maskedRecord: 0x4353;
}

/* ── Terrain and tileset ────────────────────────────────── */

export interface ActiveBrush {
  mode: TerrainMode;
  /** The Rect / isometric brush's terrain id. */
  terrain: number;
  /** The Tile brush's MTXM id. */
  tile: number;
  brushSize: number;
  /** The Rect brush's variation slot, or -1 for a random one per pair. */
  variation: number;
  /**
   * The block the Tile brush lays instead of one tile, or null. Setting one arms the brush
   * with it (its first tile becomes `tile`); setting `tile`, or null here, goes back to single
   * tiles. The editor drops a block when another map or tileset comes in front.
   */
  block: TileBlock | null;
}

/**
 * A rectangle of tiles laid as one: what the Tile palette's sheet picks with a drag, what a
 * piece is laid as, and what `tx.placeBlock` and `tx.fillPattern` take. `ids` are MTXM tile
 * ids row by row, `cols × rows` of them; -1 is a hole, a cell the block leaves as the map has
 * it. `origin` is where its top-left came from in the tileset's sheet, when it came from one
 * (the Sheet view outlines it there).
 *
 * @example
 * // A 2 × 2 block from the sheet's groups 2900–2901, slots 4–5, with its lower-right cell left out.
 * const block = { cols: 2, rows: 2, ids: [2900 * 16 + 4, 2900 * 16 + 5, 2901 * 16 + 4, -1] };
 */
export interface TileBlock {
  cols: number;
  rows: number;
  ids: number[];
  origin?: { group: number; slot: number };
}

/**
 * A piece of the tileset: a part of its sheet that maps lay whole (a wall, a ramp, a ruin),
 * or a named one a plugin provides. `tiles` are its tile ids, ascending; `group`, `slot`,
 * `cols` and `rows` its rectangle in the sheet. `laid` counts how often its tiles are laid in
 * the maps it was cut from (0 for a provided piece). `copies` is how many other pieces, the
 * same tiles elsewhere in the tileset, it stands for. `source` is `"maps"` for a piece cut
 * from maps, else the providing plugin's id.
 */
export interface TerrainPiece {
  tiles: number[];
  slot: number;
  group: number;
  cols: number;
  rows: number;
  laid: number;
  name?: string;
  category?: string;
  copies: number;
  source: string;
}

/** The tileset's sheet: 16 slots wide, a group a row. `addedFrom` is where the groups a data set adds begin, or null. */
export interface TileSheetInfo {
  columns: 16;
  groups: number;
  addedFrom: number | null;
}

/** A map's tiles for `terrain.cutPieces`: MTXM ids row by row, as `ReadonlyScenario.tiles` holds them. */
export interface PieceMap {
  tiles: ArrayLike<number>;
  width: number;
  height: number;
}

/** What `terrain.providePieces` takes. */
export interface PieceSetSpec {
  /** Names the set among the plugin's; the same id again replaces it. */
  id: string;
  /** The heading the Pieces view lists the set under. */
  label: string;
  /** The tileset the tiles are of: the set is listed while a map on it is in front. */
  tileset: TilesetId;
  pieces: { name?: string; category?: string; block: TileBlock }[];
}

/** A terrain of another tileset the open map's tileset can lay with that tileset's own isometric brush (`terrain.borrowed`). */
export interface BorrowedTerrainInfo {
  /** The id the palette selects (`setActive({ terrain })`) and `tx.paintBorrowed` takes. Never written to a map. */
  id: number;
  /** The tileset it is borrowed from. */
  source: TilesetId;
  /** Its terrain id in that tileset (what `isomTypes()` lists on a map of it). */
  terrain: number;
  /** That tileset's name for it. */
  name: string;
  /** Tiles laid with the nearest picture this tileset has, where it holds no copy. */
  standIns: number;
  /** `"scan"` when the editor matched the pictures, the id of the plugin whose table it is, or `@dataset:<id>` when the data set's terrain file gave it. */
  from: string;
  /**
   * The grounds of the open map's tileset (terrain ids, as `isomTypes()` lists them) this terrain has drawn borders
   * against, and where each table came from: `"maps"` (Learn from Maps…), a plugin's id, or `@dataset:<id>`. Where one
   * is known, `tx.paintBorrowed` and the brush lay the tileset's own border pieces there (unless the Drawn borders
   * switch is off). Absent in editors older than drawn borders.
   */
  borders?: { ground: number; from: string }[];
}

/**
 * A copied terrain the open map's tileset can lay with the isometric brush (`terrain.copies`): one of its own terrains
 * held again at another height (the Rect tab's "Mud (mid ground)") together with the edge pieces it holds for it there.
 */
export interface CopiedTerrainInfo {
  /** The id the palette selects (`setActive({ terrain })`) and `tx.paintCopy` takes. Never written to a map. */
  id: number;
  /** The terrain copied: its terrain id in the tileset (what `isomTypes()` lists). */
  terrain: number;
  /** The copy's height: 0 low, 1 mid, 2 high. */
  height: number;
  /** The copy's flat pair, as the Rect tab lists it (`types()` with the pair's id). */
  group: number;
  /** Whether the tileset has a tile for every edge shape the brush asks for; when not, how many it lacks. */
  complete: boolean;
  missing: number;
  /** The blocks of tiles it can be laid with (the brush picks the one that joins the ground under a stroke best). */
  blocks: { ground: { terrain: number } | { pair: number }; complete: boolean; from: string }[];
}

/** What `terrain.provideCopies` takes: one block of tiles standing for a terrain's edge set at a copy's height. */
export interface CopyBlockSpec {
  /** Names the block among the plugin's; the same id again replaces it. */
  id: string;
  tileset: TilesetId;
  /** The terrain copied (its terrain id) and the copy's height (0 low, 1 mid, 2 high): the tileset must hold such a copy. */
  terrain: number;
  height: number;
  /** The ground the pieces are drawn to meet: a terrain id of the tileset, or an untyped flat pair by its even group. */
  ground: { terrain: number } | { pair: number };
  /** A piece of the terrain's edge set (`group << 4 | slot`) → the tile standing for it. */
  pieces: readonly (readonly [piece: number, tile: number])[];
}

/** What `terrain.provideBorderTable` takes. */
export interface BorderTableSpec {
  /** Names the table among the plugin's; the same id again replaces it. */
  id: string;
  /** The tileset whose tiles are written (the map's). */
  tileset: TilesetId;
  /** The tileset the borrowed terrain comes from. */
  source: TilesetId;
  /** The borrowed terrain: its terrain id in `source`. */
  terrain: number;
  /** The ground it meets: its terrain id in `tileset`. */
  ground: number;
  /**
   * Border shape → the tiles of `tileset` to lay there, the likeliest first. Shapes are named as the editor reads them
   * (the border's four sides and the tile's side of its rect, e.g. `"A,B,B,h53|L"`); a terrain file saved from the
   * Pieces view after Learn from Maps… lists the ones maps use.
   */
  shapes: Readonly<Record<string, readonly number[]>>;
}

/** What `terrain.provideBorrowTable` takes. */
export interface BorrowTableSpec {
  /** Names the table among the plugin's; the same id again replaces it. */
  id: string;
  /** The tileset whose tiles are written (the map's). */
  tileset: TilesetId;
  /** The tileset whose isometric brush lays the terrain. */
  source: TilesetId;
  /** Source tile id → the tile of `tileset` to write for it. A source tile with no pair is not laid. */
  pairs: readonly (readonly [sourceTile: number, tile: number])[];
  /**
   * Source tiles whose tile here is only the nearest picture, not a copy (optional). A terrain is offered only where such
   * tiles are at most a tenth of its tiles, as the editor's own match decides.
   */
  standIns?: readonly number[];
}

/** What `terrain.provideTypes` takes. */
export interface TerrainTypeSpec {
  /** Names the declaration among the plugin's; the same id again replaces it. */
  id: string;
  tileset: TilesetId;
  /** Each a name and the even group of a left/right pair of flat ground. */
  types: { name: string; group: number }[];
}

export interface TerrainApi {
  /**
   * Paintable flat terrains of the open map's tileset (empty without the graphics).
   *
   * @example
   * await api.tileset.load();
   * for (const t of api.terrain.types()) api.log(t.id, t.name, `height ${t.height}`, t.buildable ? "buildable" : "");
   */
  types(): TerrainType[];
  /** Terrain ids the isometric brush can paint on this tileset. */
  isomTypes(): number[];
  /** Whether the open map carries an ISOM section the isometric brush can work on. */
  hasIsom(): boolean;
  /**
   * How well the ISOM describes the tiles, and what rebuilding it would do about that:
   * `rects` measured, `mismatched` among them, `inherent` of those a rebuild would leave
   * behind (terrain no lattice describes — hand-placed tiles, blends, another editor's
   * ground), and `stale` when a rebuild would bring more than the palette's threshold
   * back in step. Null when the map has no ISOM (`hasIsom`) or no map is open. Waits for
   * the tileset graphics to load and rejects when they are missing.
   *
   * Offer `tx.rebuildIsom` on `stale`, not on `mismatched`: the two measure opposite
   * directions, a rebuild converges in one pass, and `inherent` never goes away.
   *
   * @example
   * const r = await api.terrain.checkIsom();
   * if (r?.stale) api.document.edit("Rebuild ISOM", (tx) => { tx.rebuildIsom(); });
   */
  checkIsom(): Promise<IsomReport | null>;
  tileInfo(id: number): TileInfo | null;
  /**
   * The terrain a tile belongs to, as the id `types()` lists (a flat pair's CV5 index):
   * the tile's own group when it is flat ground, else — under a cliff, a shore or a
   * doodad — what the ISOM lattice says the diamond there is. Null off the map, without
   * the tileset graphics, or when neither tells.
   *
   * @example
   * // Name the terrain under the pointer.
   * const { x, y } = api.view.cursorTile();
   * const id = api.terrain.terrainAt(x, y);
   * api.ui.status(api.terrain.types().find((t) => t.id === id)?.name ?? "unknown terrain");
   */
  terrainAt(tx: number, ty: number): number | null;
  /** The atlas average of a tile, packed `0xRRGGBB`, or null without graphics. */
  color(tileId: number): number | null;
  /** The mean colour of a terrain's common flat variations, packed `0xRRGGBB`. */
  terrainColor(terrainId: number): number | null;
  /** A flat terrain's height level (0 low, 1 high, 2 higher), or null when it is not one. */
  heightOf(terrainId: number): 0 | 1 | 2 | null;
  /** The lattice diamond under a map pixel. */
  diamondAt(px: number, py: number): Diamond;
  isDiamond(d: Diamond): boolean;
  /** Every in-bounds diamond whose centre tile lies in `rect`, row by row. */
  diamondsIn(rect: Rect): Diamond[];
  /** The 4-connected area around a tile of the same terrain type (`"terrain"`, the Rect fill's reading) or the same exact tile (`"tile"`), as flat indices. */
  floodRegion(x: number, y: number, match?: "terrain" | "tile"): number[];
  /**
   * The Blend brush's list: drawable tiles whose opposite edge meets the anchor tile's
   * `side`, nearest first, with the pixel distance (`0..255`, designed pairs 0.2–8).
   * Empty without the graphics.
   */
  blendCandidates(anchorTileId: number, side: Side, options?: Partial<BlendOptions>): BlendCandidate[];
  /**
   * How much of a step the join is between a tile and the tile on its `side`: the
   * difference between the two rows of pixels that meet, less what each picture changes
   * by one pixel in from that edge. Around 0 for tiles drawn to meet; over 8, View ▸ Seam
   * Overlay draws the join. Null without the graphics or for a tile with no picture.
   */
  seamStep(tileId: number, side: Side, neighbourId: number): number | null;
  /** How many joins View ▸ Seam Overlay draws on `cells` (on the whole map when omitted); 0 without the graphics. */
  seams(cells?: Cells): number;
  /** The pinned tiles (`tx.pin`), as flat indices in ascending order. */
  pinned(): number[];
  /**
   * The tiles laid by hand, as far as the map can tell: those its isometric data does
   * not account for (a doodad placed as terrain, a blend, another editor's ground), in
   * `rect` or on the whole map. Empty without ISOM or the graphics.
   *
   * @example
   * // Keep everything hand-laid before repainting around it.
   * api.document.edit("Pin hand-laid ground", (tx) => { tx.pin(api.terrain.handLaid()); });
   */
  handLaid(rect?: Rect): number[];
  /**
   * How alike the map's ground plays to its own image under each symmetry mode that fits
   * its shape, 0..1: the share of small squares (minitiles) that walk, stand and build as
   * their images do. A mirrored map reads 0.98 and up under its own mode. Empty without
   * the graphics.
   */
  symmetryShares(): Partial<Record<SymmetryMode, number>>;
  /**
   * The map against its own image under `mode` (the symmetry tool's mode when omitted):
   * how many small squares differ in walking, height and building, the places they are
   * in, a mask for drawing them, and the mineral fields, geysers and start locations with
   * no equal counterpart. Null for `"none"`, for a mode the map's shape does not allow,
   * and without the graphics.
   *
   * @example
   * const report = api.terrain.fairness("h");
   * if (report) api.ui.status(`${report.unlike} small squares differ in ${report.places.length} places`);
   */
  fairness(mode?: SymmetryMode): FairnessReport | null;
  /** The Rect brush's terrain, in the tileset's own terms: the even CV5 group of a flat pair, or -1. */
  flatGroupOf(terrainId: number): number;
  /** Tools ▸ Symmetry…: the mode the brushes paint and the palettes place under. */
  symmetry(): SymmetryMode;
  /**
   * @example
   * if (api.terrain.symmetryAvailable("rot180")) api.terrain.setSymmetry("rot180");
   */
  setSymmetry(mode: SymmetryMode): void;
  /** Whether a mode can run on the open map (the rotations and diagonals need a square one). */
  symmetryAvailable(mode: SymmetryMode): boolean;
  /** Flat indices of `cells` and their images under the symmetry mode, each once. */
  mirror(cells: Rect | Iterable<number>): number[];
  /** A map pixel and its images under the symmetry mode, the original first. */
  mirrorPoint(px: number, py: number): { x: number; y: number }[];
  active(): ActiveBrush;
  /**
   * @example
   * // Arm the Tile brush with a piece the maps lay, as a click in the Pieces view does.
   * const [piece] = api.terrain.pieces();
   * if (piece) api.terrain.setActive({ mode: "tile", block: api.terrain.blockOf(piece) });
   */
  setActive(brush: Partial<ActiveBrush>): void;

  /**
   * The tileset's sheet as the Tile palette lays it out: 16 slots a row, a group a row, and
   * where the groups the data set in use adds to the game's begin (null when it adds none).
   * Null without the tileset graphics.
   */
  sheet(): TileSheetInfo | null;
  /**
   * A rectangle of the sheet as a block: `cols` slots from `slot` across `rows` groups from
   * `group`, a slot with no picture a hole. Null when the rectangle runs off the table, when
   * it holds no tile, or without the graphics.
   *
   * @example
   * const block = api.terrain.blockFrom({ group: 2900, slot: 0, cols: 4, rows: 3 });
   * if (block) api.document.edit("Lay it", (tx) => { tx.placeBlock(block, 10, 10); });
   */
  blockFrom(rect: { group: number; slot: number; cols: number; rows: number }): TileBlock | null;
  /**
   * The list the Tile palette's Pieces view shows for the map in front, unfiltered: the sets
   * plugins provide for its tileset first, then the pieces cut from the map and from what was
   * learned from folders of maps, the same tiles listed once. A cut piece with the same tiles as
   * a provided one is left out. The learned part is read the first time it is asked for, and the
   * `"pieces"` event fires when it arrives. Empty without a map or the graphics.
   *
   * @example
   * const walls = api.terrain.pieces().filter((p) => p.category === "Walls");
   * api.log(`${walls.length} walls, ${api.terrain.pieces().length} pieces in all`);
   */
  pieces(): TerrainPiece[];
  /**
   * The piece the map lays at a tile, by the Pieces view's Alt+click rule: the tile is one of a
   * cut piece's, and a neighbour from the same piece is laid beside it as in the sheet. Null
   * otherwise.
   */
  pieceAt(x: number, y: number): TerrainPiece | null;
  /** A piece as the block that lays it: its rectangle in the sheet, a hole where it has no tile. */
  blockOf(piece: TerrainPiece): TileBlock;
  /**
   * The pieces the rule cuts from maps of your own (each `{ tiles, width, height }`), read
   * against the tileset of the map in front — to mine a folder and keep the result where you
   * like. The same tiles are folded into one piece when the graphics are loaded. Nothing is
   * kept by the editor.
   *
   * @example
   * // Maps read with @scm-js/core's openMapBytes, bundled into the plugin.
   * import { openMapBytes } from "@scm-js/core";
   * const files = await api.ui.pickFiles({ directory: true });
   * const maps = [];
   * for (const f of files.filter((f) => /\.sc[mx]$/i.test(f.path))) {
   *   const opened = await openMapBytes(new Uint8Array(await f.file.arrayBuffer()), f.path).catch(() => null);
   *   if (opened) maps.push(opened.scenario);
   * }
   * api.log(api.terrain.cutPieces(maps).length, "pieces");
   */
  cutPieces(maps: readonly PieceMap[]): TerrainPiece[];
  /**
   * Named pieces for the Pieces view: listed under `label`, ahead of the pieces cut from maps,
   * while a map on `tileset` is in front. A piece with a tile the loaded table lacks is not
   * listed; a cut piece with the same tiles as one of yours is not listed again. The search box
   * finds yours by name and category. Taken back with the plugin, or by disposing.
   *
   * @example
   * api.terrain.providePieces({
   *   id: "walls", label: "Ruined walls", tileset: "badlands",
   *   pieces: [{ name: "Wall, long", category: "Walls", block: api.terrain.blockFrom({ group: 2900, slot: 0, cols: 6, rows: 3 })! }],
   * });
   */
  providePieces(spec: PieceSetSpec): Disposable;
  /**
   * Declare flat ground the tileset does not type, for the Rect brush: each `group` is the even
   * group of a left/right pair, listed under `name` in the Rect tab and Replace Terrain, laid,
   * filled and replaced as the Rect brush lays any pair. A group that is not such a pair in the
   * loaded table is skipped. `types()` still lists the game's types alone. Taken back with the
   * plugin, or by disposing.
   *
   * @example
   * api.terrain.provideTypes({ id: "ground", tileset: "jungle", types: [{ name: "Swamp", group: 2466 }] });
   */
  provideTypes(spec: TerrainTypeSpec): Disposable;
  /**
   * The terrains of other tilesets the open map's tileset can lay (its Isometric tab's "From other
   * tilesets"): those whose every tile, and every tile of the ground the brush lays them onto, has
   * a copy here. Found by matching pictures, once per pair of tilesets' files, or given by a
   * plugin (`provideBorrowTable`). Resolves after reading what was found before and the other
   * tilesets' files, so `tx.paintBorrowed` can run; with `scan: true`, works it out first where it
   * never was (seconds, once). Empty without the graphics, and when the editor draws from the
   * game's own data (nothing there is borrowed).
   *
   * @example
   * for (const b of await api.terrain.borrowed({ scan: true })) api.log(b.source, b.name, b.id);
   */
  borrowed(options?: { scan?: boolean }): Promise<BorrowedTerrainInfo[]>;
  /**
   * Hand the editor the table for a pair of tilesets: which tile of `tileset` to write for each
   * tile of `source`. The editor's own picture match is then not used for that pair: a mod's
   * author knows which copy is meant, under which flags. `borrowed()` lists what the table
   * makes paintable. Taken back with the plugin, or by disposing.
   *
   * @example
   * api.terrain.provideBorrowTable({ id: "install", tileset: "badlands", source: "install", pairs: [[0x30, 0x9a40], [0x31, 0x9a41]] });
   */
  provideBorrowTable(spec: BorrowTableSpec): Disposable;
  /**
   * Hand the editor the drawn border between a borrowed terrain and a ground of the map's tileset: which tile to lay for
   * each shape of the border. It stands ahead of a data set's terrain file and of what maps taught (Learn from Maps…)
   * for the same pair. `borrowed()` lists the pairs each terrain has. Taken back with the plugin, or by disposing.
   *
   * @example
   * api.terrain.provideBorderTable({ id: "floor-dirt", tileset: "badlands", source: "install", terrain: 3, ground: 2, shapes: { "A,A,B,h53|L": [0x9b20] } });
   */
  provideBorderTable(spec: BorderTableSpec): Disposable;
  /**
   * The open map's tileset's copied terrains (its Isometric tab's "Copied terrain"): a terrain held again at another
   * height whose edge pieces the tileset holds there too. Found by the editor from the tileset's files (once per files,
   * by itself when the tileset holds a copy), or given (`provideCopies`, a mod's terrain file). Resolves after what was
   * found is known, so `tx.paintCopy` can run; with `scan: true` works it out first where it never was. Lists only
   * terrains whose pieces walk and build as the terrain does at the copy's height.
   *
   * @example
   * for (const c of await api.terrain.copies({ scan: true })) api.log(c.terrain, c.height, c.complete ? "complete" : `${c.missing} shapes missing`);
   */
  copies(options?: { scan?: boolean }): Promise<CopiedTerrainInfo[]>;
  /**
   * Hand the editor a block of tiles for a copied terrain: which tile stands for each piece of the terrain's edge set at
   * the copy's height, and which ground the pieces are drawn to meet. It takes the place of what the editor found for
   * that terrain and height. Taken back with the plugin, or by disposing.
   *
   * @example
   * api.terrain.provideCopies({ id: "mud-mid", tileset: "jungle", terrain: 4, height: 1, ground: { terrain: 3 }, pieces: [[0x2400, 0x9950], [0x2410, 0x9951]] });
   */
  provideCopies(spec: CopyBlockSpec): Disposable;
}

export interface TilesetApi {
  id(): TilesetId | null;
  name(): string;
  isLoaded(): boolean;
  /**
   * Fetch and decode the graphics — the open map's tileset's, or `tileset`'s — and keep
   * them in memory; resolves false when they were never extracted. Loading another
   * tileset changes nothing about the map: it is for `graphics.renderClip` drawing a clip
   * that came from a map on that tileset (a stamp, a recording), which answers null until
   * its tileset's graphics are loaded.
   *
   * @example
   * if (!(await api.tileset.load())) {
   *   api.ui.toast({ kind: "warn", title: "No tileset graphics", detail: "Install them from Help ▸ Game Data…" });
   * }
   */
  load(tileset?: TilesetId): Promise<boolean>;
  raw(): LoadedTileset | null;
}

/* ── Selection ──────────────────────────────────────────── */

/**
 * What is selected on each object layer, by index into the scenario's lists, with a
 * setter for each; the Clipboard layer's marked area; the active layer; and the Layers
 * panel's locks.
 *
 * @example
 * // Select Player 1's units inside the marked area.
 * const area = api.selection.markedArea();
 * if (area) {
 *   const mine = new Set(api.query.unitsOf(0));
 *   api.selection.setLayer("units");
 *   api.selection.setUnits(api.query.unitsIn(area).filter((i) => mine.has(i)));
 * }
 */
export interface SelectionApi {
  /** The Cut / Copy / Paste layer's marked rectangle, in tiles. */
  markedArea(): Rect | null;
  markArea(rect: Rect | null): void;
  units(): number[];
  setUnits(indices: readonly number[]): void;
  sprites(): number[];
  setSprites(indices: readonly number[]): void;
  doodads(): number[];
  setDoodads(indices: readonly number[]): void;
  locations(): number[];
  setLocations(indices: readonly number[]): void;
  layer(): EditorLayer;
  setLayer(layer: EditorLayer): void;
  /** Layers the Layers panel has locked: their tools refuse to change the map. */
  lockedLayers(): EditorLayer[];
  setLayerLocked(layer: EditorLayer, locked: boolean): void;
}

/* ── Clipboard ──────────────────────────────────────────── */

/** What `clipboard.copy` / `cut` take: the marked area (or any tile rect), or objects by index. */
export type ClipSource =
  | { rect: Rect }
  | { units?: number[]; sprites?: number[]; doodads?: number[]; locations?: number[] };

export interface PasteOptionsSpec {
  /** Over what `clipboard.parts()` says. */
  parts?: Partial<ClipParts>;
  /** Over `clipboard.mode()`. */
  mode?: PasteMode;
}

/**
 * The Cut / Copy / Paste layer. The clip is self-contained (it outlives the map it came
 * from and pastes into another) and shared with the user's own clipboard, so a plugin
 * that copies here is copying for the user too.
 *
 * @example
 * // Copy the top-left 8 × 8 tiles and paste them 16 tiles to the right.
 * const clip = api.clipboard.copy({ rect: { x0: 0, y0: 0, x1: 8, y1: 8 } });
 * if (clip) {
 *   api.ui.status(api.clipboard.summary(clip));
 *   api.clipboard.paste(16, 0);
 * }
 */
export interface ClipboardApi {
  /** What is on the clipboard, or null. */
  clip(): Clip | null;
  /** Put a clip on the clipboard (one from `copy`, or built elsewhere); null clears it. */
  setClip(clip: Clip | null): void;
  /**
   * Copy a source — the marked area when omitted (or, on an object layer, that layer's
   * selection, as Ctrl+C does) — with the parts ticked in `parts()`. Null when there is
   * nothing to copy.
   */
  copy(source?: ClipSource): Clip | null;
  /**
   * The clip `copy` would take, handed back instead of put on the clipboard — for a
   * plugin keeping clips of its own without disturbing the user's. `parts` overrides
   * `parts()` for this one capture. Null when there is nothing to take.
   */
  capture(source?: ClipSource, options?: { parts?: Partial<ClipParts> }): Clip | null;
  /** Copy, then remove the source's objects as one undo step (terrain and fog stay). Null when there was nothing. */
  cut(source?: ClipSource): Clip | null;
  /**
   * Stamp the clip with its top-left tile at (tx, ty), one undo step; the pasted area
   * becomes the marked one. Null when there is no clip or no map.
   */
  paste(tx: number, ty: number, options?: PasteOptionsSpec): PasteResult | null;
  parts(): ClipParts;
  setParts(patch: Partial<ClipParts>): void;
  mode(): PasteMode;
  setMode(mode: PasteMode): void;
  /** Whether the clipboard layer is armed: the next click on the map pastes. */
  pasting(): boolean;
  /** Arm pasting (switches to the clipboard layer) or stop. */
  setPasting(on: boolean): void;
  /** One line for a clip: `12 × 8 tiles · 3 units · 2 doodads`. */
  summary(clip: Clip): string;
}

/* ── Import / export formats ────────────────────────────── */

/**
 * The file formats File ▸ Import / Export read and write, so a plugin can keep triggers
 * or strings outside the map in a form the editor (and SCMDraft) take back.
 *
 * @example
 * // The string table out to a text file, and back in after editing it elsewhere.
 * await api.ui.saveFile(new Blob([api.exchange.formatStrings()], { type: "text/plain" }), "strings.txt");
 * const [file] = await api.ui.pickFiles({ accept: ".txt" });
 * if (file) {
 *   const text = await file.text();
 *   const { errors } = api.exchange.parseStrings(text);
 *   if (errors.length === 0) api.document.update("Import strings", (tx) => { tx.strings.import(text); });
 * }
 */
export interface ExchangeApi {
  /** Raw 2400-byte TRIG records, SCMDraft's `.trg`; string indices are the map's own. */
  encodeTrg(triggers: readonly ReadonlyTrigger[]): Uint8Array;
  decodeTrg(bytes: Uint8Array): TriggerRecord[];
  /** The whole string table as `index<TAB>text` lines, control bytes as `<XX>`. */
  formatStrings(): string;
  /** Parse that form (`errors` names the lines that were not `N<TAB>text`); `tx.strings.import` applies it. */
  parseStrings(text: string): StringImport;
}

/* ── Palettes ───────────────────────────────────────────── */

/**
 * What the Units, Sprites, Doodads and Fog of War palettes have picked — the thing a
 * click on the map would place or paint. (The Terrain palette's pick is
 * `terrain.active()`.) Players are 0-based: `owner` 0 is Player 1.
 */
export interface PaletteChoice {
  /** The player whose fog the Fog of War layer draws, 0-based. */
  fogViewPlayer: number;
  /** units.dat id the Units palette places. */
  unit: number;
  /** The player it places for, 0–11. */
  owner: number;
  spriteKind: SpriteKind;
  /** sprites.dat id, placed when `spriteKind` is `"pure"`. */
  sprite: number;
  /** units.dat id, placed when `spriteKind` is `"unit"` (doors and traps). */
  unitSprite: number;
  spriteFlipped: boolean;
  spriteDisabled: boolean;
  /** The Doodads palette's doodad id, or -1 before one was picked. */
  doodad: number;
  /** Bit mask of the players the fog brush paints for (bit n = player n + 1). */
  fogPlayers: number;
  fogMode: FogMode;
}

/** A unit type's footprint, from units.dat; a one-tile box without the tables. */
export interface UnitSize {
  /** The placement box, in pixels. */
  width: number;
  height: number;
  building: boolean;
  flyer: boolean;
}

export interface DoodadInfo {
  id: number;
  /** "Trees #12" — the palette category and the id, which is the only name a doodad has. */
  name: string;
  category: string;
  /** Footprint in tiles. */
  width: number;
  height: number;
  /**
   * A ramp: a doodad with the VF4 ramp bit, filed under a cliff category with no name of
   * its own. Ramps fit only on the cliff shape they were drawn for (see `required`), and
   * a tileset has them for a few terrain pairs only.
   */
  ramp: boolean;
  /**
   * Per cell (row-major, `width` × `height`): the CV5 tile group that must already lie
   * under it for StarEdit to allow the placement, or 0 for "anything". A flat terrain's
   * pair is its `TerrainType.group` (even) and `group + 1`; the other numbers are cliff
   * and shore pieces. `query.doodadPlacement` applies the rule.
   */
  required: number[];
}

/**
 * @example
 * // Place whatever the Units palette has picked, for the player it has picked.
 * const { unit, owner } = api.palette.active();
 * const at = await api.ui.pickTile({ prompt: `Click where the ${api.palette.unitName(unit)} goes` });
 * if (at) {
 *   const t = api.consts.tile;
 *   api.document.edit("Place", (tx) => { tx.placeUnit(unit, owner, at.x * t + t / 2, at.y * t + t / 2); });
 * }
 */
export interface PaletteApi {
  active(): PaletteChoice;
  setActive(choice: Partial<PaletteChoice>): void;
  /** The colour a player's units are shown in, `#rrggbb` (the same as `graphics.playerColor`). */
  playerColor(owner: number): string;
  /** The Units palette's placement checks and snapping — what `placeUnit`, `canPlaceUnit` and `query.placement` apply, and whether an edit removes stranded units. */
  placementOptions(): PlacementOptions;
  setPlacementOptions(patch: Partial<PlacementOptions>): void;
  /**
   * Add a placement rule of the plugin's own, asked after the built-in checks wherever the editor checks a unit's
   * placement (the Units palette's ghost and its click, a move, Auto-place Start Locations, `canPlaceUnit`,
   * `query.placement`). A rule can only refuse: it is asked about a spot the built-in checks let through, and returns
   * null when it has no objection; one that throws counts as having none, and its first failure is logged under the
   * plugin's name (View ▸ Debug Console). It is asked whether Check terrain and Check
   * collision are on or not, and gets the placement options so that it can follow them. `placeUnit`, `addUnits` and
   * a paste make no checks, so no rule is asked there. Removed by the returned function or when the plugin is turned off.
   * Absent in an editor from before 0.21.0: call it as `api.palette.addPlacementRule?.(…)`.
   *
   * @example
   * // Wraiths (unit type 8) over water only: an air unit, which the built-in terrain check lets stand anywhere.
   * api.palette.addPlacementRule(({ unitId, x, y, options }) => {
   *   if (unitId !== 8 || !options.checkTerrain) return null;
   *   const water = api.terrain.types().find((type) => type.name === "Water");
   *   if (!water) return null;
   *   const t = api.consts.tile;
   *   const under = api.terrain.terrainAt(Math.floor(x / t), Math.floor(y / t));
   *   return under === water.id ? null : { problem: "terrain", reason: "it goes on water only" };
   * });
   */
  addPlacementRule(rule: PlacementRule): () => void;
  /** The Doodads palette's rules: place anywhere, snap to grid. */
  doodadPlacement(): DoodadPlacementOptions;
  setDoodadPlacement(patch: Partial<DoodadPlacementOptions>): void;
  /** The Locations layer's snap step in pixels, 0 for off. */
  locationSnap(): number;
  setLocationSnap(step: 0 | 8 | 16 | 32 | 64): void;

  /** Every unit type, grouped the way the Units palette lists them. */
  unitGroups(): UnitGroup[];
  unitName(unitId: number): string;
  unitSize(unitId: number): UnitSize;

  /** What the Sprites palette lists, by group; empty until the unit tables are loaded. */
  spriteGroups(): SpriteGroup[];
  /** "Terran Marine" for a unit sprite, the unit or GRP the pure sprite draws otherwise. */
  spriteName(kind: SpriteKind, id: number): string;

  /** The open map's doodads by palette category; empty without the tileset graphics. */
  doodadCategories(): { name: string; doodads: DoodadInfo[] }[];
  doodadInfo(doodadId: number): DoodadInfo | null;
  /**
   * The axes a doodad stretches along without making a mess (`tx.placeStretchedDoodad`):
   * a ramp along the cliff it cuts, a bridge along its deck and, for most, across it.
   * `"se"` and `"ne"` are the two diagonals, `"e"` straight across, `"s"` straight down.
   * Empty for a doodad with no middle to repeat, and without the graphics.
   */
  stretchAxes(doodadId: number): StretchAxis[];
  /**
   * The doodad that is this one seen in a mirror, left for right: the ramp for the cliff
   * running the other way. What the symmetry tool places across a left-right mirror. The
   * doodad itself when it is its own image; null when the tileset has none.
   */
  doodadTwin(doodadId: number): number | null;
}

/* ── Names ──────────────────────────────────────────────── */

export interface NamedValue {
  value: number;
  label: string;
}

/**
 * The names behind the numbers a map stores, so a plugin that shows raw values need not
 * carry the game's tables itself. The per-map ones (`string`, `location`, `switch`,
 * `player`) read the open scenario and answer a placeholder without one; the rest are
 * the editor's own tables — the same names StarEdit shows.
 *
 * @example
 * api.log(api.names.unit(0), api.names.playerGroup(api.consts.triggers.player.Player1), api.names.location(api.consts.location.anywhere));
 * // The list forms are ready for a drop-down.
 * const upgrade = api.ui.widgets.select(api.names.upgrades());
 */
export interface NamesApi {
  /** StarEdit's name for a units.dat id; `Any unit` / `Men` / `Buildings` / `Factories` for the trigger classes 229–232 (228 is the game's `None`). */
  unit(id: number): string;
  units(): NamedValue[];
  upgrade(id: number): string;
  upgrades(): NamedValue[];
  tech(id: number): string;
  techs(): NamedValue[];
  weapon(id: number): string;
  weapons(): NamedValue[];
  /** An OWNR / IOWN controller byte: `Human`, `Computer`, `Neutral`, … */
  playerType(value: number): string;
  playerTypes(): NamedValue[];
  /**
   * A SIDE race byte: the game's eight by name, a race the data set in use declares
   * (`gameData.races()`) by its name, any other `Race {n}`.
   */
  race(value: number): string;
  /** The game's eight races in StarEdit's order, then the races the data set in use declares, by id. */
  races(): NamedValue[];
  /** One of the 27 trigger player groups (`Player 1` … `Non Allied Victory Players`). */
  playerGroup(value: number): string;
  playerGroups(): NamedValue[];
  /** A TRIG condition type. */
  condition(type: number): string;
  conditions(): NamedValue[];
  /** A TRIG action type, or an MBRF one with `briefing`. */
  action(type: number, briefing?: boolean): string;
  actions(briefing?: boolean): NamedValue[];
  /** The script behind a Run AI Script code (the four characters as a little-endian u32); the code itself when unknown. */
  aiScript(code: number): string;
  /** The open map's string at an index; null for 0, out of range, or no map. */
  string(index: number): string | null;
  /** A location slot's name (0-based; 63 is Anywhere), or StarEdit's default for it. */
  location(index: number): string;
  /** A switch's name (0-based), or `Switch N`. */
  switch(index: number): string;
  /** `Player N` for a slot (0-based). */
  player(slot: number): string;
  /** The terrain a MTXM / TILE id belongs to (`Dirt`, `High Dirt`, a cliff, …), or null without the tileset graphics. */
  tile(id: number): string | null;
}

export type { Align, BleedingLine, CodeEffect, RunOptions, StackedLine, TextCode, TextLine, TextRun };

/**
 * Bytes 0x01–0x1F in a string are colour and layout codes. This is the editor's own table
 * of what each one does — the same one the String Editor's buttons and preview are drawn
 * from — plus the reading of a string that turns those bytes into what the game shows.
 *
 * A plugin that displays or rewrites map text should use this rather than carrying a copy:
 * the numbering is easy to get wrong (the editor's own table was, from 0x12 up, until it
 * was checked against the classic player palette).
 *
 * ## Remastered
 *
 * `runs` models Remastered's rule, where a colour set on one line carries onto the next.
 * StarCraft 1.16.1 reset the colour at every line break, so a string written before the
 * remaster can draw in colours its author never chose — `bleedingLines` finds exactly
 * those lines and `fixBleeding` writes the reset the old game supplied. Pass
 * `resetPerLine` to `runs` to see the old rendering.
 *
 * The other thing the old game did and a modern renderer does not is honour every
 * alignment code on a line, stacking the pieces between them in one place: `stackedLines`
 * finds those lines and `flattenStacks` lays them out left to right. `runs` is one of the
 * renderers that cannot show them — `TextLine.align` is one alignment for the whole line.
 *
 * @example
 * const text = "\x07Mission\nKill them all";    // byte 0x07 colours the first line
 * api.log(api.text.plain(text));                          // "Mission\nKill them all"
 * api.log(api.text.bleedingLines(text).map((l) => l.line));  // the second line inherits the colour
 * api.log(api.text.fixBleeding(text) === text);           // false: a reset was written
 *
 * @example
 * // Repair every string in the map that has the problem.
 * const strings = api.query.strings();
 * api.document.update("Fix carried colours", (tx) => {
 *   strings.forEach((s, i) => {
 *     if (s && api.text.bleedingLines(s).length > 0) tx.strings.set(i, api.text.fixBleeding(s));
 *   });
 * });
 */
export interface TextApi {
  /** Every byte the game gives a meaning, in order; `rgb` is set for the colours only. */
  codes(): TextCode[];
  /** One byte's meaning, or null for a byte the game ignores. */
  code(byte: number): TextCode | null;
  /** The codes worth offering as buttons: no tab, newlines or the do-nothing byte. */
  insertable(): TextCode[];
  /** `#rrggbb` — what the game starts a string in, and what 1.16.1 reset to at a line break. */
  defaultColor(): string;
  /** The string split into lines of coloured runs, the way the game draws it. */
  runs(text: string, options?: RunOptions): TextLine[];
  /** The text with every control byte removed — what the string actually says. */
  plain(text: string): string;
  /** `<0E>`, the way every StarCraft editor writes a control byte. */
  escape(byte: number): string;
  /**
   * The lines of `text` that Remastered draws in a colour 1.16.1 did not: a line that sets
   * no colour of its own, after one that left a colour set. Empty for a single-line string.
   */
  bleedingLines(text: string): BleedingLine[];
  /**
   * `text` with the default colour written at the head of every bleeding line, so both
   * games draw it alike. Idempotent, and never changes what the string says.
   */
  fixBleeding(text: string): string;
  /**
   * The lines of `text` that 1.16.1 drew at more than one alignment at once — the
   * "stacked" lobby and unit names a classic map is built with. A line whose only
   * alignment code sits at its head is not one: that code places the line.
   */
  stackedLines(text: string): StackedLine[];
  /**
   * `text` with every stacked line laid out left to right: the alignment codes that split
   * it dropped and its pieces joined in writing order, a space between two that would
   * otherwise run together. Colours and every other byte survive, so nothing the string
   * says is lost — only where each piece sat. Idempotent.
   */
  flattenStacks(text: string): string;
}

/* ── UI ─────────────────────────────────────────────────── */

export type DialogSize = "sm" | "md" | "lg" | "xl" | "full";

export interface DialogButton {
  label: string;
  primary?: boolean;
  /** Return `false` (or a promise of it) to keep the dialog open. */
  run?: (dialog: DialogHandle) => void | boolean | Promise<void | boolean>;
  /** Close after `run`; default true. */
  closes?: boolean;
}

/** What a paste or a drop brought into a dialog. */
export interface DialogTransfer {
  files: File[];
  text: string;
}

/**
 * @example
 * const name = api.ui.widgets.text({ value: api.document.info()?.name ?? "" });
 * api.ui.dialog({
 *   title: "Rename the map",
 *   size: "sm",
 *   mount: (body) => body.append(api.ui.widgets.form([{ label: "Name", field: name }])),
 *   buttons: [
 *     { label: "Cancel" },
 *     { label: "Rename", primary: true, run: () => { api.document.update("Rename", (tx) => tx.properties({ name: name.value })); } },
 *   ],
 * });
 */
export interface DialogSpec {
  title: string;
  size?: DialogSize;
  /** A fixed height (720 CSS pixels, less on a small screen) instead of the content's own, for a body that scrolls or fills. */
  tall?: boolean;
  /** Fill `body` (an empty `<div>` inside the dialog); return a cleanup if you need one. */
  mount(body: HTMLElement, dialog: DialogHandle): void | (() => void);
  /**
   * Footer buttons, left to right; a single Close when omitted. An empty list leaves the
   * dialog without a footer — for a dialog that is a workspace of its own, with its own
   * controls, closed by the title strip's × (`setBusy` and a `slot` then have nowhere to show).
   */
  buttons?: DialogButton[];
  /** The body runs edge to edge, without the dialog's padding: for content that draws its own frame (an editor with its own bars). */
  flush?: boolean;
  /**
   * Ctrl+V anywhere in the dialog (while it is the topmost one). Files come from the
   * clipboard's items — a screenshot pastes as one `image/png` file — and `text` is the
   * plain-text part, so a copied image URL arrives here too.
   */
  onPaste?: (transfer: DialogTransfer, dialog: DialogHandle) => void;
  /** Something dropped onto the dialog body. */
  onDrop?: (transfer: DialogTransfer, dialog: DialogHandle) => void;
  /**
   * Escape normally closes the dialog. Answer true to keep it open for this press —
   * when the key was meant for something inside the dialog that handles Escape itself
   * (a code editor dismissing its own popups), judged by the element it landed on.
   */
  keepOpenOnEscape?: (target: EventTarget | null) => boolean;
  /**
   * Offer a slot of this dialog's own, so other plugins can add to it with `ui.dialogSlot`
   * the way they add to a built-in dialog: `id` is what they name (`"<plugin>.<name>"`),
   * `fields` the working copy lent to them, read live, and `payload` what the dialog was
   * opened with. The Text Trigger Editor plugin offers `"trigedit.text"` with a `text` field.
   */
  slot?: DialogSlotOffer;
}

/** A slot a plugin dialog offers to other plugins; see `DialogSpec.slot`. */
export interface DialogSlotOffer {
  id: string;
  payload?: Record<string, unknown>;
  fields?: Record<string, DialogField>;
}

export interface DialogHandle {
  close(): void;
  /** Whether the dialog is still on screen. */
  isOpen(): boolean;
  /** Change the title strip's text. */
  setTitle(title: string): void;
  /**
   * Say the dialog is working: a ring and `label` at the left of the footer, and every
   * footer button disabled until `setBusy(false)`. A button's own `run` already does this
   * for as long as its promise is pending — this is for work the buttons did not start,
   * such as the first load, or a search that runs as the user types.
   */
  setBusy(label: string | false): void;
}

/**
 * A panel floats over the map and does not block it: the user keeps drawing, scrolling
 * and using hotkeys while it is open (except while typing in one of its fields). It
 * is dragged by its title bar and closed with the × or `close()`.
 *
 * @example
 * // A unit count that follows the map, docked under the built-in panels.
 * api.ui.panel({
 *   title: "Unit count",
 *   dock: "right",
 *   mount(body) {
 *     const show = () => { body.textContent = `${api.document.scenario()?.units.length ?? 0} units`; };
 *     show();
 *     const sub = api.events.on("units", show);
 *     return () => sub.dispose();
 *   },
 * });
 */
export interface PanelSpec {
  title: string;
  /** In CSS pixels; 260 by default. The panel is as tall as its content, up to the map's height. Ignored when docked. */
  width?: number;
  /**
   * Floating: a height in CSS pixels instead of the content's own; the body then scrolls, or
   * fills, as its content asks. Bottom dock: the strip's starting height (160 by default),
   * which the user can then drag.
   */
  height?: number;
  /**
   * Floating only: a grip at the bottom-right corner lets the user resize the panel, and
   * the size is remembered with the position for the session. The body is a column flex
   * box, so a root element with `flex: 1; min-height: 0` fills whatever size it has —
   * what a code editor or a long list beside the map wants.
   */
  resizable?: boolean;
  /**
   * Where the panel lives. `"float"` (the default) is a frame over the map the user drags
   * about. `"right"` puts it in the right dock as a panel of its own, under Minimap, Layers
   * and Properties, with the same head and hide button the built-in panels have — the
   * choice for anything the user keeps open while working, such as an assistant or a
   * readout. A docked panel shows the dock even when the user has hidden every built-in
   * panel in it. `"bottom"` puts it in a strip under the map, as wide as the map, which
   * the user makes taller or shorter by dragging its top edge — the place for a timeline,
   * a console or anything read along the width of the map. Several bottom panels stack.
   */
  dock?: "float" | "right" | "bottom";
  /** A docked panel that takes the dock's spare height (a transcript, a long list); off by default. */
  grow?: boolean;
  /** Floating only: the body runs edge to edge, without the panel's padding — for content that draws its own frame. */
  flush?: boolean;
  /**
   * Floating only: a button in the title strip (and a double-click on it) makes the panel
   * fill the map's area, and puts it back. For a window of charts or tables read at length
   * beside a map that is still there underneath. `PanelHandle.maximize` does the same.
   */
  maximizable?: boolean;
  /** Fill `body` (an empty `<div>` inside the panel); return a cleanup if you need one. */
  mount(body: HTMLElement, panel: PanelHandle): void | (() => void);
  /** The panel closed, whichever way. */
  onClose?: () => void;
}

/**
 * A kind of file a plugin opens (`ui.fileType`): replays, a mod's own data. A file whose
 * name ends in one of `extensions`, dropped on the editor or picked in File ▸ Open, goes
 * to `open` instead of being read as a map. Several dropped at once arrive together.
 */
export interface FileTypeSpec {
  /** What the files are, for File ▸ Open's list of types ("StarCraft replay"). */
  name: string;
  /** With the dot, any case: `[".rep"]`. May be empty for a type that only opens folders (`openFolder`). */
  extensions: string[];
  open(files: File[]): void | Promise<void>;
  /**
   * A folder dropped on the editor, as its files with their paths. Each folder of a drop is
   * offered on its own to the plugins that have `openFolder`, in the order they registered;
   * the first whose `acceptsFolder` passes (or that has none) takes it. A folder none
   * takes is left alone. Without `openFolder` a plugin is never offered a folder.
   *
   * @example
   * api.ui.fileType({
   *   name: "StarCraft mod", extensions: [".mpq"], open: openArchives,
   *   acceptsFolder: (paths) => paths.some((p) => /(^|\/)arr\/units\.dat(ex)?$/i.test(p)),
   *   openFolder: (files) => openLooseFiles(files),
   * });
   */
  openFolder?(files: FolderFile[]): void | Promise<void>;
  /** Whether a dropped folder is one `openFolder` opens, by its files' paths (`FolderFile.path`). */
  acceptsFolder?(paths: readonly string[]): boolean;
}

/**
 * One file of a folder the user picked or dropped, with where it is in the folder:
 * `path` runs from the folder's parent with forward slashes, the folder's own name first
 * (`My Mod/arr/units.dat`), as the browser's `webkitRelativePath` has it.
 */
export interface FolderFile {
  path: string;
  file: File;
}

/**
 * Another way to look at a map, shown where the map is drawn (`ui.mapView`): a replay's
 * game played out, a 3D view, a picture of something else entirely. The editor gives the
 * view one element for its whole life and never moves it — an iframe in it is not loaded
 * again when the view is hidden and shown — and lays it over the map, rulers and all.
 */
export interface MapViewSpec {
  /** What the switch over the map calls it ("Game"). The map itself is "Map". */
  title: string;
  /**
   * Called once, with the element the view lives in. Fill it as you like; it is as large as
   * the map's area and in the page from the first time the view is shown. Return a function
   * to be called when the view goes (the plugin stops, or `dispose`).
   */
  mount(element: HTMLElement): void | (() => void);
  /**
   * The view is shown in the map's place, where the map was looking: `look` is the map's view
   * at that moment, or the other view's (`setCamera`) when the switch came from one. Turn to
   * look at the same place, as near the same scale as you can, so the switch keeps the person
   * where they were. Not called when another map, already showing the view, comes to the front.
   */
  onShow?(look: MapViewCamera): void;
  /**
   * The person zoomed while the view is shown — View ▸ Zoom In, Zoom Out, one of the levels or
   * Zoom to Fit, the toolbar's buttons, their keys, or a wheel you passed on (`MapViewHandle.wheel`):
   * look at `look`, at that scale or as near to it as the view goes. The editor works the view's
   * zoom out from where it last said it looks (`setCamera`) and the view's size on the screen, and
   * shows it in the toolbar and the status bar: say where you look after each change, or the next
   * step starts from the old scale. Without `onZoom` the editor's zoom is the map's, hidden behind.
   */
  onZoom?(look: MapViewCamera): void;
  /**
   * What the minimap shows while the view is shown. Without it the minimap shows the map, and
   * its box and presses are the map's own view's (hidden behind this one).
   */
  minimap?: MapViewMinimapSpec;
  /**
   * View ▸ Fog of War, the toolbar's button and its key, while the view is shown: turn the view's
   * own fog on or off. The toggle then shows the view's fog, as you last said it
   * (`MapViewHandle.setFog`), not the map's. Without `onFog` the toggle is off while the view is shown.
   */
  onFog?(on: boolean): void;
  /**
   * What `MapViewHandle.paintOver` draws changed — View ▸ Grid or Locations turned on or off, the
   * grid's settings, the map's locations, another plugin's overlay: draw over the view again. With
   * it the editor's Grid, Locations and Location Names toggles, and the other plugins' overlays,
   * stay on offer while the view is shown; without it they are off, as the view cannot show them.
   */
  onRepaint?(): void;
}

/** Where the pointer is over a map view (`MapViewHandle.setPointer`), in map pixels. */
export interface MapViewPointer {
  x: number;
  y: number;
}

/**
 * Where a view looks, in map pixels (32 to a tile): the point in the middle of what it shows,
 * and how much of the map that is.
 */
export interface MapViewCamera {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A map view's own minimap (`MapViewSpec.minimap`): the minimap draws the map's ground, then
 * `draw` over it in place of the map's units, start locations and fog, and its box where the
 * view looks (`MapViewHandle.setCamera`).
 *
 * @example
 * // A replay's units as dots, and the minimap moving the game's camera.
 * const view = api.ui.mapView({
 *   title: "Replay",
 *   mount: (el) => el.append(frame),
 *   minimap: {
 *     draw(ctx, m) {
 *       for (const u of units) {
 *         ctx.fillStyle = u.colour;
 *         ctx.fillRect(m.x(u.x) - 1, m.y(u.y) - 1, Math.max(2, u.width * m.scale), Math.max(2, u.height * m.scale));
 *       }
 *     },
 *     press: (x, y) => game.lookAt(x, y),
 *   },
 * });
 * game.onUnits(() => view.redrawMinimap());
 * game.onCamera((c) => view.setCamera(c));
 */
export interface MapViewMinimapSpec {
  /** Draw over the map's ground, each time the minimap's picture is made while the view is shown. */
  draw?(ctx: CanvasRenderingContext2D, minimap: MinimapView): void;
  /**
   * A press on the minimap, and each move of a drag from it, at a map pixel: look there. Without
   * it the minimap does not move anything while the view is shown.
   */
  press?(x: number, y: number): void;
}

/**
 * A wheel turned over a map view (`MapViewHandle.wheel`): as the browser's `WheelEvent` has it,
 * and the map pixel under the pointer.
 */
export interface MapViewWheel {
  deltaY: number;
  /** `WheelEvent.deltaMode`: 0 pixels (as when left out), 1 lines, 2 pages. */
  deltaMode?: number;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  x: number;
  y: number;
}

/** Map pixels to minimap canvas pixels, for `MapViewMinimapSpec.draw`. */
export interface MinimapView {
  /** Minimap canvas pixels per map pixel. */
  scale: number;
  /** A map pixel's x on the minimap's canvas. */
  x(px: number): number;
  y(py: number): number;
  /** The canvas's size in pixels, each side (the map is centred in it, letterboxed). */
  size: number;
}

export interface MapViewHandle extends Disposable {
  /**
   * Offer the view on a map (by `OpenDocumentInfo.id`; the one in front when left out), or
   * stop offering it there. A map that offers views has a switch over it, the map's own
   * view first. Nothing is offered until you say so.
   */
  offer(on: boolean, documentId?: number): void;
  /** Show the view in that map's place (offering it there if it was not), or the map again. */
  show(on: boolean, documentId?: number): void;
  /** Whether the view is what the map in front shows now. */
  isShown(): boolean;
  /**
   * Whether the view is shown changed for the map in front: the person used the switch,
   * `show` was called, or another map came to the front.
   */
  onChange(listener: (shown: boolean) => void): Disposable;
  /**
   * Where the view looks now, in map pixels; call it whenever that changes. The minimap draws
   * its box there while the view is shown, and the map, shown again, opens on the same place at
   * the same scale.
   */
  setCamera(camera: MapViewCamera): void;
  /**
   * A wheel turned over the view, for the editor to zoom by the same rule as over the map: with
   * Ctrl, or alone where the person's preferences say the wheel zooms, toward the pointer where
   * they say that. A step calls `onZoom`. Whether the editor took the wheel for zooming — false
   * too while the view is not shown or has no `onZoom`, and the wheel is yours to use.
   *
   * @example
   * // The play page in an iframe hands its wheel back; zoom the game by the editor's rule.
   * game.onWheel((w) => view.wheel(w));
   */
  wheel(wheel: MapViewWheel): boolean;
  /** Make the minimap's picture again (`minimap.draw`), at most once a frame. Cheap: call it as the view's contents move. */
  redrawMinimap(): void;
  /**
   * Whether the view shows its fog now, for View ▸ Fog of War and the toolbar's button while it
   * is shown (`onFog`); null when it has none to show at the moment, which greys the toggle. Say
   * it whenever it changes, by the person's hand or yours.
   */
  setFog(on: boolean | null): void;
  /**
   * Where the pointer is over the view, in map pixels, for the status bar's tile and position;
   * null once it leaves. A view in an iframe hears the pointer and the editor does not.
   */
  setPointer(at: MapViewPointer | null): void;
  /**
   * Draw what the editor draws over a map onto your canvas over the view, mapped by `view` as a
   * map tool's or an overlay's `draw` is: the grid and the locations as View ▸ Grid, Locations and
   * Location Names have them, then the other plugins' visible overlays (yours are your own to draw).
   * Call it from your own drawing, above the view's picture and below your marks, each time you
   * draw; `onRepaint` says when it would draw something else. Nothing while the view is not shown.
   *
   * @example
   * function drawOver(ctx: CanvasRenderingContext2D, v: MapView) {
   *   handle.paintOver(ctx, v);
   *   drawMyMarks(ctx, v);
   * }
   */
  paintOver(ctx: CanvasRenderingContext2D, view: MapView): void;
}

export interface PanelHandle {
  close(): void;
  isOpen(): boolean;
  setTitle(title: string): void;
  /** A `maximizable` panel: fill the map's area (`true`), go back (`false`), or toggle. Nothing for another panel. */
  maximize(on?: boolean): void;
  /** Whether it fills the map's area now. */
  isMaximized(): boolean;
}

/**
 * One cell in the status bar (`ui.statusItem`): a line of text with the plugin's icon,
 * a spinner while `busy`, and a click. It is how a plugin that works in the background
 * stays visible without a panel — "AI · working 12 s", "3 problems", "Synced".
 *
 * @example
 * const count = () => api.query.validate().filter((i) => i.level !== "info").length;
 * const cell = api.ui.statusItem({ text: `${count()} problems`, onClick: () => api.ui.open("validateMap") });
 * api.events.on("commit", () => {
 *   const n = count();
 *   cell.set({ text: `${n} problems`, warn: n > 0 });
 * });
 */
export interface StatusItemSpec {
  text: string;
  /** The tooltip. */
  title?: string;
  /** Show a spinner in the cell. */
  busy?: boolean;
  /** Paint the cell as a warning. */
  warn?: boolean;
  onClick?: () => void;
}

export interface StatusItemHandle {
  /** Change any of the fields; the cell redraws. */
  set(patch: Partial<StatusItemSpec>): void;
  remove(): void;
  isShown(): boolean;
}

/**
 * A button on the map itself (`ui.mapButton`), in the row at its bottom-right corner.
 *
 * @example
 * let notes = 3;
 * const button = api.ui.mapButton({
 *   label: "Notes",
 *   badge: notes,
 *   onClick: () => { notes = 0; button.set({ badge: null }); },
 * });
 */
export interface MapButtonSpec {
  /** A word or two; the button is as wide as it. */
  label: string;
  /** The tooltip. */
  title?: string;
  /** A count or a short mark beside the label (unread messages); nothing when absent, null, 0 or "". */
  badge?: number | string | null;
  /** Drawn pressed: what the button opens is open. */
  active?: boolean;
  onClick: () => void;
}

export interface MapButtonHandle {
  /** Change any of the fields; the button redraws. */
  set(patch: Partial<MapButtonSpec>): void;
  remove(): void;
  isShown(): boolean;
}

/**
 * The dialogs a plugin may add to (`ui.dialogSlot`), and the fields each one exposes to
 * the slot. A field is the dialog's *working copy* — what the person sees in the form,
 * not yet applied to the map — so a slot's button can fill it in and leave OK to them.
 *
 * - `mapProperties`: `name`, `description`.
 * - `triggerEditor`, `missionBriefing`: `selected`, the selected row's index in the list
 *   as text (`""` for none). Setting it selects that row. The index is into the dialog's
 *   working copy, which matches `triggers.list()` until the person inserts or removes rows.
 *   And `modified`, `"1"` while that working copy has changes not yet applied (read only):
 *   `close()` discards them, so ask before closing when it is set.
 * - `stringEditor`, `playerSettings`: no fields, a slot only.
 *
 * A plugin's own dialog can offer a slot too (`DialogSpec.slot`), under an id of its
 * choosing — `"trigedit.text"` is the Text Trigger Editor's, lending `text` with
 * `payload.briefing` — and another plugin adds to it with the same `dialogSlot` call.
 */
export type SlottedDialogId = "mapProperties" | "triggerEditor" | "stringEditor" | "playerSettings" | "missionBriefing";

/** A slot id: one of the editor's dialogs, or the id a plugin dialog offers (`"<plugin>.<name>"` by convention). */
export type DialogSlotId = SlottedDialogId | (string & {});

/** A form field a dialog lends to a slot: read it, set it, hear it change. */
export interface DialogField {
  get(): string;
  set(value: string): void;
}

/** What a slot's `mount` is handed: which dialog, its payload, its fields, and a way to close it. */
export interface DialogSlotHost {
  readonly dialog: DialogSlotId;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly fields: Readonly<Record<string, DialogField>>;
  close(): void;
}

/**
 * Something a plugin mounts *inside* a built-in dialog — a button in Map Properties
 * that suggests a name, one in the Text Trigger Editor that explains the text. The slot
 * is a row at the left of the dialog's footer; fill it with the widgets, and it looks like
 * part of the dialog. `mount` runs every time the dialog opens, with a cleanup on close.
 */
export interface DialogSlotSpec {
  mount(body: HTMLElement, host: DialogSlotHost): void | (() => void);
}

/**
 * A page of the plugin's own in Edit ▸ Preferences, listed under Plugins by the plugin's
 * name — where a user looks for a setting, instead of a menu item per plugin. One page per
 * plugin; registering again replaces it. `mount` runs the first time the page is shown
 * while the dialog is open and the page then stays mounted until the dialog closes, so
 * what the user changed is still there when OK or Apply calls `apply`; the cleanup runs
 * on close. A page with no `apply` writes its settings as they change (`api.storage`),
 * which is the simpler shape when nothing needs undoing on Cancel.
 *
 * @example
 * const settings = api.storage.get("settings", { dock: "float" });
 * let pending: (() => void) | null = null;
 * api.ui.preferencesPage({
 *   mount(body) {
 *     const w = api.ui.widgets;
 *     const dock = w.select([{ value: "float", label: "Floating" }, { value: "right", label: "Docked" }], { value: settings.dock });
 *     body.append(w.form([{ label: "Panel", field: dock }]), w.hint("Where the panel opens."));
 *     pending = () => api.storage.set("settings", { dock: dock.value });
 *   },
 *   // OK and Apply write it; Cancel leaves the stored value alone.
 *   apply: () => pending?.(),
 * });
 */
export interface PreferencesPageSpec {
  /** Fill `body` with the page's controls; return a cleanup if you need one. */
  mount(body: HTMLElement, page: PreferencesPageHost): void | (() => void);
  /** Called on OK and Apply while the dialog is open and the page has been shown. */
  apply?(): void;
  /**
   * Put the page's controls back on their defaults. Called by Reset this page while the
   * page is the one showing, and by Reset everything when the page has been shown since
   * the dialog opened (it may be hidden then). A page never shown is not reset.
   */
  reset?(): void;
}

/**
 * Another place Tools ▸ Test Map can send the map — `ui.testTarget`. The editor's own
 * target is StarCraft (the file written where the game lists it); a target of a plugin's
 * is a choice beside it on Edit ▸ Preferences ▸ Testing, a Tools menu item of its own
 * ("Test in …"), and, when the user picks it there, what Test Map, Ctrl+F5 and the
 * toolbar's Test button do.
 *
 * @example
 * api.ui.testTarget({
 *   label: "This browser",
 *   menuLabel: "Test in Browser",
 *   description: "Plays the map in a tab of its own.",
 *   run: (map) => { const tab = window.open("/play/"); void map.then((m) => m && send(tab, m)); },
 * });
 */
export interface TestTargetSpec {
  /** What the choice is called on Preferences ▸ Testing: "This browser". Translated through the plugin's catalogue. */
  label: string;
  /** The Tools menu item that tests here whatever the choice is: "Test in Browser". */
  menuLabel: string;
  /** A line under the choice saying what happens. */
  description?: string;
  /**
   * Test the map. It is called inside the click or key press itself, before the map is
   * built, so a target that opens a window can open it at once — a browser lets a click
   * open a tab, not what follows it later. `map` resolves with the file as Save would
   * write it (build steps run, always an archive), or null when there is none; it
   * rejects when the build fails. A promise this returns that rejects is shown to the
   * user as the reason the test did not start; what it resolves with is the status-bar
   * line (nothing is shown for none).
   */
  run(map: Promise<TestMapFile | null>): void | Promise<string | void>;
  /**
   * The target's own settings, drawn under its label on Preferences ▸ Testing — the same
   * `mount` / `apply` / `reset` as `PreferencesPageSpec`.
   */
  settings?: PreferencesPageSpec;
}

/** The map a test target is handed. */
export interface TestMapFile {
  bytes: Uint8Array;
  /** The file name the game would list, `.scx` or `.scm`. */
  name: string;
  /**
   * The data set the map is being made with, when it is not the game's own: its id and
   * name as `gameData.profile()` gives them, and the digest of its files (empty when none
   * is known). A target that plays the map should play it with those files — the site's
   * play page is handed it as `dataSet` in its `scmjs.play` message. `races` when the data
   * set declares the races it adds (`gameData.races()`), so the target can name them.
   */
  dataSet?: { id: string; name: string; hash: string; races?: DataSetRace[] };
}

/** What a preferences page's `mount` is handed. */
export interface PreferencesPageHost {
  readonly plugin: PluginInfo;
  /** Close the Preferences dialog. */
  close(): void;
}

/**
 * What `view.flash` highlights: a tile rect, or units / locations by index. The
 * highlight fades over `ms` (600 by default) and never blocks or takes the pointer; it is
 * the shared way to say "this just changed" or "look here", so every plugin's flash looks
 * the same. `kind` picks the colour: `"change"` (gold, the default) or `"attention"` (teal).
 */
export type FlashTarget =
  | { rect: Rect; kind?: FlashKind; ms?: number }
  | { units: number[]; kind?: FlashKind; ms?: number }
  | { locations: number[]; kind?: FlashKind; ms?: number }
  | { tiles: { x: number; y: number }[]; kind?: FlashKind; ms?: number };

export type FlashKind = "change" | "attention";

/** The pointer over the map, in the map's own units. A tile is 32 × 32 pixels. */
export interface MapPointer {
  /** Map pixels. Kept inside the map while a button is held, as the built-in brushes do. */
  px: number;
  py: number;
  /** The tile under the pointer. */
  tx: number;
  ty: number;
  /** False once the pointer has left the map with no button held. */
  inMap: boolean;
  /** Whether the primary button is held. */
  down: boolean;
  shift: boolean;
  ctrl: boolean;
  alt: boolean;
}

/** Map pixels to canvas pixels, for a tool's `draw`. */
export interface MapView {
  zoom: number;
  /** Canvas pixels per tile. */
  tilePx: number;
  /** A map pixel's x on the canvas. */
  x(px: number): number;
  y(py: number): number;
  /** The tiles on screen. */
  visible: Rect;
}

export type MapToolStopReason =
  /** `handle.stop()`. */
  | "stopped"
  /** Esc or a right-click, and `onCancel` did not keep the tool. */
  | "cancelled"
  /** The map was closed or replaced. */
  | "document"
  /** Another tool started. */
  | "replaced"
  /** The plugin was disabled. */
  | "disabled";

/**
 * A tool owns the pointer over the map: the viewport hands it every press, move and
 * release ahead of the active layer's own tools, hides the layer's brush ghost, and
 * lets it draw an overlay. The map stays visible and scrollable, and a panel can stay
 * open beside it — which is how a plugin gets a drawing mode of its own.
 *
 * @example
 * // Click to drop a marine, with a ring under the pointer. Esc or a right-click ends the tool.
 * let at: { px: number; py: number } | null = null;
 * const tool = api.ui.mapTool({
 *   name: "Drop marines",
 *   hint: "click to place, Esc to stop",
 *   onMove(p) { at = p.inMap ? p : null; tool.redraw(); },
 *   onDown(p) { api.document.edit("Drop a marine", (tx) => { tx.placeUnit(0, 0, p.px, p.py); }); },
 *   draw(ctx, view) {
 *     if (!at) return;
 *     ctx.strokeStyle = "#ffd24a";
 *     ctx.beginPath();
 *     ctx.arc(view.x(at.px), view.y(at.py), view.tilePx / 2, 0, Math.PI * 2);
 *     ctx.stroke();
 *   },
 * });
 */
export interface MapToolSpec {
  /** Shown in the viewport's HUD and the status bar while the tool runs. */
  name: string;
  /** After the name: `"drag to draw a line"`. */
  hint?: string;
  /** CSS cursor over the map; `"crosshair"` by default. */
  cursor?: string;
  onDown?(p: MapPointer): void;
  /** Every pointer move over the map, button held or not, and once with `inMap: false` when it leaves. */
  onMove?(p: MapPointer): void;
  onUp?(p: MapPointer): void;
  /** Esc or a right-click. Return `true` to keep the tool running (you cancelled a gesture of your own); otherwise it stops. */
  onCancel?(): boolean | void;
  /** Draw over the map, after everything else, each time the viewport repaints. */
  draw?(ctx: CanvasRenderingContext2D, view: MapView): void;
  /** The tool is no longer running, for whatever reason (once). */
  onStop?(reason: MapToolStopReason): void;
}

export interface MapToolHandle {
  stop(): void;
  isActive(): boolean;
  /** Repaint the viewport — and so call `draw` — now. Cheap; call it from `onMove`. */
  redraw(): void;
}

/** Where in the viewport's paint pass an overlay draws. */
export type OverlayAbove =
  /** Over the terrain and grid, under doodad footprints, units, sprites and locations (the default). */
  | "terrain"
  /** Over units, sprites and locations, under fog of war. */
  | "objects"
  /** Over everything but a running map tool's own drawing. */
  | "everything";

/**
 * An overlay is a picture drawn over the map that the user can turn on and off: it
 * is a tick in the View menu and a row in the Layers panel, stays while the user works
 * on any layer, and never takes the pointer — clicks go to the active layer's tools
 * as usual. It hears the pointer through `onHover`, which is how a readout follows the
 * mouse while the user places units. Register one at activation and keep the handle;
 * it goes away with the plugin.
 *
 * @example
 * // A ring twelve tiles wide round every start location, a tick in the View menu.
 * const overlay = api.ui.overlay({
 *   name: "Start rings",
 *   above: "objects",
 *   draw(ctx, view) {
 *     ctx.strokeStyle = "#ffd24a";
 *     ctx.lineWidth = 2;
 *     for (const start of api.query.startLocations()) {
 *       ctx.beginPath();
 *       ctx.arc(view.x(start.x), view.y(start.y), 12 * view.tilePx, 0, Math.PI * 2);
 *       ctx.stroke();
 *     }
 *   },
 * });
 * api.events.on("units", () => overlay.redraw());
 */
export interface OverlaySpec {
  /** Shown in the View menu and the Layers panel. Unique per plugin. In English, like a menu label: shown through the plugin's registered catalogues. */
  name: string;
  /** Start visible; true by default. What the user last set for this name wins for the session. */
  visible?: boolean;
  /** Where the picture goes in the paint pass; `"terrain"` by default. */
  above?: OverlayAbove;
  /** Draw in canvas pixels through `view`, each time the viewport repaints while visible. */
  draw(ctx: CanvasRenderingContext2D, view: MapView): void;
  /**
   * The pointer over the map while the overlay is visible, on every layer and while a
   * map tool runs; `null` once when it leaves. Call `handle.redraw()` here to move a
   * hover mark. A press sets `down` but is never captured for you.
   */
  onHover?(p: MapPointer | null): void;
  /** The overlay was shown or hidden, by the user in the chrome or by your handle. */
  onToggle?(visible: boolean): void;
}

export interface OverlayHandle {
  show(): void;
  hide(): void;
  toggle(): void;
  isVisible(): boolean;
  /** Repaint the viewport — and so call `draw` — now. */
  redraw(): void;
  /** Take the overlay out of the chrome for good; `isVisible` is false from then on. */
  remove(): void;
}

export interface PickOptions {
  /** Shown in the viewport's HUD while the user picks; also the status line. */
  prompt?: string;
}

/** What `ui.pickObject` can pick. */
export type PickObjectKind = "unit" | "location";

export interface PickObjectOptions extends PickOptions {
  /** Which kinds count; every kind when omitted. Under the pointer, a unit wins over a location. */
  kinds?: PickObjectKind[];
}

/** What the user picked: the record's index in `document.scenario().units` or `.locations`. */
export interface PickedObject {
  kind: PickObjectKind;
  index: number;
}

export interface PickFilesOptions {
  /** `accept` for the file input, e.g. `"image/*"` or `".png,.jpg"`. Not used for a folder. */
  accept?: string;
  multiple?: boolean;
  /**
   * Pick a folder rather than files: `pickFiles` then resolves with the files in it and
   * its subfolders as `FolderFile`s, with their paths. The browser's folder picker where it
   * has one, else the file input's folder mode; an empty list when the user cancels.
   *
   * The folder picker leaves out, without saying so, the files the browser keeps back from
   * a page: `desktop.ini`, shortcuts, names Windows keeps for devices and, on Windows, whole
   * file types such as `.ini` and `.dll`. A folder dropped on the editor
   * (`FileTypeSpec.openFolder`) comes with every file.
   */
  directory?: boolean;
}

export interface UiApi {
  /**
   * The dialogs open now, bottom to top, by id: the built-in ones by their `DialogId`, a
   * plugin's as `"pluginDialog"`. What a shared map shows others ("in Player Settings").
   */
  openDialogs(): string[];
  /** Set the status bar line. */
  status(text: string): void;
  /** The status bar line as it stands. */
  statusText(): string;
  /**
   * A short notice over the map that leaves by itself — how Save reports; `ttl` 0 keeps it until dismissed.
   *
   * @example
   * api.ui.toast({ kind: "ok", title: "Export finished", detail: "12 triggers written." });
   */
  toast(toast: { kind?: Toast["kind"]; title: string; detail?: string; ttl?: number }): void;
  /**
   * Write a file to disk the way the editor's own exports do: into the file the browser's
   * save dialog picks, or as a download where there is no dialog. Resolves with where it
   * went, or null when the user dismissed the dialog.
   */
  saveFile(data: Blob | Uint8Array, fileName: string): Promise<{ route: "picker" | "download"; fileName: string } | null>;
  dialog(spec: DialogSpec): DialogHandle;
  /**
   * Open a panel: floating over the map, docked at the right with the built-in panels, or
   * in the strip under the map (`spec.dock`). As many as you like; each closes with the plugin.
   */
  panel(spec: PanelSpec): PanelHandle;
  /**
   * Claim a kind of file: dropped on the editor or picked in File ▸ Open, a file with one of
   * `spec.extensions` is handed to `spec.open` instead of being opened as a map. A plugin
   * that claims what another already has is not given it (the first stays); none can claim
   * the editor's own `.scm`, `.scx` or `.chk`. Ends with the plugin, or with `dispose`.
   *
   * @example
   * api.ui.fileType({ name: "StarCraft replay", extensions: [".rep"], open: (files) => loadReplays(files) });
   */
  fileType(spec: FileTypeSpec): Disposable;
  /**
   * Another way to look at the maps you choose, in the map's place, with a switch over the
   * map between it and the map itself (see `MapViewSpec`). A map shows one view at a time;
   * each map keeps the one it was left on. Ends with the plugin, or with `dispose`.
   *
   * @example
   * const game = api.ui.mapView({ title: "Game", mount: (el) => { el.append(frame); } });
   * // A map just opened is the one in front.
   * if (await api.document.open(map, "replay.scx", { viewOnly: { label: "Replay" } })) game.show(true);
   */
  mapView(spec: MapViewSpec): MapViewHandle;
  /**
   * A cell of your own in the status bar. One line of text beside the plugin's icon, a
   * spinner while `busy`, a click. Keep the handle and `set` it as things move; it
   * leaves with `remove()` or the plugin.
   */
  statusItem(spec: StatusItemSpec): StatusItemHandle;
  /**
   * A button on the map, in the row at its bottom-right corner beside the tileset, size
   * and zoom — for something that belongs to the map being worked on, such as a shared
   * map's chat. Keep it to what matters while the map is in view; everything else goes
   * in a menu or the status bar. It leaves with `remove()` or the plugin.
   */
  mapButton(spec: MapButtonSpec): MapButtonHandle;
  /**
   * Add to a built-in dialog. `mount` runs in a row at the left of the dialog's footer each
   * time that dialog opens, with the dialog's working-copy fields to read and fill
   * (`SlottedDialogId` lists which dialogs and fields) — or to another plugin's dialog,
   * by the id its `DialogSpec.slot` offers. Returns the registration; it leaves with
   * `dispose()` or the plugin.
   *
   * @example
   * // A button in Map Properties that tidies the name in the form. The user still presses OK.
   * api.ui.dialogSlot("mapProperties", {
   *   mount(body, dlg) {
   *     body.append(api.ui.widgets.button("Tidy name", { onClick: () => {
   *       dlg.fields.name.set(dlg.fields.name.get().trim().replace(/\s+/g, " "));
   *     } }));
   *   },
   * });
   */
  dialogSlot(dialog: DialogSlotId, spec: DialogSlotSpec): Disposable;
  /**
   * A page of the plugin's own in Edit ▸ Preferences, under Plugins — see
   * `PreferencesPageSpec`. `ui.open("preferences", { page: "plugin:<id>" })` opens it.
   * Returns the registration; it leaves with `dispose()` or the plugin.
   */
  preferencesPage(spec: PreferencesPageSpec): Disposable;
  /**
   * A place Test Map can send the map besides StarCraft — see `TestTargetSpec`. One per
   * plugin: a second registration takes the first one's place. Returns the registration;
   * it leaves with `dispose()` or the plugin, and Test Map goes back to StarCraft.
   */
  testTarget(spec: TestTargetSpec): Disposable;
  /**
   * Take over the pointer on the map until `stop()`, Esc, a right-click, a map change
   * or another tool. One tool runs at a time — starting one stops the previous — and a
   * `pickArea` / `pickTile` in progress is served first.
   */
  mapTool(spec: MapToolSpec): MapToolHandle;
  /**
   * A picture over the map the user can switch on and off (a tick in the View menu, the Layers
   * panel) and that stays while they work on any layer. It draws at every repaint and
   * hears the pointer, but never takes it. As many as you like; they go with the plugin.
   */
  overlay(spec: OverlaySpec): OverlayHandle;
  /**
   * The browser's file picker; resolves with an empty list on cancel. With `directory: true`
   * the folder picker, resolving with the folder's files and their paths.
   *
   * @example
   * const files = await api.ui.pickFiles({ directory: true });
   * for (const { path, file } of files) api.log(`${path}: ${file.size} bytes`); // "My Mod/arr/units.dat: 19876 bytes"
   */
  pickFiles(options: PickFilesOptions & { directory: true }): Promise<FolderFile[]>;
  pickFiles(options?: PickFilesOptions & { directory?: false }): Promise<File[]>;
  pickFiles(options?: PickFilesOptions): Promise<File[] | FolderFile[]>;
  /**
   * Let the user drag a rectangle on the map. The viewport switches to a crosshair, draws
   * the marquee and takes the gesture ahead of the active layer's tools; resolves with
   * the tile rect (exclusive `x1` / `y1`), or null when the user pressed Esc or
   * right-clicked, no map is open, the map was replaced, or the plugin was disabled.
   * Only one pick runs at a time — a new one cancels the previous. A modal dialog
   * covers the map, so close yours first and reopen it with the result.
   */
  pickArea(options?: PickOptions): Promise<Rect | null>;
  /** As `pickArea`, for a single click: the tile under it. */
  pickTile(options?: PickOptions): Promise<{ x: number; y: number } | null>;
  /**
   * As `pickTile`, for an object: the user clicks a unit or a location. The viewport
   * outlines and names what is under the pointer as it moves; a click on nothing keeps
   * picking. Resolves with the kind and the record's index, or null as `pickArea` does.
   *
   * @example
   * const picked = await api.ui.pickObject({ prompt: "Click a unit", kinds: ["unit"] });
   * const unit = picked && api.document.scenario()?.units[picked.index];
   * if (unit) await api.ui.alert(`${api.names.unit(unit.unitId)}, owned by ${api.names.player(unit.owner)}`);
   */
  pickObject(options?: PickObjectOptions): Promise<PickedObject | null>;
  /**
   * Decode a picture: a `File` / `Blob`, a `data:` URL, or an `http(s)` URL (fetched, and
   * when the site refuses cross-origin reads, loaded through an `<img>` with
   * `crossOrigin` — a site that allows neither rejects with a message saying so).
   */
  loadImage(source: Blob | string): Promise<ImageBitmap>;
  /** The image on the system clipboard, if the browser lets the page read it (a permission prompt may appear); null otherwise. */
  readClipboardImage(): Promise<Blob | null>;
  /** Ask a yes/no question; resolves false on Cancel, Escape or the ×. */
  confirm(message: string, options?: ConfirmOptions): Promise<boolean>;
  /** Say something with a single OK. */
  alert(message: string, options?: ConfirmOptions): Promise<void>;
  /**
   * Ask for a line of text; null when the user cancelled.
   *
   * @example
   * const name = await api.ui.prompt("Name the map", { value: api.document.info()?.name, confirmLabel: "Rename" });
   * if (name) api.document.update("Rename", (tx) => tx.properties({ name }));
   */
  prompt(message: string, options?: PromptOptions): Promise<string | null>;
  /**
   * A progress bar over the map for long work, with an optional Cancel.
   *
   * @example
   * const triggers = api.triggers.list();
   * const job = api.ui.progress("Reading triggers", { cancellable: true });
   * try {
   *   for (let i = 0; i < triggers.length && !job.cancelled(); i++) {
   *     job.report(i / triggers.length, `Trigger ${i + 1} of ${triggers.length}`);
   *     await new Promise((next) => setTimeout(next, 20)); // the slow part of your work goes here
   *   }
   * } finally {
   *   job.done();
   * }
   */
  progress(label: string, options?: ProgressOptions): ProgressHandle;
  /**
   * A tooltip in the editor's own style over an element of yours, in place of the
   * browser's `title`. `content` is a line of text, or a function asked for what to show
   * at the pointer — rows, bars, pictures, built with `el` and the widgets — which is how
   * a chart says what is under the pointer: it is asked again as the pointer moves, and
   * answering null hides the tip there. The editor places it beside the pointer, keeps it
   * on screen and takes it away when the pointer leaves, the element leaves the page, or
   * the plugin stops. `refresh()` asks again where the pointer stands (a picture arrived,
   * the data moved). Remove the element's `title`, or both show.
   *
   * @example
   * // A chart that reads out the value under the pointer.
   * api.ui.tooltip(canvas, (at) => {
   *   const i = Math.floor((at.offsetX / canvas.clientWidth) * values.length);
   *   return values[i] === undefined ? null : api.ui.el("div", {}, api.ui.el("b", {}, `${values[i]}`), " minerals");
   * });
   */
  tooltip(target: HTMLElement, content: string | ((at: TooltipPointer) => HTMLElement | string | null), options?: TooltipOptions): TooltipHandle;
  /** `el("div", { className: "row" }, …)`: the DOM helper the widgets are built from. */
  el<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Record<string, unknown>, ...children: WidgetChild[]): HTMLElementTagNameMap[K];
  /** Buttons, fields, forms and lists in the editor's own styles. */
  readonly widgets: WidgetsApi;
  /** Open a built-in dialog (fire and forget; `ask` waits for one that answers). */
  open(dialog: DialogId, payload?: Record<string, unknown>): void;
  /**
   * Open a built-in dialog that answers — `"saveAs"`, `"confirmClose"`, `"newMap"` — and
   * resolve true when it went through, false when it was dismissed.
   */
  ask(dialog: DialogId, payload?: Record<string, unknown>): Promise<boolean>;
  /** Ask the viewport to repaint (a transaction does this by itself). Raises no event. */
  repaint(): void;
}

/** Where the pointer is, for a tooltip's `content`. */
export interface TooltipPointer {
  /** In the page, CSS pixels (`clientX` / `clientY`). */
  x: number;
  y: number;
  /** From the target's top-left corner, CSS pixels. */
  offsetX: number;
  offsetY: number;
  /** Whether a button is held — a drag across a chart. */
  pressed: boolean;
}

export interface TooltipOptions {
  /**
   * Milliseconds the pointer rests before the tip shows. 500 for text, as the editor's own
   * tooltips; 0 for a function, which reads out what is under the pointer and should keep
   * up with it.
   */
  delay?: number;
  /** A width the tip does not grow past, CSS pixels; 320 by default. */
  maxWidth?: number;
}

export interface TooltipHandle extends Disposable {
  /** Ask `content` again where the pointer stands; nothing when the tip is not showing. */
  refresh(): void;
  /** Take the tip away until the pointer next moves over the target. */
  hide(): void;
}

/* ── Prompts, progress and widgets ──────────────────────── */

export interface ConfirmOptions {
  title?: string;
  /** The primary button; `OK` by default. */
  confirmLabel?: string;
  cancelLabel?: string;
  /** Paint the primary button as a destructive action. */
  danger?: boolean;
}

export interface PromptOptions extends ConfirmOptions {
  value?: string;
  placeholder?: string;
  /** A multi-line field. */
  multiline?: boolean;
}

export interface ProgressOptions {
  title?: string;
  /** Show a Cancel button; `cancelled()` answers true once it is pressed. */
  cancellable?: boolean;
}

/**
 * A progress panel over the map. It does not block the editor — the user can still
 * scroll and look — so a plugin doing long work should report often and check
 * `cancelled()` in its loop.
 */
export interface ProgressHandle {
  /** How far along (0…1), and optionally a line under the bar. */
  report(fraction: number, text?: string): void;
  /** True once the user pressed Cancel or closed the panel. Poll it inside a loop. */
  cancelled(): boolean;
  /**
   * The same answer as a signal, for work that takes one: aborted when the user
   * cancels, so `fetch(url, { signal })` and anything built on `AbortSignal` stop
   * with the panel. Never aborted by `done()`.
   */
  readonly signal: AbortSignal;
  done(): void;
  isOpen(): boolean;
}

/** Anything the widget builders accept as a child: a node, text, or nothing. */
export type WidgetChild = Node | string | number | null | undefined | false;

export interface WidgetOptions {
  className?: string;
  title?: string;
  disabled?: boolean;
}

export interface ButtonOptions extends WidgetOptions {
  primary?: boolean;
  danger?: boolean;
  ghost?: boolean;
  /** Start off waiting: a ring in front of the label, and the button disabled. */
  busy?: boolean;
  onClick?: (event: MouseEvent) => void;
}

/** The `<button>`, with the one call that puts it in and out of its waiting state. */
export type ButtonElement = HTMLButtonElement & {
  /**
   * A ring in front of the label while `busy`, and the button disabled — so the press
   * that started the work cannot be repeated, and says why it cannot.
   */
  setBusy(busy: boolean): void;
};

export interface CheckboxOptions extends WidgetOptions {
  value?: boolean;
  /** A radio button instead; give the group a `name`. */
  radio?: boolean;
  name?: string;
  onChange?: (value: boolean) => void;
}

/** The `<label>` a checkbox is, with its `<input>` on it so you can read or set the value. */
export type CheckboxElement = HTMLLabelElement & { input: HTMLInputElement };

export interface TextFieldOptions extends WidgetOptions {
  value?: string;
  placeholder?: string;
  password?: boolean;
  onChange?: (value: string) => void;
}

export interface NumberFieldOptions extends WidgetOptions {
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  onChange?: (value: number) => void;
}

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

/** `widgets.segmented`: the value picked, and a way to pick another. */
export type SegmentedElement = HTMLElement & {
  get(): string;
  /** Pick `value` without calling `onChange`. */
  set(value: string | number): void;
};

export interface TabItem {
  value: string;
  label: string;
  disabled?: boolean;
  /** Fill the tab's panel, the first time it is shown. What it starts ends with the panel or dialog the tabs are in. */
  mount(body: HTMLElement): void;
}

export interface TabsOptions {
  /** The tab shown first; the first that is not disabled otherwise. */
  value?: string;
  onChange?: (value: string) => void;
  /** Smaller tabs, for a narrow panel. */
  compact?: boolean;
  className?: string;
}

/** `widgets.tabs`: the tab shown, and a way to show another. */
export type TabsElement = HTMLElement & {
  get(): string;
  /** Show the tab `value` (mounting it the first time) without calling `onChange`. */
  set(value: string): void;
  /** The panel of a tab that has been shown, or null. */
  panel(value: string): HTMLElement | null;
};

export interface SelectOptions extends WidgetOptions {
  value?: string | number;
  onChange?: (value: string) => void;
}

export interface FormRow {
  label: string;
  field: HTMLElement;
}

export interface ListItem<T> {
  label: string;
  value: T;
  /** Dimmed text at the end of the row. */
  hint?: string;
  /** A number in the row's gutter, as the editor's own lists show indices. */
  index?: number;
  title?: string;
}

export interface ListOptions<T> {
  /** Which row starts selected. */
  selected?: number;
  /** Maximum height in pixels; the list scrolls past it. */
  height?: number;
  className?: string;
  onPick?: (value: T, index: number) => void;
}

/* ── Waiting ──
   Anything a plugin fetches, decodes or computes leaves the user looking at a dialog
   that has not changed. These are the four ways to say so — a ring, a bar, the line
   along the bottom, and grey stand-ins for content still on its way — plus `busy`,
   which puts a ring over a box whose contents are being replaced. They are one
   vocabulary on purpose: a plugin that uses them waits the way the editor waits. */

export interface SpinnerOptions extends WidgetOptions {
  /** `"sm"` 10px, `"md"` 14px (the default), `"lg"` 20px. */
  size?: "sm" | "md" | "lg";
  /** Text beside the ring. Without it you get the bare ring, to put beside your own. */
  label?: string;
}

export interface ProgressBarOptions extends WidgetOptions {
  /** How far along to start: 0…1, or null (the default) for the sliding bar that means "no idea how long". */
  value?: number | null;
  /** A line under the bar — what is being waited for, or how much of it is done. */
  label?: string;
  /** The percentage at the end of the bar; on for a bar that knows how far along it is. */
  percent?: boolean;
  /** Width in CSS pixels; it fills the width it is given by default. */
  width?: number;
}

export type ProgressBarElement = HTMLElement & {
  /**
   * How far along: 0…1, or null for the sliding bar. `label` replaces the line under it.
   * Cheap to call often — it repaints only when the bar actually moves.
   */
  set(value: number | null, label?: string): void;
};

export interface StatusLineOptions extends WidgetOptions {
  /** What it says before anything has happened. */
  text?: string;
}

/**
 * The line along the bottom of a dialog: what happened, what is happening, how far
 * along it is, and the Cancel that stops it — in one place, so a dialog has one voice.
 * It is a live region, so a screen reader hears the outcome (but not every byte of a
 * download: the bar's own movement is not announced).
 */
export type StatusLineElement = HTMLElement & {
  /**
   * A finished line. `kind` colours it; nothing means plain. A `Node` in place of the
   * text is for a line that carries more than words — a failure with a link to the
   * settings that would fix it.
   */
  set(text: string | Node, kind?: "ok" | "warn" | "error"): void;
  /** Waiting, with no idea how long: a ring and the text. */
  busy(text: string): void;
  /** Waiting with a share done (0…1), or null for the sliding bar. */
  progress(text: string, value: number | null): void;
  /**
   * A Cancel beside the line that calls `stop`; null takes it away. `label` is the
   * button's word — "Stop" for a request that is running, since Cancel in a dialog
   * means leaving it.
   */
  cancel(stop: (() => void) | null, label?: string): void;
  /** Back to an empty line. */
  clear(): void;
};

export interface SkeletonOptions extends WidgetOptions {
  /** CSS width, `"100%"` by default. */
  width?: string;
  /** Height in CSS pixels: 10 for a line, 44 for a block. */
  height?: number;
  /** How many lines, stacked; 1 by default. The last is drawn short, as text ends short. */
  lines?: number;
  /** A block — the place a thumbnail or a picture will take — rather than a line of text. */
  block?: boolean;
}

export interface BusyOptions {
  /** What is being waited for, over the covered box. */
  label?: string;
  /** Dim what is already there rather than leaving it at full strength; true by default. */
  dim?: boolean;
}

export interface BusyHandle {
  /** Change the label without lifting the cover. */
  set(label: string): void;
  /** Uncover the box. Safe to call twice. */
  done(): void;
}

export interface StepsOptions extends WidgetOptions {
  /**
   * While the list is `running`, show only its last this many rows; the rest come back
   * when it stops. For a list that grows past what a panel can hold while it is watched.
   * 0, the default, shows every row.
   */
  tail?: number;
}

export interface StepOptions {
  /** A character in front of the label, in the list's own vocabulary: ✎ for a change, ▸ for a read. */
  icon?: string;
  /** The row's tooltip. */
  title?: string;
  /** Begin running (a ring) rather than pending (a hollow mark). */
  running?: boolean;
}

/** One row of a `steps` list. Each state takes the detail shown dim after the label. */
export type StepHandle = {
  readonly element: HTMLElement;
  /** Rename the row (a step named before its arguments were known), and its tooltip. */
  set(label: string, title?: string): void;
  start(detail?: string): void;
  done(detail?: string): void;
  fail(detail?: string): void;
  skip(detail?: string): void;
  /** Change the detail and nothing else — a clock ticking beside a running step. */
  detail(text: string): void;
  /** Something under the label — a thumbnail, a line of output. */
  append(node: Node): void;
};

/**
 * A list of steps: one row per unit of work, each pending, running, done, failed or
 * skipped, with a detail after its label and a mark at its end. What a builder shows
 * while it builds, and what a tool-using assistant shows while it works.
 */
export type StepsElement = HTMLElement & {
  add(label: string, options?: StepOptions): StepHandle;
  /**
   * A line between rows that is not a step — an assistant's words between its tool
   * calls. `at` puts it before the row at that index; without it, at the end.
   */
  note(content: string | Node, at?: number): HTMLElement;
  /** Rows and notes so far, for `note`'s `at`. */
  size(): number;
  /** Steps so far (rows, not notes). */
  count(): number;
  /** Whether work is running: while it is, the `tail` window applies. */
  running(on: boolean): void;
};

export interface FoldOptions extends WidgetOptions {
  /** The line to begin with. */
  text?: string;
  /** Open to begin with. */
  open?: boolean;
  /** Start with a ring for a mark. */
  busy?: boolean;
}

/**
 * A block that folds to one line: a mark, the line, a control at its end, and a body.
 * For work worth a line when it is done and a list while it runs — one turn of an
 * assistant, a pass over the map — and for anything long that most readers skip, such
 * as a model's reasoning.
 */
export type FoldElement = HTMLDetailsElement & {
  /** Where the content goes. */
  readonly body: HTMLElement;
  /** The line: text, or text and nodes. */
  set(...content: (string | Node)[]): void;
  /** The mark in front of the line: `"busy"` for a ring, a character (✓, ✗) in a colour, or null for none. */
  mark(sym: string | null, kind?: "ok" | "warn" | "error"): void;
  /** A control at the end of the line — an Undo — whose click does not fold the block; null takes it away. */
  action(node: HTMLElement | null): void;
};

/**
 * Buttons, fields, forms and lists in the editor's own styles, as plain DOM. A plugin
 * dialog built from these looks like a built-in one; `el` is the escape hatch for
 * anything they do not cover.
 */
export interface WidgetsApi {
  button(label: string, options?: ButtonOptions): ButtonElement;
  checkbox(label: string, options?: CheckboxOptions): CheckboxElement;
  text(options?: TextFieldOptions): HTMLInputElement;
  number(options?: NumberFieldOptions): HTMLInputElement;
  select(items: SelectOption[], options?: SelectOptions): HTMLSelectElement;
  /**
   * Buttons side by side of which one is on: a choice of a few short options seen at once
   * ("Both", "Minerals", "Gas"), where a `select` would hide them. `onChange` hears the
   * value picked; `set` moves the choice without it.
   */
  segmented(items: SelectOption[], options?: SelectOptions): SegmentedElement;
  /**
   * Tabs in the editor's style: a row of tabs over a panel a tab. A tab's `mount` runs the
   * first time it is shown and its panel is kept after, so what the user did there stays
   * when they come back. Arrow keys move between the tabs.
   *
   * @example
   * const tabs = api.ui.widgets.tabs([
   *   { value: "economy", label: "Economy", mount: (body) => body.append(economyView()) },
   *   { value: "army", label: "Army", mount: (body) => body.append(armyView()) },
   * ], { value: saved.tab, onChange: (tab) => { saved.tab = tab; } });
   * body.append(tabs);
   */
  tabs(items: TabItem[], options?: TabsOptions): TabsElement;
  /** A two-column grid of labelled fields. */
  form(rows: (FormRow | null | undefined | false)[]): HTMLElement;
  /** A titled box (a `fieldset` with a legend, as the dialogs use). */
  group(title: string, ...children: WidgetChild[]): HTMLElement;
  row(...children: WidgetChild[]): HTMLDivElement;
  column(...children: WidgetChild[]): HTMLDivElement;
  /** Small dimmed explanatory text. */
  hint(text: string): HTMLElement;
  separator(): HTMLElement;
  /**
   * @example
   * // Player 1's units in a dialog; picking one closes it and goes there.
   * const units = api.document.scenario()?.units ?? [];
   * const items = api.query.unitsOf(0).map((index) => ({ label: api.names.unit(units[index].unitId), value: index, index }));
   * api.ui.dialog({
   *   title: "Player 1's units",
   *   mount(body, dialog) {
   *     body.append(api.ui.widgets.list(items, { height: 320, onPick: (index) => { dialog.close(); api.view.goTo({ kind: "unit", index }); } }));
   *   },
   * });
   */
  list<T>(items: ListItem<T>[], options?: ListOptions<T>): HTMLElement;

  /* ── Waiting ── */

  /** A turning ring: on its own to put beside your own text, or with a `label` beside it. */
  spinner(options?: SpinnerOptions): HTMLElement;
  /**
   * A bar, with the percentage and a line under it. `set(0…1)` moves it; `set(null)`
   * gives the sliding bar for work whose length is not known. Use it where the wait has
   * a size — a download, a pass over every trigger — and a spinner where it does not.
   */
  progressBar(options?: ProgressBarOptions): ProgressBarElement;
  /** The dialog's bottom line: `set`, `busy`, `progress` and a `cancel` button. */
  statusLine(options?: StatusLineOptions): StatusLineElement;
  /**
   * A grey stand-in for content that has not arrived, in the shape it will take. Rows of
   * these in the list you are about to fill say more than an empty box does, and the list
   * does not jump when the answer lands.
   */
  skeleton(options?: SkeletonOptions): HTMLElement;
  /**
   * Cover a box while what is in it is being replaced: dimmed, deaf to clicks, with a
   * ring and a label over it. `done()` uncovers it. Give it the box, not the page — the
   * search field that starts the work should stay live so the user can change their mind.
   * Calling it again on a covered box only changes the label.
   */
  busy(target: HTMLElement, options?: BusyOptions | string): BusyHandle;

  /* ── Work, step by step ── */

  /** A list of steps, each pending → running → done / failed / skipped, with a detail. */
  steps(options?: StepsOptions): StepsElement;
  /** A block folded to one line — a mark, a line that can change, a control at its end — over a body. */
  fold(options?: FoldOptions): FoldElement;
}

/* ── Menus, context menus, hotkeys ──────────────────────── */

export type TopMenu = "File" | "Edit" | "View" | "Layer" | "Scenario" | "Triggers" | "Tools" | "Plugins" | "Help";

/**
 * A top-level menu, or a submenu by label: `"File/Import"`. A last segment that names no
 * submenu gets one of the plugin's own, at the end of the menu (`"Tools/AI"`), and a
 * first segment that names no top-level menu gets one made for the plugin, placed before
 * Help (`"Account"`).
 */
export type MenuPath = TopMenu | `${TopMenu}/${string}` | (string & {});

export interface MenuItemSpec {
  /**
   * In English, like the path's segments: it is the item's identity (another plugin's
   * `after` names it), and the menu shows it translated through the catalogues the plugin
   * registered with `i18n.register`, so it follows a language change.
   */
  label: string;
  /** Display only — bind the key with `hotkeys.add`. */
  shortcut?: string;
  /**
   * A mark in front of the label: `"plugin"` for the plugin's own icon (the manifest's),
   * or any `PluginIcon`. Use it when the item does something a built-in never would —
   * reach a network, say — so the user can tell at a glance.
   */
  icon?: "plugin" | PluginIcon;
  /**
   * Where in the menu: the English label of the built-in item or submenu to sit directly
   * under (`"Open Recent"`) — labels are identities, and the same whatever language the
   * menu is showing. Without it, or when nothing has that label, the item goes to the
   * end of the menu after a separator.
   */
  after?: string;
  /** A separator line above this item — for grouping the items of a submenu of your own. */
  separator?: boolean;
  enabled?: () => boolean;
  /** What the item does. Give this or `command`. */
  run?: () => void;
  /** A registered command's id, instead of a `run` of its own. */
  command?: string;
}

export interface MenuApi {
  /**
   * Add an item to the editor's menu bar.
   *
   * @example
   * api.menu.add("Tools", {
   *   label: "Count units…",
   *   icon: "plugin",
   *   enabled: () => api.document.isOpen(),
   *   run: () => api.ui.alert(`Player 1 has ${api.query.unitsOf(0).length} units.`),
   * });
   *
   * @example
   * // A path whose last segment names no submenu makes one, at the end of that menu.
   * api.menu.add("Tools/My plugin", { label: "About…", run: () => api.ui.alert(`${api.plugin.name} ${api.plugin.version ?? ""}`) });
   * // `after` puts an item directly under a built-in one, named by its English label.
   * api.menu.add("File", { label: "Open from My Site…", after: "Open Recent", run: () => api.ui.status("…") });
   */
  add(path: MenuPath, item: MenuItemSpec): Disposable;
}

export type ContextSurface = "viewport" | "terrainPalette";

export interface ContextMenuContext {
  surface: ContextSurface;
  /** The tile under the pointer (viewport only). */
  tile: { x: number; y: number } | null;
  /** The map pixel under the pointer (viewport only). */
  point: { px: number; py: number } | null;
  layer: EditorLayer;
  terrainMode: TerrainMode;
  /** The palette's active terrain id. */
  terrain: number;
  markedArea: Rect | null;
}

export interface ContextItemSpec {
  /**
   * A fixed label is given in English and shown through the plugin's registered catalogues;
   * a function is called when the menu opens, so it translates with `i18n.t` itself.
   */
  label: string | ((ctx: ContextMenuContext) => string);
  enabled?: (ctx: ContextMenuContext) => boolean;
  visible?: (ctx: ContextMenuContext) => boolean;
  /** Give this or `command` (which is run with the context as its argument). */
  run?: (ctx: ContextMenuContext) => void;
  command?: string;
}

export interface ContextMenuApi {
  /**
   * @example
   * // Right-click the map: copy the tile's position.
   * api.contextMenu.add("viewport", {
   *   label: (ctx) => (ctx.tile ? `Copy position (${ctx.tile.x}, ${ctx.tile.y})` : "Copy position"),
   *   enabled: (ctx) => ctx.tile !== null,
   *   run: (ctx) => { if (ctx.tile) void navigator.clipboard.writeText(`${ctx.tile.x}, ${ctx.tile.y}`); },
   * });
   */
  add(surface: ContextSurface, item: ContextItemSpec): Disposable;
}

export interface HotkeyApi {
  /**
   * `"Ctrl+Shift+I"`, `"Alt+F9"`, `"F8"` — modifiers in any order, then a key name. Tried
   * before the editor's own keys, and never while a text field has focus or a dialog is open.
   *
   * @example
   * api.hotkeys.add("Ctrl+Alt+G", () => api.view.setFlags({ grid: !api.view.flags().grid }));
   */
  add(combo: string, run: (() => void) | { command: string }): Disposable;
}

/* ── Events and storage ─────────────────────────────────── */

export type PluginEvent =
  /** A map was opened, closed or replaced. */
  | "document"
  /** A change was committed to the map in front; the listener gets a `CommitEvent` saying what and where. */
  | "commit"
  /** The editor's language changed (Preferences ▸ Display): re-label what is showing through `api.i18n.t`. */
  | "language"
  /** Any committed edit (every `document.edit`, stroke, undo and redo bumps it, terrain or not), and a fog edit. */
  | "terrain"
  | "units"
  | "doodads"
  | "locations"
  | "settings"
  | "triggers"
  | "layer"
  /** THG2 sprites — the same bump doodad edits make. */
  | "sprites"
  | "selection"
  /** The marked area or the clip on the clipboard changed. */
  | "clipboard"
  /** The viewport scrolled, zoomed, or a View menu tick moved. */
  | "view"
  /** A map tool or a map pick started or stopped. */
  | "tool"
  /** The map's unsaved-changes flag changed. */
  | "modified"
  /** A palette's pick changed: terrain brush, unit and owner, sprite, doodad, fog players. */
  | "palette"
  /** An editing option moved: symmetry, placement rules, doodad rules, location snap, the fog view player, clip parts and paste mode, locked layers, the grid look, Preferences. */
  | "options"
  /** The document's file changed: its name or handle after a Save, the save options, the archive extras, the recent list. */
  | "file"
  /** A plugin registered or removed a command — how a plugin learns that one it calls by id has arrived. */
  | "commands"
  /** A plugin provided or withdrew a service — `services.watch` is the usual way to hear this for one name. */
  | "services"
  /** A dialog opened or closed — `ui.openDialogs()` says which are open. */
  | "dialogs"
  /** The game data source changed: installed, switched to another data set, or a copy removed. `gameData.source()` says what it is now. */
  | "gameData"
  /** `terrain.pieces()` may answer differently: pieces were learned or forgotten, or a plugin provided or withdrew a set. The map's own part follows its ground, which the `"terrain"` event tells. */
  | "pieces";

/**
 * What the `"commit"` event hands its listeners: one change to the map in front, after it
 * is in the scenario. Every stroke, `document.edit`, undo and redo is one commit; so is a
 * dialog's OK or a `document.update` (reason `"tables"`), a resize, tileset change or raw
 * section edit (`"whole"`), and a batch of other people's edits on a shared map
 * (`"remote"`). A dialog that writes both settings and triggers may send two. Opening,
 * closing and switching maps are not commits — the `"document"` event says those.
 *
 * @example
 * // Flash where each change landed, and log what kind of change it was.
 * api.events.on("commit", (e) => {
 *   if (e.area) api.view.flash({ rect: e.area, kind: "attention" });
 *   const parts = Object.entries(e.parts).filter(([, changed]) => changed).map(([part]) => part);
 *   api.log(e.reason, e.label, parts);
 * });
 */
export interface CommitEvent {
  /** `document.id()` of the map it happened to (always the one in front). */
  id: number | null;
  reason: CommitReason;
  /**
   * The history label — the words Edit ▸ Undo shows, in the editor's language; for an undo
   * or redo, the label of the entry taken back or put back. The update's label for a
   * `document.update`, the operation's name for `"whole"`, and "" for a built-in dialog's
   * OK and for other people's edits.
   */
  label: string;
  /**
   * The tiles the change fell on, far edges exclusive: every changed tile, and the tile
   * under each moved, placed or removed object's position (its picture reaches further —
   * widen the rect by the largest picture you draw). Null when the change has no place on
   * the map (`"tables"`) or may have touched all of it (`"whole"`, `"remote"`).
   */
  area: Rect | null;
  /** Which parts changed. All of them for `"whole"` and `"remote"`, which do not say. */
  parts: CommitParts;
}

export type { CommitParts, CommitReason };

/* ── Sync ───────────────────────────────────────────────── */

export type { SyncOp };

/** Why other people's changes are waiting: a stroke under way on the map, a dialog that edits the map open, another map in front. */
export type SyncHold = "stroke" | "dialog" | "behind";

export interface SyncReport {
  /** Other people's ops applied. */
  ops: number;
  /** Parts of them that could not be applied — the unit they moved was deleted, the map was resized… */
  dropped: number;
  /** Parts of this editor's unconfirmed changes that no longer applied on top of theirs. */
  lost: number;
}

export interface SyncStartOptions {
  /**
   * Every change made to the shared map, as a plain object JSON can carry, in the order
   * made: commits, undo and redo, the dialogs' writes, archive files, and a resize or a
   * tileset change (the whole scenario). Each must reach the server, and every other
   * editor, in this order.
   */
  send(op: SyncOp): void;
  /** The session ended: the shared map was closed or replaced by another, or `stop` was called. */
  onEnd?(reason: "closed" | "stopped"): void;
  /** Other people's changes were applied to the map. */
  onApplied?(report: SyncReport): void;
}

/**
 * One shared map. The server confirms each op this editor sent (`confirm`, in order) and
 * relays everyone else's (`receive`, in the order it gave them); the session applies
 * them to the map when nothing is in the way (`holding`) and rebases this editor's
 * unconfirmed changes on top, so every editor that has seen the same ops has the same map.
 *
 * @example
 * const session = api.sync.start({ send: (op) => socket.send(JSON.stringify({ type: "op", op })) });
 * socket.onmessage = (m) => {
 *   const msg = JSON.parse(m.data);
 *   if (msg.type === "ack") session?.confirm();
 *   if (msg.type === "op") session?.receive(msg.op);
 * };
 */
export interface SyncSession {
  /** The shared map's `document.id()`. */
  readonly documentId: number;
  /** Another editor's op, in the server's order. False, and nothing done, for a value that is not an op. */
  receive(op: unknown): boolean;
  /** The server confirmed the oldest op this editor sent. */
  confirm(): void;
  /** Ops sent and not yet confirmed. */
  pending(): number;
  /** Ops and confirmations received and not yet applied. */
  waiting(): number;
  /**
   * The shared map as a file (`.scx` / `.scm`, not built), copied at this moment — for a
   * server to hand people joining, labelled with the last op this editor applied. Null
   * while anything is pending or waiting (the copy would not match any point in the
   * server's order) or while another map is in front. The copy is taken before the first
   * `await`, so a change made while the file is written is not in it.
   */
  snapshot(): Promise<Uint8Array | null>;
  holding(): SyncHold | null;
  stop(): void;
}

export interface SyncApi {
  /**
   * Share the map in front. Null when no map is open or another session is running (one
   * at a time). A session a plugin started stops when the plugin is turned off.
   */
  start(options: SyncStartOptions): SyncSession | null;
  /** The running session, whichever plugin started it. */
  current(): SyncSession | null;
}

/** Why the document changed. */
export type DocumentChangeReason =
  /** File ▸ Open, drag-and-drop, `document.open`: a file the user chose. */
  | "open"
  /** File ▸ New (the startup map included). */
  | "new"
  /** File ▸ Close: `document.isOpen()` is now false. */
  | "close"
  /** The open map parsed again from edited bytes — a `document.sections` write, by any plugin. */
  | "replace"
  /**
   * Another open map came to the front — a tab clicked, `document.activate`, or the map
   * in front closed with others still open. Nothing was read or written; the map that
   * was in front is still open behind, as it was. `id` says which map is in front now.
   */
  | "switch";

export interface DocumentEvent {
  reason: DocumentChangeReason;
  fileName: string | null;
  /** `document.id()` after the change: the map now in front, or null after a close. */
  id: number | null;
}

/**
 * The plugin's words in the editor's language. The editor's own chrome is translated
 * the same way — English text as the key, a flat catalogue per language — and a plugin
 * brings its catalogues and gets a `t` over them: an untranslated string is its own
 * English. Placeholders are `{name}`, `{n, plural, one {…} other {…}}`,
 * `{x, select, …}` and, for Korean, `{name|을}` (the particle agrees with the value).
 *
 * @example
 * api.i18n.register({ ko: { "Count units…": "유닛 세기…", "{n} units": "유닛 {n}개" } });
 * // A menu label stays English: the menu shows it through the catalogue above.
 * api.menu.add("Tools", {
 *   label: "Count units…",
 *   run: () => api.ui.alert(api.i18n.t("{n} units", { n: api.document.scenario()?.units.length ?? 0 })),
 * });
 * // Anything you drew yourself is yours to redraw when the language changes.
 * const cell = api.ui.statusItem({ text: api.i18n.t("{n} units", { n: 0 }) });
 * api.events.on("language", () => cell.set({ text: api.i18n.t("{n} units", { n: 0 }) }));
 */
export interface I18nApi {
  /** The editor's language, a BCP 47 primary tag: `"en"`, `"ko"`. */
  readonly language: string;
  /** Add catalogues, keyed by language; a later one overrides earlier entries. */
  register(catalogues: Record<string, Record<string, string>>): Disposable;
  /** The text in the current language, placeholders filled; the text itself when there is no translation. */
  t(text: string, params?: Record<string, string | number>): string;
  /** `t` with a context, for the same English words meant differently in two places. */
  tc(context: string, text: string, params?: Record<string, string | number>): string;
}

/**
 * Listeners are notifications: they run after the change, in the order the plugins were
 * activated, and cannot veto or reorder one another. A listener that rewrites the map in
 * response (through `document.sections`) simply raises a fresh `"document"` event with
 * reason `"replace"`, which every other listener sees in turn.
 */
export interface EventsApi {
  /**
   * @example
   * api.events.on("document", (e) => {
   *   if (e.reason === "open") api.ui.status(`Opened ${e.fileName ?? "a map"}`);
   * });
   * const selection = api.events.on("selection", () => api.log(`${api.selection.units().length} units selected`));
   * // Stop listening early; otherwise the listener goes when the plugin is turned off.
   * setTimeout(() => selection.dispose(), 60_000);
   */
  on(event: "document", listener: (event: DocumentEvent) => void): Disposable;
  on(event: "commit", listener: (event: CommitEvent) => void): Disposable;
  on(event: PluginEvent, listener: () => void): Disposable;
}

export interface StorageApi {
  /**
   * Read a value, or `fallback` when the key was never set.
   *
   * @example
   * const options = api.storage.get("options", { showGrid: true });
   * const kept = api.storage.set("options", { ...options, showGrid: false });
   * if (!kept) api.ui.toast({ kind: "error", title: "Could not save the options", detail: "The browser's storage is full." });
   */
  get<T>(key: string, fallback: T): T;
  /**
   * Store a value. False when the browser refused the write — its storage quota is a few
   * megabytes for the whole editor — so a plugin keeping something the user made can say
   * so instead of losing it silently.
   */
  set(key: string, value: unknown): boolean;
  remove(key: string): void;
}

/** A slug for storage keys and log prefixes. */
export function pluginIdOf(manifest: { id?: string; name: string }): string {
  const raw = manifest.id?.trim() || manifest.name;
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "plugin";
}
