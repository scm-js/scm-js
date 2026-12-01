# Resize, validation, find, preferences, import/export, statistics, menus

### Resize, validation, find, preferences (`src/editor/resize.ts`, `validate.ts`, `find.ts`, `src/atoms/preferencesAtoms.ts`)

`validate.ts#umsIssues` is the scenario half of Check Map, run only when the map has a live
trigger (a map without triggers is melee): through `triggerRunsFor` (a trigger's 27 player
bytes resolved to slots 0–7 via All Players and the forces) it warns on a human player no
trigger gives Victory or Defeat and notes a missing Set Mission Objectives; `isHyperTrigger`
recognises the community's hyper triggers (preserved, unconditional, ≥ 8 Wait 0s that are
nearly all of the actions) and, when they are present, warns on any other preserved trigger
carrying a Wait, since that stalls the player's queue. `tests/validate.test.ts`.
`resizeScenario` is applied through `resizeDocumentAtom`, which records it as one `whole` undo
entry (see `clipboard.md`; dropped history on a shared map), bumps every revision and mirrors
width/height into the display atoms. `dx` is
forced even so left/right tile pairs keep their columns; ISOM is `rebuildIsomFromTiles` when a
tileset is loaded, else the flat fill's lattice; objects outside the new bounds are dropped,
locations clamped, Anywhere reset. `validateScenario(scn, { extras, isom })` is pure and
revision-aware about required sections; `Issue.target` drives the dialog's go-to, and
`payload.only === "triggers"` is Triggers ▸ Validate Triggers. `editor/find.ts` is the pure search
behind Ctrl+F. `Preferences.multipleMaps` (on by default, Preferences ▸ General ▸ Maps) is read by
`openTarget` in `services/documentActions.ts` only — see `viewport-ui.md` for the several-maps design. `Preferences.interfaceSize` and `keepNotices` (Preferences ▸ View, both on `PREFERENCES_PAGE_KEYS.view`) are in `viewport-ui.md`: the size is applied by `useApplyPreferences` and, before the first paint, by an inline script in `index.html`, which is why it cannot wait for the store; `mergedStorage` gives both their defaults (100, off) for a stored object without them. Persisted preferences and the grid look live in `atoms/preferencesAtoms.ts`
(`atomWithStorage`, `getOnInit` because startup hooks read through
`store.get`) and are applied once by `hooks/useApplyPreferences.ts` before the deep links;
`app/storage.ts` is the one `localStorage` accessor everything persisted shares (a memory
`Storage` when the browser has none — `storagePersists()` says which), knows that every key
the editor writes starts with `scmjs.` (`storedKeys` / `storedSize` / `clearStoredData`),
carries `mergedStorage(defaults)` — the `atomWithStorage` storage that merges a stored
settings *object* over its defaults, so a field added later still has one — and backs
Preferences ▸ Browser storage. `STORED_RESETS` in `preferencesAtoms.ts` is the table
mapping each stored key to the atom that owns it; `clearStoredKeysAtom` takes a list of
keys, `RESET`s the atoms among them (the default comes back *live*, which is the whole
point — the plugin host reloads the default set, the grid goes back to its look) and
sweeps the rest with `removeStoredKeys`, and `clearStoredDataAtom` is that over everything
(`ownedStoredKeys()` plus whatever is stored, so a plugin's keys and an older version's go
too). Keep `STORED_RESETS` complete: a key missing from it can only be removed, leaving
the value live until a reload — `tests/storage.test.ts` greps the source for every
`atomWithStorage("scmjs.…")` and fails when one is not in the table. The dialog's list
(`StorageSection` in `PreferencesDialog.tsx`, the Storage page) is one row per key — a plugin's own keys grouped
per plugin — each opening onto the stored value and each with its own Clear button beside
the Clear all;
document-replacing actions (New / Open / Close / drop) go through `useMapFileActions().guard(PendingAction)`,
which parks the action in `confirmClose`'s payload while the map is modified. `tests/resize.test.ts`,
`tests/validate.test.ts`, `tests/find.test.ts`.

### Import / export, statistics, menus (`src/editor/exchange.ts`, `statistics.ts`, `dialogs/ExchangeDialogs.tsx`, `StatisticsDialog.tsx`)

`editor/exchange.ts` is the pure file-format layer behind File ▸ Import / Export: `.trg` is the raw
2400-byte TRIG records (SCMDraft-compatible, string indices are the map's own), text triggers go
through `formats/triggers/text.ts` (printed with `triggerNames(scn)`, parsed with `parseTriggerText` so
a text that fails, or a file picked and not imported, adds no string — `triggers.md`), and strings are `index<TAB>text` with
`<XX>` control bytes (`applyStringImport` sets indices in place and appends past the end). Import
Triggers appends or replaces through `applyTriggers` / `applyBriefing` + `commitTriggersAtom`; Import
Strings and the String Editor re-sync `mapNameAtom` / `mapDescriptionAtom` after apply because the
chrome reads the mirror atoms. `editor/statistics.ts#mapStatistics` feeds Tools ▸ Statistics. Menu
items may carry a `payload` handed to `openDialogAtom` (Validate Triggers is `validateMap` with
`{ only: "triggers" }`); Edit ▸ Delete / Select All (`selectAllAtom`, also Ctrl+A) / Deselect act on the
active layer's selection like the Del / Esc keys; `useTerrainTools().fillMap` is Tools ▸ Fill Terrain
(whole map via `flatTerrain`, so the ISOM lattice is regenerated to match, one undo entry). Open Recent
(`recentFilesAtom`, persisted as `scmjs.recents`) reopens from the file handle kept in IndexedDB
(`services/handleStore.ts`, key `recent:<name>`; `pushRecentAtom` stores it on open and save,
`services/documentActions.ts#openRecentInto` asks permission and opens through the unsaved-changes gate);
without a handle (Firefox, Safari) an entry is listed and reopens through File ▸ Open. There are no
menu stubs left: Tools ▸ Auto-place Start Locations is `editor/startLocations.ts` (`AutoStartsDialog`),
Test Map is `services/testMap.ts` (`TestMapDialog`, Ctrl+F5, the toolbar's Test) — the desktop's
`game` bridge writes into the game's `Maps\scmJS` folder and starts the executable, a browser writes
into a folder picked once (handle in IndexedDB) or downloads — and Replace Terrain is above.
**Test targets.** Test Map, Ctrl+F5 and the toolbar go through `services/testTargets.ts#startTest`, not
straight to the dialog: `testMap.target` (`""` = the first `api.ui.testTarget` there is, else StarCraft;
`"starcraft"`; a plugin id) picks StarCraft (`TestMapDialog` with `run`) or a plugin's target, whose `run` is
called *synchronously* inside the click with a promise of `testMapBytes` (dynamically imported, off the startup
path) — scm-sim opens its tab before anything is awaited, which a dialog's effect could not do (pop-up
blocker). A refusal is a toast and a `logWarn`, not an error count: it is mostly a blocked pop-up. Tools gets
Test in StarCraft + one item per target only when a target exists; Test Map Settings… is Preferences ▸ Testing
(page `testing`), which holds the choice, StarCraft's folder rows and each target's `settings` mounted like a
plugin Preferences page — so Testing, like a visited plugin page, stays mounted (hidden) once shown, and the
dialog keeps a `targetSettings` map for OK / Apply / Reset. `tools.testStarCraft` is a command with no key.
`api.document.test` still always goes to StarCraft (TrigScript's Build & Test calls it after an `await`, where
a tab could not be opened). Aftermath, scm-sim, scmscx.com,
Repair, Walkability, Terrain from Image, Paint, TrigEdit, TrigScript, Stamp Library and scmjs.dev are default
plugins, all on but TrigEdit (`src/plugins/defaults.ts`); Melee Wizard and Section Explorer are installed from
Browse Plugins.
`zoomToFitAtom` is View ▸ Zoom to Fit (Ctrl+Shift+0), `lockedLayersAtom` the Layers panel's padlocks
(the viewport's `onDown` refuses a locked layer's gestures), `cursorPixelAtom` the status bar's Px.
`gridSizeAtom`, `locationSnapAtom`, `placementOptionsAtom` (`scmjs.placement`),
`doodadPlacementAtom` (`scmjs.doodadPlacement`), `panelsAtom` and the dock widths are `atomWithStorage`
— the two placement bags through `mergedStorage`, and every one of them listed in Preferences ▸
Storage, registered in `STORED_RESETS` and so clearable on its own or with the rest. The grid's
spacing, look and the two snaps are edited on Preferences ▸ Editing (View ▸ Grid Settings… opens
that page; there is no separate dialog). `Preferences.undoLevels` is read by
`commitEditAtom` at commit time (a stack already deeper is trimmed at its next commit) and
`startup.recents` by `pushRecentAtom`; `placement.{owner,brushSize}` seed `unitOwnerAtom` /
`brushSizeAtom` in `useApplyPreferences`, `placement.locationTiles` is read by
`useLocationTools.createInView`.

**The View menu remembers five ticks (2026-11-16).** `viewFlagsAtom` is a derived atom now:
`sessionViewFlagsAtom` (plain, every tick) under `viewMemoryDefaults(reducedMotionAtom)` under
`viewMemoryAtom` (`atomWithStorage("scmjs.viewMenu")`, only the ticks the person changed of
`REMEMBERED_FLAGS` = grid, locationNames, animateWater, animateUnits, hdGraphics —
`app/viewMemory.ts`). Its write takes a `SetStateAction` like the old primitive and records
in `viewMemoryAtom` every remembered tick whose value changed, so the menu, `toggleFlagAtom`
(hotkeys, toolbar), the panels, `api.view.setFlags` and `turnOnRemasteredGraphics` all persist
without knowing. An update that hands back the object it was given writes nothing (the
derived value is never the session atom's own object, so setting it would notify every reader
and send plugins a `view` event for no change: `useAutoShow` does this on each layer switch). The overlays and the show/hide ticks stay per session (a reload must never
open a map with its units hidden). Storing only what was *changed* is what lets "reduce motion"
work: `reducedMotionAtom` is `matchMedia("(prefers-reduced-motion: reduce)")` read once at
module load, and turns the two animation defaults off; a tick the person set wins. Still one set
for every open map (not in `parkRegisters`), as before. Before this, Preferences ▸ View had
Animate water / units and Remastered graphics as "what the View menu starts with", seeded once
by `useApplyPreferences` — a change there did nothing until the next start. Those three fields
left `Preferences` (plugins never got a `Preferences` value, only the type's name, and they
read the ticks through `api.view.flags()`, which now persists). `carryOverViewPreferences`
moves an old choice once: only a value that differs from the old default (the dialog wrote
every field on OK, so `true` was not a choice), only when `scmjs.viewMenu` is absent, and it
then strips the three fields from `scmjs.prefs` so clearing the View menu's row cannot
resurrect them. It runs in both atoms' `getItem` (module load, onMount) and in
`startWithRemastered`, and `RELOADS["scmjs.prefs"]` re-reads `viewMemoryAtom` after an
import of an older file. Note `atomWithStorage`'s `getOnInit` reads storage once at *module*
load, not per store, so `tests/view-memory.test.ts` simulates a reload with
`vi.resetModules()` over a stubbed `window.localStorage`. Preferences' Reset this page / Reset everything (`PREFERENCES_PAGE_KEYS`) never touch
the five: they are not `Preferences`, and only Storage's row (or Clear all data) resets them.

Preferences ▸ Storage ▸ Export / Import
(`exportStoredPreferences` / `importStoredPreferencesAtom` in `preferencesAtoms.ts`) carry
every `scmjs.*` key but the caches and the recents (`NOT_EXPORTED`); an import writes each key,
`RESET`s the owning atom (that removes the key), writes it again and sets the atom from
storage through `RELOADS` — keep `RELOADS` in step with `STORED_RESETS` (a merged atom
merges over the value the store holds). `mergedStorage` merges one level down as well
(`mergeDefaults`), so a field added to a nested group (`newMap.version`) has its default.

**Check Map: tiles only Remastered has** (`data/remasteredTiles.ts`). An `info`
finding under Terrain when MTXM holds a tile from a group Remastered added: every group past the
end of the 1.16 table, and on Space Platform (933–1023), Desert (770–1023) and Twilight (797–1023)
the low groups 1.16 left empty and Remastered filled with doodads. `validateScenario` is pure over
the scenario and must answer whichever data set is loaded (a map with such tiles opened over a
1.16 copy is exactly when the finding matters), so the ranges are a table of the two files'
group counts, not a look at the loaded tileset. `tests/validate.test.ts` pins each boundary;
`tests/remastered-isom.test.ts` checks the whole table group by group against the real 1.16 and
Remastered files when `SCM_REMASTERED_DIR` is set — the check that catches a row written
without its low range (Twilight's was). Info, not warn: the map is fine in Remastered. No jump target —
`IssueTarget` has no tile kind — so the text carries the first tile's coordinates.

**Check Map: terrain made for a mod.** Three cases, all by the tile's *whole*
group, `tile >> 4` with bit 15 (`remasteredTiles.ts#fullGroup`): `isModTile` (past Remastered's
count) → a `warn` "terrain StarCraft has not got, in 1.16.1 or Remastered … made for a mod", target
the `gameData` dialog; `isRemasteredOnlyTile` → the info above; anything else past the loaded table
→ the "names groups this tileset does not have" warn (nearly unreachable: a loaded table
shorter than 1.16's). Masking with `0x7ff` here does not work: Cosmonarchy's BattleGuard (Jungle,
group 3,734 = bit 15 + 1,686) then reads as "Remastered's" and its mod tiles are never named. With `ctx.tileset`, a tile the loaded table has (`tilesetHasTile`) is not a mod finding, and
when that table is longer than Remastered's (a mod's) its tiles in Remastered's range are not the
Remastered info either. Why the whole group although bit 15 is the game's creep flag: of ~600 non-mod maps on this machine (fixtures, the 1.16 install's ladder folders, the
user's Remastered maps folder) only our probe `Audit/R2 creep flag.scx` sets bit 15; 291 of
Cosmonarchy's 404 maps do, and 191 of those have every bit-15 tile's eleven-bit group inside the
1.16 table, so no per-map "is it a creep flag" rule separates them. A creep-flagged probe gets
both the creep info and the mod warn; accepted. `tileGroupOf` keeps its mask, but the drawing asks the whole group
too and hatches what the table lacks (`viewport-ui.md`), so that probe's flagged tiles are hatched over the game's
files.
`tests/validate.test.ts` "terrain made for a mod".

Check Map follows the game (evidence `~/github/scm-sim-reader/editor-audit/`):
- `formats/chk/game.ts` holds the game's reads per revision (`gameReadSections`), its length rules
  (`gameSizeRule`/`gameAcceptsSize`) and the VCOD hash (`vcodPasses`); `tests/check-map-game.test.ts`
  holds it equal to `scripts/lib/chk-game.mjs` (the docs' table). Add a fact in both or the test fails.
- Every copy of a section a read takes, not dirty (a dirty one is re-encoded right), is judged:
  list → error "Invalid Scenario", melee → error, UMS → error with triggers / warn without,
  briefing → warn.
- "ums" in validate = the map has triggers. Melee vs UMS decides: start-location level (melee
  warn, UMS info; one finding for the humans without one and one for the computers, the
  players as `numberRanges`, so a new map has 1 warning where it had 8 errors; the single-player
  wording is kept for one. A human without one was an error until 2026-12-01: the user's call
  that it is a warning, since the game loads the file, nothing is lost, and "melee" is a guess
  from the map having no triggers; `map check --strict` still fails on it), which units the game drops (UNIT loader steps 2–4: slot types 1–7,
  User Selectable keeps only units.dat group flag 0x80, melee keeps P12 176–178/188/89/90/93–96).
- `ValidateContext.units` / `.tileset` (the dialog passes `useUnitAssets` + `peekTileset`; the plugin
  API too): without both the unwalkable-ground rule is skipped (no flyer flag without units.dat).
- `serializeScenario` replaces every VCOD copy with StarEdit's when any copy fails `vcodPasses` for
  the current OWNR/SIDE (a failing VCOD = map does not load).
- `parseScenario` marks MRGN dirty when a copy is not `locationSlots(ver) × 20` bytes (C3).
- Defeat: a human "can lose" also through another in-game slot's Victory, Draw or a flag-0x02 trigger
  (LOOP L7.4). Wait slot: any non-hyper trigger with a Wait (or a Transmission for a human) of a
  hyper player; above-and-not-preserved is the one harmless case.
- Placement puts mineral fields and geysers on Player 12 (`ghostAt`), as StarEdit does.

### Compare Maps (`src/editor/compare.ts`, `hooks/useCompare.ts`, `dialogs/CompareDialog.tsx`, `viewport/paint/changes.ts`)

Tools ▸ Compare Maps… and View ▸ Differences: the map in front held against another, marked on the map.

- **One comparison, two front ends.** `compare.ts` is the pure half of `scmjs map diff --picture` moved out of
  `cli/src/diffpicture.ts` (`diffChanges`, `unitChanges`, `locationChanges`, `unitKey`, `locationText`) plus
  `changedPlaces` (changed tiles flood-filled into boxes, 8-connected, largest first — `fairness.ts`'s places, per
  tile). The CLI imports it back, so the picture in a review and the editor's marks cannot disagree, and
  `tests/cli-diffpicture.test.ts` stays its test. Because the CLI may take from `src/` only what `@scm-js/core`
  exports (`tests/core.test.ts`), the names are in the core entry and in `docs/core.md`'s table: **they are public
  API now and stay** (`core.md`). `TILE` became `TILE_KIND` and the types `UnitChange` / `LocationChange` became `UnitDifference` /
  `LocationDifference` for that surface (`editor/units.ts` and `editor/locations.ts` already export those names); `diffpicture.ts` keeps the old names as
  aliases for its own callers.
- **Direction**: `diffChanges(base, front)` — the other map is the older one, so what only the front map has is
  "added". The dialog says so; there is no swap button.
- **`compareBaseAtom`** (`documentAtoms.ts`) is `{ name, scenario } | null`, a per-document register (in `REGISTERS`,
  field `compare`, optional on `ParkedDocument` so records made by tests and older callers need not name it). It
  holds **the other map's own `Scenario` object**, not a copy: nothing is cloned to compare with an open tab, and the
  marks follow edits on either side (the front map's revisions are bumped on every switch, which is what re-runs the
  memo). The dialog and the parked records match the other map by that object, so when the other map is read again
  into a new one (a plugin's section edit, a linked command, a shared map's whole-map change, the undo of one),
  `followReplacedMap` in `installRegisters` moves every parked base to it; every new `Scenario` object for an open map
  passes there. Closing the other map leaves the object alive and compared with, under the name it had; the dialog
  shows that as a "kept" option. "This map as it is now" is the one clone, `scenarioCopy` (`structuredClone`). **Not
  `parseScenario(serializeScenario(scn))`**, the idiom `sync.ts` uses: a save writes `?` for what the encoding cannot
  hold and a read guesses the encoding again, so the copy's location names could differ from the map's with nothing
  changed. A `replace` of the map in front keeps its own base; a map arriving starts with none. Not persisted, not in
  recovery copies.
- **`useCompare(enabled)`** recomputes on the terrain, units and locations revisions. Measured cost is one pass over
  the tiles and a `JSON.stringify` per unit on both sides; it runs only while View ▸ Differences is on or the dialog
  is open. Two tilesets: `sameTileset` false, the ground is neither drawn nor listed (ids of two tilesets mean nothing
  to each other; the CLI draws side by side for the same reason).
- **Drawing** (`paint/changes.ts`) is two passes straight onto the canvas, not into the cached ground layer:
  `drawChangedGround` before the grid (visible tiles only), `drawChangedObjects` after the start locations and
  before the fog. The colours are `diffpicture.ts`'s. A mark is at least 7 px so a marine shows with the whole map in
  view. Tiles only the base has (it is larger) lie off the map and are not drawn; tiles only the front map has get a
  pale wash.
- **`changes` is a `ViewFlags` field**, a session tick like `asymmetry` (not one of the five remembered,
  `tests/view-memory.test.ts`), and not in `READ_BY_VIEWS`, so a plugin's view does not offer it. The menu item is
  off and unticked while the map in front has no base, so a tick with no marks cannot read as "no differences".
- **Not compared**: sprites, doodad records (a doodad shows as its MTXM tiles), fog, triggers, strings, settings.
  `cli/src/diff.ts#diffMaps` has the text half of those, with the CLI's own translator; bringing it into the dialog
  means moving it under `src/editor/` and exporting it from core the same way.

