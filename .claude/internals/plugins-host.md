# The plugin host and the API surface

### Plugins (`src/plugins/`, `src/atoms/pluginAtoms.ts`, `plugins/*/`)

`docs/plugins.md` is the guide for plugin users and authors (installing, trust, the API tour, and a
"Plugins to read" table pointing at each repository); the host side is `docs/development.md#the-plugin-host`.
`github.com/scm-js/plugin-hello-world` (in the registry, not a default) is the example plugin the guide,
the README and the docs site's home page send a new author to copy; keep it building against the contract.
Keep the tour in step with `src/plugins/api.ts`,
which is the contract (types only, `PLUGIN_API_VERSION` bumps on an incompatible change). A plugin
is `activate(api)` in a `plugin.ts`/`.js` next to a `plugin.json`; `host/pluginApi.ts#createPluginApi` builds
its `PluginApi` over the Jotai store — no React, no atoms exposed — and a `Contributions` bag every
`add`/`on` lands in so `deactivatePlugin` sweeps everything back whatever the plugin returned.
**`src/plugins/host.ts` is re-exports only**; the host is `src/plugins/host/`, one module per area: `shared.ts`
(the store type, `Contributions`, `assertWritable`, `sealed`), `transaction.ts`, `update.ts`, one file per API group
(`document`, `sections`, `triggers`, `query`, `view`, `surfaces`, `mapView`, `data`, `commands`, `clipboard`, `events`,
`settings`, `palette`, `terrain`, `names`, `own`, `ui`), `instrument.ts`, `lifecycle.ts` (activation, describing,
deactivation) and `installs.ts` / `installList.ts`. `createPluginApi` only assembles the groups, in a fixed order —
the key order of `api` — and each group is a function of `(store, info, bag)`. Module state has one owner each
(`actives` and `describing` in `lifecycle.ts`, `switchesWatched` in `mapView.ts`). `api.ui`'s own helpers (`confirm`,
`alert`, `prompt`, `progress`) call through the `ui` object itself, which is the one `instrument` wraps, so the verbose
log still shows the calls beneath them. Code outside `src/plugins/` imports from `host.ts` only.
`api.document.edit(label, tx => …)` is `runTransaction`: an `EditTransaction` whose operations
**apply as they are called** (later ones see earlier ones) and accumulate change lists in `applyEntry`
order (terrain through `Stroke`, so a cell written twice is one change), then one `HistoryEntry` goes
to `commitTerrainAtom` — the stranded-doodad / stranded-unit pass pulled out of `useTerrainTools`
(which calls the same atom) — so a plugin edit undoes, dirties and repaints exactly like a stroke.
Anything that needs the graphics (`stampTerrain`, `fillFlat`, `paintIsom`, `placeDoodad`) degrades
to a `notes` entry and `0` without them, never throws. `terrain.diamondsIn(rect)` is inclusive of the
far edges so a whole-map rect covers the last lattice column and row.
The API is **promise-first**: everything asynchronous returns a `Promise` (a dismissal resolves
`null` / `false` rather than rejecting), `activate` and a dialog button's `run` may be `async`, and
the callbacks that remain are subscriptions — events, DOM handlers, `mount`, a map tool's or
overlay's hooks — each returning a `Disposable` or a cleanup function. The **one** exception is a
transaction's builder: `edit` / `update` commit when `build` returns, so an `async` one would commit
what ran before its first `await` and let the rest mutate the map outside the entry. `Sync<T>` in
`api.ts` (a conditional type resolving to a sentence when `T` is a promise) makes TypeScript refuse
it, and `host/shared.ts#checkSyncBuilder` catches it at runtime for a plain-JavaScript plugin — a `notes`
entry and a `console.error`, not a throw. **A transaction is closed when its builder returns**:
`host/shared.ts#sealed` wraps every function on the `tx` (and the nested function groups of an update's)
so a handle kept past the return, or the half of an async builder after its first await, throws
instead of writing to the scenario outside the entry, with nothing recording it. **A builder that throws is rolled back** in `runTransaction`: the change lists it
accumulated are the inverse, `documentAtoms.ts#rollbackEntryAtom` applies them backwards and
repaints without touching the history or the modified flag, and the error is rethrown. `runUpdate`
has no change lists, so on a throw it commits the sections touched (the map reads as modified, the
chrome re-reads, and the commit's tables diff makes it one undo entry — `clipboard.md`, "Dialog
undo") and rethrows; leaving a renamed map under an unmodified title bar was the
alternative. `Contributions.disposed` is the terminal state of a deactivation: `add` after it takes
the contribution straight back with a `console.warn`, and `createPluginApi`'s `gone()` makes every
document write (`edit`, `update`, `open`, `create`, `save`, `saveAs`, `close`, `resize`,
`changeTileset`, `extras.set` / `remove`, and `sectionsApi`'s writes through its `alive` argument)
refuse with a `console.error`, so a fetch landing after the user turned the plugin off cannot register
menu items or edit the map through the old API object. `loadPlugin` takes `{ accept }` and
`loadAndRun` passes `checkApiVersion`, so an incompatible manifest is refused *between* reading it
and importing the module: the plugin's top-level code never runs. `services.watch` compares the
registration key, not the object, so re-providing the same object under a new version notifies.
`tests/plugins.test.ts` pins each. `ProgressHandle` carries `signal` beside `cancelled()`.
`api.document.open(file)` is File ▸ Open without React: `host/document.ts#openDocument` builds a `File` and
runs `services/documentActions.ts#openFileInto` (what the hook's `openFile` calls), or, when
`needsCloseConfirm(store)` says the map is modified and Preferences ask, parks an "open"
`PendingAction` in the Close Scenario dialog: `runPending` answers through its `done` callback, and a
dismissal (Cancel, Escape, the ×) is seen from `dialogStackAtom` — the entry leaves without `taken`,
which `proceed` sets before closing (an unmount effect ran once at mount under React's dev double-mount). `document.export()` is `writeMapBytes` with the archive extras as a `File`,
`ui.testTarget(spec)` (`pluginTestTargetsAtom`, one per plugin like a Preferences page) is a place
besides StarCraft Test Map can send the map — `editor-operations.md`, "Test targets"; scm-sim's Test in Browser is the one
user, and declares the call itself (`src/target.ts`) so it builds against an older types package and falls back to its
own Tools item on an older editor.
`document.test(bytes, fileName, { launch })` (for TrigScript's Build & Test) is `services/testMap.ts#writeTestFile` — `runTestMap`'s
body over given bytes, `noDownload` so a browser with no test folder answers null rather than downloading a copy the plugin already
saved — `document.renderImage()` is `exportMapImage` (null without the tileset or a canvas), and
`document.extras` reads and writes `archiveExtrasAtom` (setting marks the map modified) so a plugin
can keep a file of its own in the archive. `document.archive` (2026-11-19, for Repair) counts and drops the
`archiveStoredAtom` members no name reaches (`unreachableStored` / `withoutUnreachable` against
`referencedMembers` of the scenario now); `asOpened` leaves `mapModifiedAtom` alone, and `undo` restores only
while the same document is in front and the atom still holds what the drop set. `MenuItemSpec.icon` (`"plugin"` resolves to the manifest
icon at `menu.add`, so `PluginMenuItem.icon` is always a `PluginIcon`) draws through `PluginIconView`
in the item's indicator slot, and `after` makes `withPluginItems` splice the item under the named
built-in instead of appending after a separator.

`api.ui.pickArea` / `pickTile` / `pickObject` (`host/surfaces.ts#pickOnMap`) put one `MapPickRequest` in
`mapPickAtom` (`pluginAtoms.ts`); `MapViewport` serves it ahead of every layer (crosshair, teal
marquee, HUD chip with the prompt) and calls its `finish` on mouse-up — for `"object"` on
mouse-down with the unit or location under the pointer (`pickHoverRef`, resolved on every move
with `unitAt` / `locationAt` and drawn as a teal outline with the name; a click on nothing keeps
picking; `kinds` narrows it); `finish` clears the atom and is guarded so the
host's other exits (scenario change, `Contributions` dispose, a newer pick) and `cancelMapPickAtom`
(Esc in `useHotkeys`, right-click in the viewport) all resolve the promise exactly once. A modal
dialog covers the map, so a plugin closes its dialog, picks, and reopens. `images.ts` is
`ui.loadImage` (Blob / `data:` / `http(s)` with a CORS `<img>` fallback), `ui.readClipboardImage`
and `transferOf`, which `PluginDialog` feeds to `DialogSpec.onPaste` (document-level listener
while the dialog is topmost; a paste into the plugin's own text field is left alone unless it
carries files) and `onDrop`. `DialogHandle.setTitle` goes through a title box in the dialog payload.
`PLUGIN_API_VERSION` is 1 and stays there while the only plugins are the scm-js organisation's own
(they move with the editor); a manifest's `api` is the version the plugin *needs*. Do not bump it
for additions.

`api.ui.mapTool` (`host/surfaces.ts#startMapTool`) is the pointer-owning mode a plugin with a drawing tool
needs: one `MapToolRequest` in `mapToolAtom`, served by `MapViewport` after a pick and ahead of
every layer — `onDown` captures and forwards `MapPointer`s (map px, tile, `inMap`, `down`,
modifiers; clamped to the map while held), `onLeave` sends one `inMap: false` move, the layer's
hover ghost and "placing" HUD chips are hidden while `tooling`, the surface takes the spec's
cursor, and the spec's `draw(ctx, view)` runs at the end of the paint pass (`MapView`: `x(px)` /
`y(py)` to canvas pixels, `tilePx`, `zoom`, `visible`); `mapToolRevisionAtom` is `redraw()`.
`cancelMapToolAtom` (Esc in `useHotkeys`, right-click in the viewport) asks the spec's `onCancel`
first and finishes only when it does not keep the tool; `finish(reason)` is guarded like a pick's,
clears the atom and tells `onStop` once (`stopped` / `cancelled` / `document` / `replaced` /
`disabled`). `api.ui.overlay` (`host/surfaces.ts#registerOverlay`) is the passive counterpart: a `PluginOverlayEntry` in
`pluginOverlaysAtom` that `MapViewport` draws at the spec's slot (`above`: after the grid, after the
objects, or after the hover ghost but before a map tool's drawing) while `visible`, and whose
`onHover` its `onMove` / `onLeave` feed a `MapPointer` (or null) on every layer and during a tool —
it never owns the pointer. The View menu (after the built-in overlay flags) and the Layers panel
(an *Overlays* group with eyes) list the entries; every visibility write, theirs and the handle's,
goes through `setOverlayVisibleAtom` so `onToggle` fires once per change and
`overlayVisibilityMemory` remembers the user's choice per plugin and name for the session
(`registerOverlay` reads it before the spec's `visible`). `pluginOverlayRevisionAtom` is `redraw()`;
`remove()` and the `Contributions` sweep drop the entry; `pluginOverlaysAtom` is part of the
`"view"` event.
`api.ui.panel` is a floating, non-modal frame over the map (`pluginPanelsAtom`,
`components/panels/PluginPanels.tsx` rendered inside the viewport: draggable title strip,
positions kept per plugin + title for the session, opens top-right; `PanelSpec.height` and
`resizable` — a corner grip, sizes kept like positions, the body a flex column so the plugin's root
can fill it — exist for a plugin that keeps an editor beside the map, TrigScript being the case;
`maximizable` (for Aftermath's Analysis window) adds a head button + title double-click that
toggles `.plugin-panel.maximized` (`inset: 6px` in the viewport, z 7, no drag, no grip); the state is a
`MaximizedBox` on the entry, which `PanelHandle.maximize` / `isMaximized` drive and the frame listens to;
position and size are left as they were, so restoring lands where the panel was.
`widgets.tabs` (the chrome's Radix `.tabs`/`.tab[data-state]` classes rebuilt in DOM, panels mounted lazily and
kept, arrow keys; no per-tab cleanup — watching for the root leaving the page would mean a page-wide
MutationObserver) and `widgets.segmented` (the palette's `.seg` of `.btn.sm`, `is-active` on the one picked). `widgets.fold`'s head
draws a CSS chevron (`.fold-head::before`, rotated by `[open]`) so a fold reads as something that opens — style
only, so a plugin's folds get it without an update; `flush` on
both specs drops the body's padding and `DialogSpec.buttons: []` drops the footer (`footer={null}`, so
`setBusy`'s label and a `slot` have nowhere to show), which is what TrigScript's VS Code-style
workspace mounts into. Note for anything else that draws its own key handling inside a dialog:
`useHotkeys` returns early while any dialog is open — after F1 — so Ctrl+S does not save from inside
one; TrigScript takes both keys itself on the capture phase) — hotkeys keep working since
it is not in the dialog stack. `PanelSpec.dock: "right"` puts the same entry in the right dock
instead (`DockedPluginPanels` in the same file, rendered by `Docks.tsx` after Properties as a
`.panel.plugin-docked` with the built-in panel head; `App.tsx`'s `rightVisible` counts them, so
the dock stays up with every built-in panel hidden; `grow` gives it the spare height). The other
"built-in feel" surfaces: `api.ui.statusItem` (`pluginStatusItemsAtom`,
`host/surfaces.ts#addStatusItem`; `StatusBar.tsx` renders the cells after the message with the plugin
icon or a `.status-spinner` while `busy`), `api.ui.preferencesPage` (`pluginPreferencesPagesAtom`,
one entry per plugin — a second registration replaces the first; `PreferencesDialog.tsx` lists
each under Plugins in its nav as `plugin:<id>`, by name (`pluginPagesInOrder`) rather than in
the order the plugins loaded, and renders `PluginPreferencesPage`, a state-held
host `div` the spec `mount`s into; a visited page stays mounted hidden until the dialog closes so
`apply` on OK/Apply sees what the user changed, `reset` goes to the page showing on Reset this
page and to every visited page on Reset everything (never to an unvisited one); counted as
`preferences` in `Contributions.counts`), `api.ui.dialogSlot` (`pluginDialogSlotsAtom`; a
dialog opts in by passing `slot={{ dialog, fields, payload }}` to `DialogFrame`, which renders
`components/ui/DialogSlots.tsx` at the left of the footer — one `<span>` per registration,
`mount`ed with a `DialogSlotHost` whose `fields` read the dialog's working copy live through a
ref; `SlottedDialogId` in `api.ts` is the list of dialogs that pass it and the fields each lends,
keep it in step when adding one (the Trigger Editor and Mission Briefing lend `selected` — the row, through a
`SelectionHandle` ref `TriggerListEditor` fills — and a read-only `modified`, since a slot's `close()` is Cancel and
would drop unapplied edits; for Trigger Map); `DialogSlotId` widens it to any string because a plugin dialog can
offer a slot of its own — `DialogSpec.slot = { id, payload, fields }`, passed through by
`PluginDialog` to the same `DialogFrame` prop — which is how the TrigEdit plugin's Text Trigger
Editor keeps the scmjs.dev buttons under `"trigedit.text"`) and `api.view.flash` (`host/view.ts#flashOnMap` resolves the target
to boxes in map pixels *at call time* onto `viewFlashesAtom`; `MapViewport` paints them after
the `"everything"` overlays, gold for `change` and teal for `attention`, and an effect repaints
every frame while any is live, sweeping the list when the last expires). All additive;
`PLUGIN_API_VERSION` stays 1. `api.palette` reads and sets the object palettes' picks
(`activeUnitAtom`, `unitOwnerAtom`, the sprite and doodad atoms, `fogPlayersAtom` / `fogModeAtom`)
and answers names, groups, `unitSize` (placement box) and `doodadInfo`; the `"palette"` event
covers those atoms plus the terrain brush. `tx.placeUnit` snaps through `snapPlacement` with the
palette's snap option, `tx.canPlaceUnit` is `checkPlacement` with `placementOptionsAtom`,
`tx.placeSprite` is make + add + `clampSprite`.
`palette.addPlacementRule` adds a data set's own rule, asked after the built-in checks by every placement
check (ghost, drop, move, `canPlaceUnit`, `query.placement`); a refusal's `reason` wins over
`placementReason` in `useUnitTools#describeProblem`, the ghost and the drag. A rule can only refuse (the loop runs
after the built-in checks returned nothing), is asked with both checks off too (it gets `options` and is expected to
stand down itself, since `describeProblem` names the check of its `problem` as the one to untick), and is asked for
every type, 214 included (`placeStartLocations`). Paste, `tx.placeUnit` / `addUnits`, `strandedUnits` and Check Map
never call `checkPlacement`, so no rule is asked there. The context is the live `Scenario` and `Tileset`, typed `ReadonlyScenario` / `DeepReadonly<Tileset>`
(a type import from `plugins/api.ts` into `editor/placement.ts`, allowed since types are exempt from the layering). A rule that calls `query.placement` recurses until the stack overflows, which the `try` around
each rule turns into "no objection". The host wraps every plugin's rule in `palette.ts#guardedPlacementRule`, which
logs the first throw under the plugin's name (`logError`, so it counts as a plugin error) and none after it: the ghost
asks on every pointer move. The `try` in `checkPlacement` stays as the backstop for a rule registered without the host.
Its disposer goes in the plugin's bag. #331 also added `palette.setDataSetGroups` (one global grouping, not tied to a
data set: every mod's own types start at 228, so a grouping made for one mod relabelled the next); it was taken out
before a release in favour of `DataSetRace.units` through `gameData.setRaces`, which is kept per data set id (see
`units.md`).

A plugin writes to the map in exactly the three ways the editor itself does, and the API names
them: `document.edit` (terrain and objects, one `HistoryEntry`), **`document.update`**
(`host/update.ts#runUpdate` — the tables and settings every dialog's OK writes: `tx.triggers` /
`tx.briefing` over `editor/triggers.ts`, `tx.strings` (`internString` / `setString` /
`applyStrings`), `tx.switches`, `tx.properties`; operations apply as they are called, exactly as
`runTransaction`'s do — which is what keeps a working-copy ordering hazard, switch names interning
while a copy of the string table is held, from arising — and the commit runs *both*
`commitTriggersAtom` and `commitSettingsAtom` (the first records the update's one history entry
under its label, with `extrasBefore` for `tx.sounds`) and re-syncs `mapNameAtom` / `mapDescriptionAtom`;
`UpdateResult.sections` is the sections actually touched, so `changed` is false on a no-op), and
`document.sections` (raw bytes, re-parse, history dropped). `document.update` also carries the Scenario menu's
dialogs — `tx.players` / `tx.forces` (OWNR+IOWN, SIDE, COLR, CRGB, FORC), `tx.unitTypes` (UNIS/UNIx + PUNI),
`tx.upgrades`, `tx.techs`, `tx.sounds` (WAV + archive members), `tx.setVersion` — as *views* and *patches* in
`editor/settings.ts` (`playerSlotViews` / `patchPlayer`, `unitTypeView` / `patchUnitType`, …: effective numbers with
the dat defaults filled in, hit points in whole points, a patch answers with the sections it changed so `runUpdate`'s
`tracked` can report them even on a fresh map where everything is already dirty), and `api.settings` reads the same
views without a transaction; `document.resize` is `resizeDocumentAtom` (one `whole` undo step; history dropped on a shared map). Around them: `api.triggers`
(read TRIG/MBRF plus `triggerDefs.ts`, the text printer/parser and the `newTrigger` /
`isPreserved` helpers — everything a trigger editor needs that is not a write), `api.query`
(hit-testing through the layers' own functions, `validateScenario`, `mapStatistics`,
`findInScenario`, `stringUsages`), `api.view` (`zoomAtom`, `viewportRectAtom`, `centerViewOnAtom`,
`viewFlagsAtom`, and `goTo` taking the same shape `Issue.target` carries, so a linter can scroll to
what it found; `reveal` is the shortest move that shows a rect, worked out in `host/view.ts` against
`viewportRectAtom` and `ZOOM_STEPS` — with `fit` the zoom is set first and the target origin is
measured from the centre, because `MapViewport`'s zoom layout-effect keeps the centre — and posted
as a `ViewCenterRequest` with `animate` and `done`; `MapViewport` glides there in its own rAF
loop, eased, 220–600 ms by distance, and gives up with `done(false)` the moment the scroll
position is not where its last frame left it, which is how a wheel, a scrollbar drag or a
minimap click wins without a listener. `done(true)` is deferred two frames past the paint that
moved `viewportRectAtom`, so a plugin can take any `"view"` event *after* the promise settles as
the user's — the scmjs.dev assistant's following rests on exactly that), `api.data` (the decoded `.dat` tables off `peekUnitAssets`), **`api.consts`**
(the numbers a record is *written* in: `TILE_PX`, the special unit ids and default resource amounts
from `editor/units.ts`, the `UnitValid` / `UnitUsed` / `UnitState` / `UnitRelation` / `SpriteFlag`
/ `Elevation` bit masks and `ANYWHERE_INDEX` from `sections/objects.ts`, and `consts.triggers` —
every enumeration in `sections/triggers.ts` (`ConditionType`, `ActionType`, `BriefingActionType`,
`PlayerGroup`, the enumerated arguments, the three flag words) plus `DEATHS_TABLE_ADDRESS`, keyed by
`ArgDef.kind` so `api.consts.triggers[arg.kind]` resolves an argument's values; `api.ts` names their
types as `typeof ConditionType` rather than respelling the literals, so the bundle cannot drift from
the codec. All handed over by identity —
`tests/plugins.test.ts` pins that they are the editor's own objects and not a second copy. They are on
`api` rather than in `@scm-js/plugin-api` because that package is types only: `import type` is erased
before the loader sees the specifier, which is what lets a plugin depend on a package at all, so a
*value* imported from it type-checks and is then undefined. Anything a plugin needs at run time has to
arrive on `api`), `api.graphics`
(`plugins/graphics.ts`: the viewport's own sprite and atlas caches, plus `renderRect`, which is why
`MapImageOptions` has a `rect` — `renderMapImage` clamps its terrain loop to it and translates the
context, everything else already drew in map coordinates) and `api.commands`
(`pluginCommandsAtom`; ids are namespaced under the plugin unless they carry a dot, and
`menu.add` / `contextMenu.add` / `hotkeys.add` take `command` in place of `run`). A context item's
`visible` / `label` / `enabled` run when the menu **opens**, not on every hover: Radix owns the menu's open
state, so the rows are a component inside the menu's content (`viewport/ViewportMenu.tsx`, mounted only
while the menu is open) and `pluginContextRows` runs only
then, after `onContextMenu` has recorded the tile and pixel (`menuTarget`). Rows built on every
render see the *previous* render's context — null on a fresh map — so any item whose `visible` looks at
`ctx.point` never shows (found by Magenta's right-click starters).
The `"document"` event carries a `DocumentEvent { reason, fileName, id }` (`host/events.ts#documentEvent` over
`documentChangeAtom`, which `loadDocumentAtom` — `reason` on `LoadedDocument`, `"open"` by default, `"new"`
from File ▸ New, `"replace"` from `replaceScenarioAtom`, `"switch"` from `activateDocumentAtom` and from
`closeDocumentAtom` when another map takes the front — and `closeDocumentAtom` write; `id` is
`activeDocumentIdAtom`, null for a scenario a test set directly). Several maps (see
`viewport-ui.md`): `api.document` has `id()`, `list()` (`documentTabsAtom` copied), `activate(id)`
(synchronous — nothing is read), `open(file, fileName?, { into })`, `into` on `create`'s options and
`close(id?)`, all over `services/documentActions.ts` (`activateDocumentIn`, `closeDocumentIn`, `openTarget`);
the API talks about documents, never tabs, so the strip is the chrome's business and has no UI
surface. Plugins that keep per-map state key it on `id`; Repair resets on any reason but `"open"`, so a
switch drops its *Restore original* for the map that went behind (a plugin-side improvement, not a
host bug). The other events carry nothing. Events are notifications in activation order and never intercept; a listener that rewrites
the map raises a fresh `"replace"` for the rest — there is deliberately no plugin ordering.
`api.document.sections` also has `trailing()`, `required()`, `defaults(name)` and `rebuild(names?)`
(`editor/sections.ts#defaultSectionBytes` / `rebuildSections` / `requiredSectionNames`), and
`EditTransaction` has `rebuildIsom()`; `api.terrain.checkIsom()` awaits the tileset.
`replaceFile(bytes, { asOpened: true })` (for Repair's on-open pass) installs through
`replaceScenarioAtom(scn, { asOpened })`, which then leaves `mapModifiedAtom` false: the bytes count
as the reading of the opened file, so the close guard does not ask and Save still writes them (the
re-parsed scenario's raw bytes are the base). Everything else about a raw edit is unchanged — the
history is dropped, `"replace"` fires and `syncTapAtom` still sees it. Only `replaceFile` takes the
option; a plugin whose repair also goes through the model (`rebuild`, `tx.rebuildIsom`) settles it with
one more `replaceFile(sections.file(), { asOpened: true })`. It hides a change from the user if used
after they edited — the doc comment says to use it only right after `"open"`; there is no host check.
`api.ui` also has `confirm` / `alert` / `prompt` / `progress` (`plugins/prompts.ts`, built on the
plugin dialog and panel — a promise settled from `mount`'s cleanup, since a dismissal presses no
button) and `el` / `widgets` (`plugins/widgets.ts`: plain DOM in the editor's own classes, so a
plugin's dialog looks like a built-in one). The widgets carry the waiting kit — `spinner`,
`progressBar`, `statusLine`, `skeleton`, `busy`, `button().setBusy`, and `DialogHandle.setBusy`
(a `BusyBox` beside the `TitleBox`, so the footer shows a ring and disables its buttons) — whose
styles are the Waiting block at the end of `styles/ui.css`; the reduced-motion rules are there,
so nothing animates in JavaScript. `ui.progress` is a panel over the *map*, for
work that runs while the user carries on editing, which a modal dialog covers. All of it is additive — `PLUGIN_API_VERSION` stays 1 —
and a plugin repository picks the addition up with `npm update @scm-js/plugin-api`.
Every plugin uses the kit rather than drawing its own ring, bar, veil and skeleton with a
scoped `@keyframes` and its own reduced-motion rule. Two things in it are the plugins' asks: `statusLine.cancel(stop, label)`
takes the button's word (the AI assistant's is *Stop*, since Cancel in a dialog means leaving
it) and `statusLine.set` takes a `Node` in place of the text (a failure line that carries
a link to the settings that would fix it). scmscx.com is the worked example for the kit;
the scmjs.dev plugin's `Runner` (`ai/ui.ts` there) is a status line with an elapsed clock and a
reasoning fold around it. `base.css` has `[hidden] { display: none !important }`
because `.btn` is `inline-flex`, an author rule that beats the browser's own
`[hidden]`: without it the status line's Cancel — and every plugin button hidden with
`el.hidden = true`, which is what plain DOM reaches for — stays on screen after the
work ends. Nothing here tests the widgets' DOM: the test environment is node, and a
DOM test runner is a dependency the repository does not carry.
For a plugin keeping clips of its own (Stamp Library):
`clipboard.capture(source?, { parts? })` (`host/clipboard.ts#clipboardApi`'s `take` with a parts override, not
stored), `EditTransaction.paste(clip, tx, ty, { parts?, mode? })` (`pasteClip` run inside
`runTransaction` — it applies as it builds, so the op only folds its `HistoryEdit` lists into the
transaction's `Stroke`s and arrays and moves `serial` past `nextSerial(scn)`; defaults are every part
and `"merge"`, unlike `clipboard.paste`, which reads the palette's ticks) and
`graphics.renderClip(clip, { pixelsPerTile?, parts? })` (`graphics.ts#renderClip`, the viewport's
paste-ghost pass reproduced over the clip's own era's `peekTileset`, null when those graphics are not
in memory — the open map's are — so a plugin never gets another tileset's tiles drawn as this one's).
`StorageApi.set` returns a boolean (false on a quota refusal) — additive for a caller that ignored
`void`. `tests/plugins.test.ts` "tx.paste stamps a clip…" pins all four.
`graphics.icon(kind, id, { look })` / `requestIcons()` and `ui.tooltip(target, content, options)`
are for Aftermath's tooltips. **Icons** are the command card's (`unit\cmdbtns\cmdicons.grp`,
386 frames in a 36 × 34 box): a unit type's frame is its id (0–227), an upgrade's or technology's is the
`icon` column of its `.dat`. The sheet's pixels are 0–15 and `ticon.pcx` (96 × 1) is six looks
of 16 palette indices — normal yellow, disabled grey, selected white, then a second yellow, a blue and a
grey nothing here offers. The colours are painted through `tileset/badlands.wpe`, fetched on its own:
all eight palettes agree on every index the first three looks name (checked), so an icon does not follow
the open map's tileset and needs none. Unused places hold a picture of the word BLANK, always 30 × 14 at
(0, 0), which `icons.ts#isBlank` recognises; an unused upgrade or technology names frame 0 (the Marine),
treated as none. Canvases go in `graphics.ts#composed` under `icon|look|frame` (by frame, since an
upgrade and a technology often share one), cleared with the data set. `requestIcons` also fetches the
unit tables when they are not in, and `load.ts#announceArrival` fires `onImageLoaded` when they land,
because an upgrade's frame is unknown without them. A copy extracted without
`cmdicons.grp` (an older extraction) gives null for every icon — plugins fall back to names. **Tooltips**
(`plugins/tooltip.ts`) are plain DOM, not the chrome's Radix ones (a plugin's element is not in that
tree): one `div.tooltip.plugin-tooltip` on `document.body`, `position: fixed`, placed 14/18 px from the
pointer and flipped/clamped to the window. Text content waits 500 ms like the chrome's and closes on a
press; function content is asked on every pointer move with `offsetX/Y` and `pressed`, waits 0 ms and
stays through a drag (a chart's read-out while seeking). Removing the target sends no `pointerleave`,
so a 250 ms interval runs only while a tip shows and hides it once `target.isConnected` is false. The
handle is in the plugin's bag. There is no unit test (vitest has no DOM here); it is checked through
Aftermath's timeline in headless Chromium.
The `"commit"` event and `tileset.load(id)` are for Timelapse. `"commit"` is
`commitNoticeAtom` (`documentAtoms.ts`), a fresh `CommitNotice` object per commit so `store.sub` always
fires, written last in every committing path: `commitEditAtom` (reason `"edit"`, which covers strokes,
tools, pastes and `runTransaction` since they all end there), `undoAtom` / `redoAtom` in both branches
(on a shared map the notice describes `other ?? entry`, what the session actually applied, but keeps
`entry.label`), `commitTriggersAtom` / `commitSettingsAtom` (`"tables"`; both take `notice = true`, and
`runUpdate` passes `false` to each and writes one combined notice carrying the update's label, since one
`document.update` is one change), `resizeDocumentAtom` / `changeTilesetAtom` / `replaceScenarioAtom`
through `noticeWholeAtom` (`"whole"`), and `services/sync.ts`'s `drain` after applying other people's ops
(`"remote"`, area null: `SyncCells` knows the grids but not where objects went). `editor/history.ts` holds
the types and `entryArea` / `entryParts`: the area is the bounding box of every listed tile change
(terrain, doodad tiles, fog) and of the tile under each object record's position before and after,
because the history lists are already that — no rescan of the map. ISOM changes are not counted
separately (they always come with tile changes); a created or rebuilt lattice or a created MASK counts as
the whole map. `host/events.ts#commitEvent` adds the document id. `rollbackEntryAtom` sends nothing: nothing
that was announced changed. Opening, closing and switching are deliberately not commits.
`tileset.load(id?)` resolves `TILESETS` index → `TILESET_FILENAMES` and calls `ensureTileset`, which
leaves the map alone and just fills the cache `peekTileset` reads — which is all `renderClip` needed to
draw a clip from another era. `tests/plugins.test.ts` "says what each commit changed and where" pins
the reasons, labels, areas and the one-commit-per-update rule.
`steps` and `fold` (the "Work, step by step" block in `ui.css`) are for step lists such as
the scmjs.dev plugin's (Make Scenario's build stages and the assistant's tool calls): a
`<details>` with a live summary line, an Undo button inside the summary (which needs `preventDefault` or the click
folds the block — `fold.action` carries that) and a tail window (`steps({ tail })` hides all
but the last rows while `running(true)`, in JS rather than `:nth-last-child`, so the number
is an option). The assistant's transcript is the worked example: a `fold` per turn holding a
`steps` list, notes between the rows for the model's words, and a second `fold` for its reasoning.

The contract also has the rest of what the editor itself does — read `api.ts` and
`docs/plugins.md` for the list: `document.save` / `saveAs` / `close` / `changeTileset` (`export`
honours the remembered `SaveOptions`), `tx.replaceTerrain` / `fillArea` / `placeBlend` /
`tilesFromIsom` / `mirror` / `moveUnits` / `placeStartLocations` / `updateSprites` / `moveSprites` /
`updateDoodads` / `restoreAnywhere` / `invertFog` / `copyFog` / `floodFog`, `tx.strings.import`,
`tx.cuwp`, `settings.unitAvailable` / `cuwpSlots`, `query.fogAt` / `strings`
(`placement` answers null without a map), `terrain.floodRegion` / `blendCandidates` / `flatGroupOf` /
`symmetry` / `setSymmetry` / `mirror`, `selection.lockedLayers`, `api.clipboard` (`host/clipboard.ts#clipboardApi`
over `editor/clipboard.ts`, sharing the user's clip), `api.exchange` (`.trg` and the strings text),
`palette.placementOptions` / `doodadPlacement` / `locationSnap` / `fogViewPlayer`, `ui.statusText` /
`toast` / `saveFile` / `ask`, and the `"options"` and `"file"` events. `ui.repaint` bumps
`viewportRepaintAtom` (no event) rather than the terrain revision; `EditResult` is computed after
`commitTerrainAtom` so stranded units and doodads count; a dialog's or panel's disposable leaves the
`Contributions` bag when it closes by itself. `npm run build:plugin-types` is
`scripts/build-plugin-types.mjs`: `dts-bundle-generator` over `src/plugins/api.ts` into a single
`plugin-api/index.d.ts` (128 KB, where the emitted tree was 61 files and 480 KB), a check that the
bundle carries no import at all — `jotai` and `react` above all, but a file the bundler missed is
wrong in the same way — and a `package.json` versioned with the *editor* beside it. Which is why
`EditorLayer` / `TerrainMode` / `ViewFlags` / `Toast` live in `app/view.ts`, `Preferences` in
`app/preferences.ts` and `DialogId` in `components/dialogs/ids.ts`, re-exported by the atoms.

`api.document.create(options)` is File ▸ New without React:
`services/documentActions.ts#newMapInto` (what the hook's `newMap` calls) behind the same
`guardedReplace` gate as `open` — a "new" `PendingAction` carries `done` / `taken` like an "open" one, and the Close
Scenario dialog's `proceed` sets `taken` for both. `NewMapOptions.startLocations` (the dialog's *Place
automatically*, on by default at four players) runs `placeStartLocations` over the scenario *before*
`loadDocumentAtom` installs it: they are part of making the map, so the document is still unmodified and
there is no history entry to undo them from. `tests/new-map.test.ts`. A menu path whose last segment names no submenu makes one for the
plugin (`withPluginItems`: `"Tools/AI"` → an AI submenu at the end of Tools, after a separator; `separator: true`
on an item draws one above it, never doubled); a missing *top* menu still falls back to Plugins. Smaller
conveniences the AI features asked for: `document.history()` peeks at both stacks' labels and depths,
`terrain.terrainAt(tx, ty)` answers a terrain id for any tile (flat group, else the ISOM diamond via
`isom.ts#isomTerrainAt`, which resolves a cliff row to a joined terrain through its soft links), and
`PlacementVerdict.reason` (`placement.ts#placementReason`, shared with the Units layer's status line) says the
problem in words.

`api.document.buildSteps` is the save-time compiler hook — `host/document.ts#addBuildStep` onto
`pluginBuildStepsAtom` (same plugin + id replaces), `builtBy()` over `builtByAtom`, and
`ExportOptions.built`. Everything about what it does to the file is in `saving.md`; the host half is
only the registration.

### The read-only scenario

`document.scenario()`, `EditTransaction.scenario` and `UpdateTransaction.scenario` are typed
`ReadonlyScenario` = `DeepReadonly<Scenario>` (`api.ts`); the host hands out the live object
itself, so this is types only and costs nothing at run time. `ReadonlyTyped` is a *mapped*
type with a `readonly` modifier, not `Omit<…> & { readonly [i: number] }`: `Omit` keeps the typed
array's own writable index signature and the intersection then allows `scn.tiles[0] = 3`.
`ReadonlyTrigger` lives in `sections/triggers.ts` (spelled out, the same shape `DeepReadonly`
gives) because the editor's own read paths take it. So that what a plugin reads can be handed
back, every API parameter that is only read is `readonly` — index lists, `addUnits` /
`addSprites` records, the trigger read helpers, `encodeTrg`, and the list a claim's `locate` /
`describe` / `open` are called with — and the editor functions behind them were widened rather
than cast to (`editor/units.ts`, `sprites.ts`, `doodads.ts`, `locations.ts`, `triggers.ts`,
`triggerRefs.ts`, `formats/triggers/text.ts`, `encodeTriggers`, `cloneTrigger`, `locateClaims`),
so tsc proves none of them writes to its input. The trigger *writes* (`tx.triggers.set` / `add` /
`replace`) still take mutable records: they keep what they are given.
`src/plugins/api.typecheck.ts` is the test — `@ts-expect-error` per kind of write, checked by
`npm run build`, imported by nothing. What it does not stop: TypeScript lets a read-only property
be assigned to a mutable one, so `const u: UnitRecord = scn.units[0]; u.x = 5` compiles. Not
additive for a plugin's *type-check* (never its behaviour): a plugin helper typed
`TriggerRecord[]` or `Scenario` that is handed something read from the map needs `readonly` /
`ReadonlyScenario`.

### Map buttons (`ui.mapButton`)

`pluginMapButtonsAtom`, `addMapButton` in `host/surfaces.ts` (a copy of `addStatusItem`'s shape), drawn by
`PluginMapButtons` at the head of `.map-hud` (`viewport/ViewportHud.tsx`) — its own component so a badge
change does not render the viewport. `.map-hud` has `pointer-events: none`; `.hud-btn` turns
it back on for the button only. For the scmjs.dev plugin's shared-map chat: nothing else lets a
plugin put anything clickable on the map itself.

### Scopes (`api.scope()`)

`createPluginApi` again over a child `Contributions(true)` whose `dispose` is itself one entry in the
parent bag: the scope's `dispose()` sweeps the child and removes that entry, the parent's sweep (plugin
off) reaches the child, and a scope made from a disposed bag is born disposed (the parent's `add` takes
it straight back). `gone()` and `Contributions.add`'s warning read `scoped` so the log says "its scope
was disposed" rather than "the plugin was deactivated". The child has the same `PluginInfo`, so storage,
command namespacing and log names are the plugin's; `preferencesPage` is still one per plugin, so a
scope registering one replaces the plugin's own. The API Playground runs each snippet in one. `tests/plugins.test.ts` "takes back a scope's contributions…".

**View-only documents.** `document.open(…, { viewOnly: true | { label } })` opens a
map that refuses every write; `info().viewOnly` / `list()[i].viewOnly` report it. The host side
is `assertWritable(store)` at the top of each writer (see `viewport-ui.md` for the whole design,
the UI gates and the commit-atom backstop). It throws rather than returning a note because the
caller asked for a write that cannot happen; `replaceFile` with `asOpened` is the one write let
through. For Aftermath's replay tabs.

**Bottom dock and file types** (for Aftermath's replay layout). `PanelSpec.dock:
"bottom"` renders through `BottomDockedPluginPanels` (PluginPanels.tsx) in `.map-column`, the
column App wraps around `MapViewport` — panels stack, each with a top-edge drag kept per
plugin+title for the session (`bottomHeights`), clamped to 72 px … 70% of the window.
`ui.fileType({ name, extensions, open })` registers in `pluginFileTypesAtom`; extensions are
normalised (`.rep`), the map's own three and anything already claimed are refused with a
warning (first claim wins). `plugins/fileTypes.ts` `handFilesToPlugins` is the one router:
App's two drop handlers (all claimed files of a drop together, then the first unclaimed one
opens as a map), `useMapFileActions().guard` (Open Recent, desktop open-with) and the Open
dialog's `accept` (which reads maps itself, so it needs the check too); the picker lists
the claimed types after a combined "Everything the editor opens" filter. The desktop's
native Open dialog still filters to maps — replays reach it by drop. Read as a map, a
`.rep` is a bare CHK to the reader and becomes an empty 64×64 map, which is what the router prevents.

**Map views** (for Aftermath's Game view). `ui.mapView({ title, mount })` →
`addMapView` (`host/mapView.ts`): one `div.plugin-map-view-body` made at registration and handed to
`mount` (none in node, so `mount` is not called in tests), an entry on `pluginMapViewsAtom`,
and per-map state in `mapViewStateAtom` (`offered` doc → keys in offer order, `shown` doc →
key; -1 stands for a map with no slot). The rules are the pure steps in
`plugins/mapViews.ts` (`offerMapView`, `showMapView`, `pruneMapViews`), shared by the handle
and the switch; one shown per map by construction, un-offering a shown view shows the map,
`show(false)` only where that view is the shown one. Pruned on `documentsAtom` changes and
on dispose. `PluginMapViews` (in App's `.map-stack` around `MapViewport`) appends each
element to its `.plugin-map-view` slot the first time it is shown and only toggles `hidden`
afterwards: **never reparent the element** — an iframe moved in the DOM reloads, which for
the play page means a gigabyte of engine started again. The views cover the whole stack
(rulers included); the switch is at 26 px / 26 px over it. `MapViewport` stays mounted
underneath, so its keys still act (Aftermath binds its own). `onChange` fires on the front
map's shown state, so a tab switch fires it too. `tests/plugins.test.ts` ("offers and shows a map view…").

**A map view's minimap and the switch keeping the place.** The view owns the minimap while it
is shown. Going through the hidden map instead — Aftermath copying the game's camera into the
hidden `api.view` so the box follows — is sluggish and wrong: a minimap drag goes minimap → hidden
view → "view" event → plugin → iframe → game → camera report → plugin re-centres the hidden view a
frame or two behind the pointer, a 120 ms echo window then drops the next moves, the hidden map
repaints under the iframe each time, and the minimap shows the map file's units over a replay.
So: `MapViewSpec.minimap { draw(ctx, MinimapView), press(x, y) }` (map pixels; `MinimapView`
has `scale` = minimap px per map px, `x()`, `y()`, `size`), `handle.setCamera(MapViewCamera)`
(middle + size, map pixels, kept in `mapViewCamerasAtom` by entry key) and
`handle.redrawMinimap()` (rAF-coalesced bump of `mapViewMinimapRevisionAtom`).
`shownMapViewAtom` (pluginAtoms, derived: front doc's shown entry) drives `MinimapPanel`:
with `spec.minimap` it draws the ground then `draw` and returns (no locations/units/starts/
fog), its box from the view's camera, presses to `press` (none → nothing moves); a view
without `minimap` leaves the minimap to the map. `MapViewport` paints nothing while covered
(`coveredRef` in `scheduleDraw`'s frame and in the animation tick; a pending draw waits and
one is booked on uncover) — so `api.view.visible()` / `viewportRectAtom` stay at the last
paint while a view is shown, which is exactly the map's place for the switch. The switch:
`watchMapViewSwitches` (`host/mapView.ts`, once per store, installed by the first `addMapView`) sees
`mapViewSwitch(before, after)` on the same doc only (a tab switch is not a switch). To a
view: `spec.onShow(look)` with the previous view's camera or `cameraOfMap(viewportRectAtom)`.
To the map: when the view had a camera, `mapLookAt` → `zoomAtom` (the tighter of width/height
ratios, clamped to `ZOOM_RANGE`) + `centerViewOnAtom` in the same tick (the zoom anchor is a
layout effect, the centre effect runs after it with the new `tilePxRef`, as `reveal` does).
Tests: "keeps the place across the switch…", "works out the map's view…".

**A map view's zoom** (the user: the Replay view must follow View ▸ Zoom In/Out, and a
zoomed-out map must carry its zoom over). Setting `zoomAtom` zooms the hidden map, not the
view, so every zoom command goes through `zoomToAtom` (`atoms/zoomAtoms.ts`: "in" | "out" |
"fit" | a level, optional anchor) — ToolBar, MenuBar (incl. the levels radio), useHotkeys
(zoomIn/Out/Actual/Fit); the readouts read `shownZoomAtom`. `MapViewSpec.onZoom(look)` +
`MapViewHandle.wheel(MapViewWheel)`. While `shownMapViewAtom` has `onZoom` **and** a `setCamera`
camera, the zoom is the view's: `zoomOfView` = the tighter of element size / camera size (element
`clientWidth/Height`; in node, or before layout, the hidden viewport's screen size), stepped with
`stepZoom` (tolerant: a view's zoom is seldom a level), `lookAtZoom` keeps the anchor's screen
place, `fitLook` mirrors `zoomToFitAtom`. A view without `onZoom` (or that never said a camera)
leaves zoom to the map. **Pending looks:** Aftermath throttles `setCamera` to 66 ms, so quick
wheel steps would all start from the old scale; `asked` (WeakMap by entry) keeps the last look
and the camera object it was asked from, and a step within 300 ms with that same camera object
goes on from the look. Time-limited on purpose: a view that clamps never reports a new camera, and
without the limit the base would run off to 25% while nothing moved. `handle.wheel` uses
`wheelStep` — the same rule as `MapViewport`'s wheel (Ctrl/⌘, or alone when `view.wheel ===
"zoom"` and no Shift; 40 px a step, a line = 40), shared — with `zoomToCursor` → anchor.
The toolbar's buttons grey only at the editor's own 25%/400%; a view's narrower limits show as a
step that does nothing. Tests: "hands the editor's zoom and the wheel…", "works out a view's
zoom…". The other halves: scm-sim's viewer takes 240–1920 rows (Remastered drawn 1:1 past 960
rows, smoothed: 2:1 backing would be 4× the pixels) and posts `scmjs.view.wheel`, keeping Ctrl
+ the wheel and Ctrl+=/−/0 from the browser's tab zoom; plugin-scm-sim's `onWheel`;
Aftermath's `onZoom` sends `camera(x, y, height)` and remakes Spectate's track at once.

**What else carries over to a map view** (the user: no toolbar control that does nothing in
replay mode, and as much carried over between the modes as makes sense — UX and polish matter).
`atoms/viewModeAtoms.ts` is the one rule for the toolbar, MenuBar, useHotkeys and StatusBar:
`chromeModeAtom` {viewOnly, view, viewFog, viewPointer}; `flagOffered` (a view shown:
grid/locations/locationNames only with `onRepaint`, fog only with `onFog` and `setFog` ≠ null,
hdGraphics always — Aftermath reads it — the rest never); `flagShown` (fog is the view's own, NOT
`viewFlagsAtom.fog`: toggling the game's fog must not hide FOGM on the user's maps);
`toggleFlagAtom` (fog → `spec.onFog`, else the flag; a refused toggle puts `notOnView` on the
status bar); `overlayOffered` (others' overlays only with `onRepaint`, the view's own plugin's
always); `mapInFront`. Toolbar **hides** (groups drop their separator when empty), menus
**grey**, keys **say why**: `MAP_COMMANDS` + `layer.*` + Delete/Escape/arrows wait while a view
is shown (Escape still cancels a pick/tool). View-only hides Save/Undo/Redo/Cut/Paste/brush/
Symmetry/Players/Triggers and shows Edit a Copy; Test stays (it works on the replay's map). API:
`MapViewSpec.onFog`/`onRepaint`, `MapViewHandle.setFog`/`setPointer`/`paintOver`. `paintOver` =
`paint/overView.ts`: a `PaintView` rebuilt from the plugin's `MapView` (sx = −view.x(0), size
from `ctx.canvas` / the transform's `a`), grid → "terrain" overlays → locations (no
selection/hover) → "objects" → "everything"; the calling plugin's overlays are left out (it draws
its own, Aftermath's "Aftermath" overlay is the map's). Why a call and not a host canvas over the
view: the plugin's overlay already redraws on the viewer's own camera messages (no 66 ms
`setCamera` lag) and only the plugin can put the grid under its tooltip/marks. `onRepaint` is
rAF-coalesced on viewFlags, grid size/look, locations revision, overlays (+revision), the switch
and the map in front. `setPointer` writes `cursorPixelAtom`/`cursorTileAtom` only while shown;
StatusBar shows "—" until the view says. Test: "carries the grid, locations, other plugins'
overlays, the fog and the pointer…". MapViewport's own notices (no tileset/unit graphics, terrain
loading) are not rendered while `covered`, and sit below the Map | view switch (`.below-switch`)
while the map offers a view — otherwise they draw over the game and under the switch. A player's
eyes at frame 0 show black until the game runs — the viewer's doing, not the editor's.

Aftermath's playback keys (Space, the arrows, Home/End) rely on `useHotkeys` trying plugin
hotkeys before the editor's own arrow scrolling and Delete/Escape handling — and on
`reservedReason` applying only to the editor's command table, not to `hotkeys.add`. The plugin
binds them only while a replay's tab is in front; a reorder of `useHotkeys` that puts the
built-in keys first would break it. A focused `<select>` counts as typing, so a plugin that
wants its keys back after a menu choice blurs the menu.

### The host without the editor (`src/plugins/headless.ts`)

`scmjs map run` (`cli-map-edit.md`) is `createPluginApi` over a fresh Jotai store under Node — what `tests/plugins.test.ts`
does too. `headlessStore(doc)` is `loadDocumentAtom` on an
`OpenedMap`; `documentOf` reads it back (`scenarioAtom`, `archiveExtrasAtom`, `archiveStoredAtom`, `builtByAtom`);
`modified()` is `mapModifiedAtom`. `attachSinks` subscribes to `statusMessageAtom`, `toastsAtom` and `subscribeLog`
so the surfaces that would draw are reported; dialogs/panels/map views register into their atoms and nothing reads
them (`addMapView` already guards `document.createElement`; `pickFiles` answers `[]`). Code loads through the
editor's own `loader.ts` with deps the caller brings: the CLI's `nodeLoaderDeps` (`cli/src/run.ts`) reads `file:`
from disk, else `fetch`es; TypeScript via `transpileTs` with the TypeScript it found (`loadTypeScript`); modules
written to a temp folder as `.mjs` and `import()`ed. **Nothing Node's in this file**: it is in `tsconfig.app.json`
(no Node types), so a `node:fs` import here fails `tsc -b`. `loadPlugin` takes a parsed `PluginSource` as well as a spec, because `parseSpec` has no words for
a folder on disk (`sourceFor` makes the `file:` source). Commands run through the registered `run` itself, not
`runCommand`, so a throw reaches the terminal instead of the log. `api.document.save()` is not made to work here:
the CLI writes the document with `writeBack`. Layering: `tests/core.test.ts` lets `cli/src/run.ts` import this one
module beyond the library's entry (`HOST_EXCEPTION`); the host stays the editor's.

**A host for a function (`scmjs map edit`).** `headlessApi(doc, name, sinks?)` is the same store and
`createPluginApi` with nothing loaded: the info is made from the name (`id` its slug, `source` `builtin:<name>`),
`save`/`saveAs` answer as in `runHeadless`, and it returns `{ store, api, document(), modified(), dispose() }`. For
a command that changes a map the way a plugin would, without writing a plugin file to a temp folder and importing
it. The module also re-exports the `PluginApi` and `EditTransaction` types, which `cli/src/run.ts` passes on, so
the command's other modules never import this one (`cli-map-edit.md` "`map units`, `map locations`"). `tests/cli-map-edit.test.ts`
checks that a builder that throws leaves the document and the modified flag as they were.

**A host with a copy of the game (`scmjs map edit`'s terrain, `map run`).** Under Node nothing resolves an asset
source, so without a copy `peekTileset` and `peekUnitAssets` are null and every part of the API that reads the
game's files does nothing with a note. `loadGameCopy(copy, doc)` makes a `GameCopy`
(`label`, `read(member)` — the command's `GameFiles` as it is) the session's source, as a `reader` with no base
(`setAssetSource`; `readContext` already gives the member's own name, so a renamed file such as
`tileset\jungle\dddata.bin` needs no table here), then awaits `ensureTileset` for the map's tileset and
`getUnitAssets`, each to true or false. It runs **before** `headlessApi` / `runHeadless`, because the host and its
transactions read what is in memory when they are made. Being the ordinary loader path, `api.tileset.load()` and
`api.data.load()` answer true and a tileset change loads the next tileset from the same copy;
`unit/manifest.json` is made by `readerManifest.ts` from what the copy answers. The one thing the loader cannot
do without a page is the atlas (`new ImageData`, `createImageBitmap`): `atlas.ts#buildAtlas` returns the
averages with `image: null` when there is no `ImageData` (tileset.md). `dropGameCopy()` takes it away again
(`dropDecodedData` and a `none` source) for the caller that runs many maps in one process: the decoded data is
module state, so without it one call's copy would change what the next call does (cli-map-edit.md "Terrain and doodads"). Identity of the copy object decides whether anything is dropped: the same object again only loads a
tileset not yet in memory. A copy may answer by the loaders' own paths instead (`readStored`): the editor's data
set lent through a link is already an extraction (cli-editor.md "The editor lends its game data"). `tests/cli-terrain.test.ts` covers a copy that holds nothing (the loaders ask for
`arr\units.dat` and the tileset's `.cv5` by the game's names; both parts false; the host as without a copy).

### Data sets for mods (M4)

Additive, version 1 unchanged, nothing named after a mod: `GameDataProfile.url?` (where the set's makers publish it;
a saved map records it), `GameDataFiles.base?` (lay the files over that data set's copy instead of the game's
archives), `GameDataSource.kind` gains `"reader"` and the source `hash?` / `base?`, `gameData.attach(profile, read,
{ hash? })` (a data set that is a function in memory over the one in use: the Mod Editor's edit-and-see loop) and
`gameData.reload()` (drop everything decoded and draw again). `TestMapFile.dataSet?` `{ id, name, hash }` reaches
test targets. `api.data`'s tables are as wide as the data set (`UnitsDat.flingy` / weapons are `Uint16Array`),
`api.names.units()` lists ids ≥ 233 after the classes, `api.names.unitGroups()` appends the data set's groups
(`"<set> · Terran Units"`), and `api.graphics.icon("unit", id)` pictures types past 227 from `uniticons.grp` where the
set has one. See `gamedata.md` "Data sets widened".

**Races a data set adds**, additive: `DataSetRace` (declared in `api.ts`, same
shape as core's), `GameDataProfile.races?`, `gameData.races()`, `gameData.setRaces(races, id?)` (throws on a non-array
or a bad id; null for the game's own and for a set not in use, else the published source),
`gameData.raceCandidates()` (`services/gameData.ts#dataSetRaceCandidates`: hints, `{ names, letters }` as strings), `install` passes `races`
through, `publish`/`profile()` copy the rows. `names.race` = `dataSetRaceLabel`, `names.races` = `raceChoices(dataSetRaces())`
(eight, then declared). `TestMapFile.dataSet.races?`. Plugins feature-detect (`setRaces?.()`). `gamedata.md` has the
storage and source side.

**The Mod Editor's asks**, all additive: `GameDataReader` takes a second argument
`GameDataReadContext { member, under(path) }`; `GameDataReadOptions { under? }` on `gameData.read`;
`gameData.storedPath(member)`; `gameData.rehash(hash | null)` (sync, null when no reader source); `GameDataSource.base`
also for a reader. `PickFilesOptions.directory` + overloads (`{ directory: true }` → `FolderFile[]`, a third catch-all
overload so a caller holding a plain `PickFilesOptions` still compiles; the host's implementation is cast to
`UiApi["pickFiles"]`): `host/ui.ts#pickFolder` = `showDirectoryPicker({ mode: "read", id: "plugin-folder" })` walked
(`folders.ts#directoryHandleFiles`), AbortError → `[]`, any other error → logged, then `<input webkitdirectory>`
(`folderInputFiles`). Paths from the folder's parent, folder name first, sorted. `FileTypeSpec.openFolder` /
`acceptsFolder`: a type with `openFolder` registers even with no extensions (left out of `pickerFileTypes`);
`fileTypes.ts#takeDroppedFolders` runs inside the drop (App's `openDropped`), takes the items whose
`webkitGetAsEntry()` is a directory (indexes among the drop's *file* items = `DataTransfer.files` indexes), walks each
(`readEntries` until empty — Chromium hands 100 at a time) and offers it to the first type (registration
order) whose `acceptsFolder` passes; none takes it → a log line, the folder is dropped. With no folder-opening type
nothing is taken. Not done: the Open dialog's own drop zone (it reads one file).
Proofs: `tests/dataset-reader.test.ts`, `tests/fileTypes.test.ts` ("a folder's files", "a dropped folder").

**Reading a dropped folder: paths first, then the `File`s.** Listing is cheap, a `File` is not, and a walk that awaits
`entry.file()` one file at a time inside it leaves the editor silent until a plugin's `openFolder` runs: Cosmonarchy's
`Release` (7,796 files, 838 folders) took 6.4 s on a Linux disk and 134 s on WSL's `/mnt/c` that way.
Measured in headless Chromium with a real CDP folder drop (`Input.dispatchDragEvent` with `data.files: [dir]` *does* give
`webkitGetAsEntry()` a directory; the app's store is the `<Provider>`'s, so a test type has to come in as a plugin):
listing that tree takes 0.12 s on a Linux disk; `entry.file()` does not go faster when 32 are in
flight (2.8 s either way: the browser answers them in turn), but the same folder's **handle** (`DataTransferItem.getAsFileSystemHandle()`,
Chromium only) answers `getFile()` 32 at a time in 0.38 s (one at a time: 2.6 s). On `/mnt/c` every route costs ~10 ms a file
(WSL's 9P stat), so there only the silence and the not-taken case improve. So `folders.ts` walks in two steps —
`entryPaths` / `directoryHandlePaths` (`walkPaths`: 8 directories listed at once, `onFound` after each piece, sorted at the end,
no `File`) then `readFound` (32 `File`s in flight, same order, the first failure thrown and the rest not started) — and
`File`s are read only for the type that took the folder. `folderReading(store, name)`
puts a `FolderRead` on `folderReadsAtom` (uiAtoms, global, not per document) at once; `StatusBar` draws each as a cell with the
`status-spinner` ("Reading the folder {name} · N files found", then "· done of N files"); counts are written at most every
150 ms; `end()` (idempotent) runs before `openFolder` — from then the plugin speaks — and in `finally`, so a folder nobody takes
or a failed read clears it too. `pickFolder` uses the same two steps and the same cell for the picker's folder (`pickFolder(store)`);
the `webkitdirectory` input needs neither, the browser walks before `change`. The same drop: Linux disk 0.07 s to the cell,
0.25 s to `acceptsFolder`, 0.62 s to `openFolder` (Mod Editor's "Opening Release…" at 0.68 s); `/mnt/c` 0.07 s to the
cell, 46 s to `acceptsFolder`, 120 s to "Opening Release…", the plugin's own open 7.8 s more.
The measuring recipe: a CDP drop, a probe plugin served with CORS, `readEntries` / `file()` counted by patching the
prototypes found on the drop's entry.

**A dropped folder is listed by its entry and read by its handle.** A directory
handle lists only the children Chromium's `FileSystemAccessManagerImpl::IsSafePathComponent` passes, on every system, and says
nothing about the rest, so a handle walk alone hands a dropped mod to `acceptsFolder` / `openFolder` short of its own files
(Cosmonarchy's `mpq/samase/*.ini` on Windows). The entry walk sees everything; the handle reads fast. A drop has both, so:
`droppedFolderPaths` lists with `entryPaths` only (the handle is not even awaited before `acceptsFolder`), and for the type that
takes the folder `folders.ts#droppedFileReader` reads each listed path by the handle's `getFile()` where the handle has that path
and by the entry's `file()` where it does not. `handleFinder(root, prefix)` is how a path gets its file handle: a directory of the
handle is listed (`values()` into two maps by name) the first time a file in it is asked for, parents first, memoised by path.
What the handle lacks answers null (a kept-back name, anything under a kept-back directory, everything under a directory whose
listing threw), and a `getFile()` that rejects goes to the entry for that file, so "no handle", "refused handle" and "failing
handle" are all the same code path and end with the entry reading everything. Only the entry's own `file()` failing fails the
read ("Reading the dropped folder … failed"). One warning a folder for the handle's failures; one info line a folder
when read, `Read the dropped folder X` with `files` / `byHandle` / `byEntry` / `firstByEntry` (the first path in order the entry
read for a handle that did not), which is how to see on a machine what its browser kept back. A file only the handle lists is
not handed over: the entry is the list. The status cell counts the entry's files, so "N files found" and "done of N" are whole.

Mechanisms measured before choosing (a bare page, CDP drop of the 7,796-file / 838-folder mirror on a Linux disk, headless
Chromium 153, a browser per run, four runs each, ms): entry listing 117–139, handle listing 186–211, both at once 262 (they do not
overlap, and the paths then arrive at ~250 instead of ~115); handle alone, list + read: 464–619. Entry list then:
the whole handle walked first, 576–628; the handle listed on demand a directory at a time (chosen), 588–608; the same with eight
directories listed ahead, 569–580 (not worth the code); `getDirectoryHandle` / `getFileHandle` by name for every file, 753–791.
Two pools (handle-read files in one, entry-read in another) on a folder half kept back (8,000 files, 4,000 `.lnk`): no gain, the
handle's pool ends no sooner than the entry's, so one pool of 32. In the editor, same mirror, drop → `acceptsFolder` →
`openFolder`: 0.16 s → 0.65 s (7,796 files, 2 by the entry), against 0.20 s → 0.52 s (7,794 files) for a handle walk alone;
a folder nobody takes 0.16 s with no call on the handle at all. The 0.13 s is the entry's listing, which the handle's own
listing cannot stand in for. Worst case, every file kept back: the entry's rate. The same holds for a folder whose
handle the browser refuses altogether (the picker refuses anything under Program Files, `gamedata.md`; whether a drop's
`getAsFileSystemHandle()` does too was not run): no handle, the entry reads everything.

Kept back by the handle on Linux, measured with a probe folder of 53 files (each kind below, files inside kept-back
directories, ordinary files beside them; the entry reads all 53): `desktop.ini`, `thumbs.db` (any case), `conin$`, `conout$`; device names alone
or before the first dot (`aux`, `aux.wav`, `nul.txt`, `COM1.grp`, `sub/NUL`), as files and as directories; `.lnk` / `.url` /
`.scf` in any case, also as a directory's name; a `{CLSID}` extension; any of `"*:<>?|`; a control or format character (U+0001,
U+200B, U+202E); a leading or trailing space or `~`, a trailing dot, two leading dots (**one leading dot is listed**:
`.gitignore`); a backslash (Linux only can make one). Listed on Linux: `.ini`, `.cfg`, `.dll`, `.manifest`, `.exe`, `.bat` —
Chrome's download table hides file types on **Windows only**, which is read from the source and **has not been run**; the
check is to drop a mod's folder in Windows Chrome and read the info line's `byEntry`. (The mod hash leaves out only the
operating system's own files, `mods.md` "An operating system's files have no line"; for the rest the entry walk is the
route that sees everything.)

The picker (`host/ui.ts#pickFolder`, so `ui.pickFiles({ directory: true })` and `missingTerrain.ts`'s Choose the mod's folder…) has
only the handle and cannot be made whole, and cannot honestly say it is short: the handle gives no count of what it skipped, and
`getFileHandle` / `getDirectoryHandle` by a kept-back name throws `TypeError: Name is not allowed` whether the file is there or
not (measured), so there is nothing to probe. Nothing is built for it; the readers' docs say which kinds are left out and that
such a folder is better dropped (`docs/plugins.md` "What a folder pick leaves out", linked from `mods.md` and `game-data.md`).
The `<input webkitdirectory>` fallback is the browser's own walk and may be whole, but it could not be measured here (Playwright
fills a folder input from its own listing) and Chrome puts an "Upload N files to this site?" question in front of it; swapping
the picker for it is a decision nobody has taken. Tests: `tests/fileTypes.test.ts` "a dropped folder" (made entries and handles
whose `File`s differ, so a handed file says which route read it).
Also `graphics.grpImage(bytes, frame, { palette, teamColor, flipped, shadow })` → `Promise<PluginImage | null>`
(`graphics.ts`; throws on a palette that is no tileset file name; `tests/grp-picture.test.ts`) — see `gamedata.md`.

**The terrain tools on the API**, all additive: `tx.placeStretchedDoodad(id, tx, ty, axis,
steps, owner?)` (as terrain, like the editor's stretch; `(tx, ty)` is where the doodad would stand
unstretched, so the footprint's corner is that plus `stretched.offset`; answers the cells it covers, empty
when it does not fit; no ground check; at most `MAX_STRETCH_STEPS` 128), `tx.heal(cells)`, `tx.pin(cells,
on?)`, `terrain.seamStep` / `seams` / `pinned` / `handLaid` / `symmetryShares` / `fairness`,
`palette.stretchAxes` / `doodadTwin`; types `StretchAxis`, `FairnessReport`, `FairnessPlace`,
`UnmatchedResource`. **A transaction's rule-based writes skip pinned tiles** (`applyRuled` in `runTransaction`:
`stampTerrain`, `fillFlat`, `fillArea`, `replaceTerrain`, `heal`; `paintIsom` and `tilesFromIsom` pass
the pins to the pass), because a pin that only the built-in brushes honoured would be undone by the
first generator plugin; `setTile(s)`, `placeBlend`, `paste` and the doodad calls write through, as the
Tile brush does. On a map with no pins an existing plugin's result does not change. `tx.pin` writes the
pins file at once (`pinCellsAtom`) and the entry gets `pins = { before the first change, as it stands }`;
a transaction that only pins is recorded (`hasEdits(entry) || entry.pins`), and a builder that throws
has them rolled back by `rollbackEntryAtom`. `tests/plugin-terrain-tools.test.ts`.

**Blocks and pieces on the API**, additive, version 1: types `TileBlock` (cols, rows, ids row by row with
-1 for a hole, optional `origin`), `TerrainPiece` (tiles, slot, group, cols, rows, laid, name?, category?, copies — a
*count* of the pieces it stands for, not the list — and source, `"maps"` or the plugin id), `TileSheetInfo`, `PieceMap`,
`PieceSetSpec`, `TerrainTypeSpec`. `tx.placeBlock(block, x, y)` / `tx.fillPattern(cells, block, origin?)` are
`tileSheet.ts#layBlock` / `layPattern` through `applyTiles` (written over pins, as `setTile`), the block checked by
`plugins/pieces.ts#checkedBlock` (throws in words, so the builder throws and the transaction rolls back).
`api.terrain.sheet` / `blockFrom` / `pieces` / `pieceAt` / `blockOf` / `cutPieces` / `providePieces` / `provideTypes` are
`plugins/pieces.ts#pieceCalls`, spread into the terrain group. `pieces()` is `services/pieces.ts#sectionsFromStore`
flattened (provided first, the cut with copies folded); the learned part is asked for on first use, and the
**`"pieces"` event** (`EVENT_ATOMS.pieces = [learnedPiecesAtom, providedPiecesAtom]`) fires when it lands or a set comes
or goes — the map's own part follows the `"terrain"` event, which is why the pieces event does not listen to the revision.
`blockOf` hands back the block a listed piece was made from (a `WeakMap` from the object handed out, so a provided
piece keeps its own shape, which need not be a sheet rectangle), else builds the rectangle from `tiles`/`group`/`slot`.
`cutPieces` needs the loaded tileset (the CV5 for the cut, the graphics to fold copies); without it, `[]`.
`providePieces` / `provideTypes` keep `{key: plugin:id, …}` rows in `providedPiecesAtom` / `providedTypesAtom`
(`atoms/pieceAtoms.ts`; global, not per document: they are per tileset), the same id replacing, returned as
`bag.add(remove)` so they go with the plugin or a scope. `active()` has `block` (a copy), `setActive({ block })` writes
`tileBlockAtom` after the tile so a block given with a tile wins; `tileBlockAtom` is among the `"palette"` event's atoms.
**Choices made against the first contract:** `copies` is a number (the contract's "copies it stands for" read as the
count; the list would hand out other pieces' tiles nobody asked for); `TileSheetInfo.groups` is the table's length;
`sheet()`, `blockFrom` and the reads answer null / `[]` without the graphics rather than throwing; a provided piece with
a tile whose slot has no picture counts as "a tile the loaded table lacks" (laying it would write a black tile), so
`blockFrom` (holes for empty slots) is the way to build one; `pieceAt` answers cut pieces only (the Alt+click rule needs
a sheet neighbour, which a provided block need not have). The headless host is `createPluginApi`, so all of it works
there: the transaction calls and reads with a primed or loaded tileset, the provide calls register into the store's atoms
and `pieces()` lists them (`tests/plugin-pieces.test.ts` "the host without the editor"); the Pieces view and the Rect
list are the only readers that need a page. `@scm-js/core` exports the pure half (`core.md`).


**Drawn borders on the API**, additive, version 1: `BorrowedTerrainInfo.borders?`
(a field on `borrowed()` rows rather than a new `borders()` call: a border belongs to one borrowed terrain and the rows
are what a plugin already holds; each `{ ground, from }`, `from` `"maps"`, a plugin id or `@dataset:<id>`) and
`api.terrain.provideBorderTable(spec: BorderTableSpec)` (`{ id, tileset, source, terrain, ground, shapes }`, kept in
`providedBordersAtom` ahead of the data set's rows, `bag.add(remove)`). Precedence per pair: plugin > terrain file >
learned (`services/borders.ts#borderTables`). `borrowed()` also runs `prepareBorders` before it resolves, and
`tx.paintBorrowed` passes the record member and `peekBorderSetup` to its `BorrowStroke`, applies `r.changes` after the
stroke's own, and records both members before their first change (so `finishEntry` / rollback carry the record too).
The headless host gets both through `createPluginApi`; with no game Badlands to stand in, `peekBorderSetup` is null and
`paintBorrowed` lays without drawn borders.

**Borrowed terrain on the API**, additive, version 1: types `BorrowedTerrainInfo` (id, source, terrain, name,
standIns, from — `"scan"` or the plugin id) and `BorrowTableSpec`. `api.terrain.borrowed(options?)` and
`provideBorrowTable(spec)` are `plugins/borrow.ts#borrowCalls`, spread into the terrain group beside `pieceCalls`.
**`borrowed()` is async** (a departure from the read calls' style, on purpose): `tx.paintBorrowed` runs inside a
synchronous transaction and needs the source tileset's four files and the table, which are read from the game data and
IndexedDB, so `borrowed()` reads what was found before (`readKnownBorrowed`), with `{ scan: true }` scans where nothing
was found, then loads every listed source's context (`borrowContext`) before it resolves; `tx.paintBorrowed(diamonds, id)`
(`paintBorrowedIn`) then finds it with `peekBorrowContext`, else adds a note and answers false. It runs one `BorrowStroke`
per call over all the diamonds, applies through the transaction's `applyTiles`, writes the member at once and records it
before its first change (`membersBefore`), so `finishEntry` sets `entry.members` and a builder that throws rolls the member
back through `rollbackEntryAtom` → `stepPins`. `provideBorrowTable` keeps `{key, tileset, source, pairs}` in
`providedBorrowAtom` (global, per tileset like the provided pieces), returned as `bag.add(remove)`; `refreshProvided`
turns each row into a `providedTable` and its terrains, and the provided source takes the scan's place for that source
(listing and painting). No event of its own: the palette re-reads on `providedBorrowAtom`. The headless host gets both
calls (they are part of `createPluginApi`'s terrain group); `borrowed()` there reads the game's files through the same
asset source and IndexedDB stand-in (memory) as the editor; with the game's own data in use (or none, as there) a game
tileset already loaded is taken as the source (`gameOwnTileset`). `tests/borrow.test.ts` "is on the plugin API" drives the
headless host: a provided table, `borrowed()`, `tx.paintBorrowed`, one undo, the note for a wrong id, dispose.
`borrowed({ scan: true })` scans through `services/borrow.ts#scanBorrowed`, so in the editor it uses the worker pool
(terrain.md "The scan in a worker") and in the headless host the sliced path; a scan stopped from the palette resolves
`borrowed()` with what was known.

**Copied terrain on the API**, additive, version 1: types `CopiedTerrainInfo` (id, terrain, height, group,
complete, missing, blocks with their ground and `from`) and `CopyBlockSpec`; `api.terrain.copies(options?)` and
`provideCopies(spec)` are `plugins/copies.ts#copyCalls`, spread beside `borrowCalls`; `tx.paintCopy(diamonds, id)` is
`paintCopyIn`. `copies()` is async for the same reason as `borrowed()`: it awaits `scanCopies` (read back from IndexedDB, or
worked out: sliced in the headless host) so the transaction finds the terrain synchronously. `paintCopyIn` picks the block as
the brush does (continuing a patch the first diamond touches, else `chooseBlock` on `groundUnder`), runs one `CopyStroke`
over all the diamonds; the outer ground the game's brush lays first is already applied, so it is recorded with
`tiles.add`/`isom.add` (the `recordApplied` callback), the translated cells go through `applyTiles`, and the member
(`COPY_MEMBER`) is recorded in `membersBefore` as `paintBorrowed`'s is. A refused diamond (pair ground not under it) is a
note. `provideCopies` rows go to `providedCopiesAtom` (`beforeDataSet`); `services/terrainCopies.ts#republish` puts a
provided block in place of the scan's for its (terrain, height); `watchCopiesInFront` republishes when the atom changes. The
re-lay after other strokes is the editor's (`useTerrainTools.endStroke`); a transaction's `paintIsom` does not re-lay (left
open: a plugin painting next to a patch cuts it as the game's brush would).

**A data set's terrain file beside the plugins' declarations.** The three provided atoms also hold rows a
data set's `terrain.json` declares (terrain.md "A mod's terrain file in the editor"): key and `source` start with
`@dataset:<id>`. The `provide*` writers put a plugin's row ahead of them (`beforeDataSet`), so a plugin's declaration of
the same piece, pair or source table wins. Additive, version 1: `TerrainPiece.source` and `BorrowedTerrainInfo.from` may
be `@dataset:<id>`; `BorrowTableSpec.standIns?` (source tiles that are only the nearest picture) makes a plugin's table
offer what a scan would. `borrowed()` always refreshes the provided tables (so a table that went away goes); no
event of its own (the palette follows the atoms). There is no `gameData` call for it: a plugin attaching a data set does not hand a
terrain file, and the Mod Editor can show a live edit with the `provide*` calls.
