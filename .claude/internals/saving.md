# Saving

### Saving (`src/editor/save.ts`, `src/services/mapIo.ts`, `services/documentActions.ts#saveDocument`, `SaveMapDialog`)

`editor/save.ts` is pure: `SaveOptions` (format, compression, encrypt, `omitExtras`, the strip ticks,
`mergeRepeats`, `dropTrailing`), `planSave(scn, extras, options)` → a `SavePlan` (every `currentChk`
section with a fate — kept / dropped / merged — and reason, every extra with `kept`, sizes, counts for
the ticks, warnings in words), `buildChk` / `buildMapFile` (the `.chk` alone or `saveMap` around it;
zlib gets 64 KB sectors, the rest StarEdit's 4 KB). The strip groups are `TERRAIN_EDITING_SECTIONS`
(ISOM, TILE, DD2) and `BOOKKEEPING_SECTIONS` (IVER, IVE2, IOWN, UPUS, SWNM, WAV) — the registry's
`editorOnly` flag, and `tests/save.test.ts` keeps the two in step; nothing the game requires can be
stripped. Merging uses `combine` with the registry's mode, at the first occurrence. `defaultSaveOptions`
is the file's own extension and *the way it was opened* (`mapOriginAtom`), else StarEdit's layout;
`SAVE_PRESETS.everything` / `.smallest` are two of the dialog's three *What to keep* radios (the third,
Custom, shows the five strip ticks; the radio is read back from the ticks — none on, all on, else
Custom — so a stored option set reopens on the right one). Each tick (`LeaveOut` in `FileDialogs.tsx`)
is a plain label, its cost written underneath, the amount on the right and the section names in a
tooltip (the user asked for the names out of the label, 2026-12-02); a tick with nothing in this map
shows unticked and greyed whatever the option holds, since Smallest turns all five on and a greyed
*ticked* box read as "on but stuck". `SavePlan.tickWarnings` counts the leading warnings that repeat a
tick's own text, and Custom hides those. Nothing here mutates the scenario.

**Members kept as stored while unchanged.** StarEdit stores a WAV with ADPCM + Huffman
sectors (first sector PKWARE); mopaq decodes them, and a save that re-stores the PCM grows the map for good (Wakka
Wakka 572 KB → 1.5 MB, nothing can shrink it back). `src/formats/mpq/stored.ts`: `readMembers` reads each named member's sector
method bytes (`storedMethods`, the MPQ cipher copied from mopaq for the sector table and first word) and, for one with a
method the writer cannot make (not just zlib/PKWARE), `keepStoredForm(bytes, { name, member, methods, hashTable })` —
a **WeakMap keyed by the decoded `Uint8Array`** plus an FNV fingerprint, so the form travels wherever the array goes
(the document's extras, `buildOutgoing`, a recovery copy made this session) and is gone when the Sound Editor gives the
member new bytes. `saveMap` carries such a member with `addStored` when its bytes are unchanged, its name the same, its
sector size and hash table the archive's (taken from the first carried form when there are no nameless members; not
when the table is too small for the files), never one with zlib/bzip2 sectors into a non-zlib archive; carried members
are moved to the front round the nameless ones (`packStored`, re-keyed when the key is offset-adjusted), and the
`(listfile)` is then written by hand (the writer's lists only `addFile` members), encrypted with an adjusted key as the
writer's own. `carryStored: false` (optimize's own probes) writes everything afresh. Verified: every fixture map through
the CLI's `map set` decodes member-for-member identical and is smaller than the original; Wakka, Race of Death and
Fortress ran 200 frames in the game. A recovery copy restored in a later session has new arrays: those sounds are
written as PCM then (not fixed).

**A full hash table (2026-11-19).** Stored members pin the source's hash table at its size; when it has no room for
the save's own files `saveMap` leaves out the stored members no name reaches, then the `(listfile)` (`fitStored`;
the story and the rules are in `chk-format.md`). `planSave` asks the same function so the dialog warns, and
`buildMapFile` passes `stored: null` when every one goes. `referencedMembers` moved from `sounds.ts` to `save.ts`
(re-exported) so `save.ts` can call it without an import cycle.

**Bytes with no scenario are refused.** `readArchive` (so `openMapBytes`, the editor's open, the CLI)
throws `MapLoadError` when the chk has no complete section of a name in `SECTION_SPECS` (`looksLikeScenario`): a text
file renamed `.scx`, 0 bytes, random bytes, an archive whose `staredit\scenario.chk` is garbage. Before, `parseScenario`
of anything was a blank 64 × 64 map and a Save wrote an MPQ over the text file. `loadMap` itself still takes any bytes
(the container tests and `chkOf` rely on that).

The dialog (the user found a two-column version confusing): file name, format
and *What to keep* in front; **Archive** and **Sections** are `<details>` folds (`.save-more`) whose
summaries carry the current state (compression · encrypted · n of m other files; kept sections ·
chk size). The Archive fold starts open only when the options differ from `defaultSaveOptions` for
this map (compression, encryption, or an omitted extra) — nothing is persisted. The revision hint
under Format names the revision and what plays it (`MAP_VERSIONS[…].playsIn`, not said for a VER
outside `KNOWN_VERSIONS`), and adds the extension line only when the extension disagrees with
`fileVersion`. Check Map shows only with errors or warnings, as the count and the first finding of
the worst level in its own words ("and n more"): a user-perspective review (2026-12-01) read a bare
"8 errors" on a new map as the save not being trustworthy (a new map now shows one warning).

`mapIo.ts` keeps the File System Access handle (`MapFileHandle`, typed locally — the DOM lib lacks the
permission methods) from `pickMapFile`, `droppedHandle` (must be *called* inside the drop event) and
the save picker; `saveBytes(bytes, name, handle)` answers a `SaveOutcome { route: "file" | "picker" |
"download", fileName, handle }` or null for a dismissed picker — a handle write asks
`queryPermission` / `requestPermission` first and falls back to the picker on refusal.
`mapFileHandleAtom` / `mapOriginAtom` / `saveOptionsAtom` (`editorAtoms.ts`) ride on `LoadedDocument`
and are cleared by close; a `"replace"` load keeps the options. `saveDocument(store, req, write?)` is
the one writer: builds (or takes the dialog's) bytes, calls the writer, and on success — unless
`req.copy` — sets path, handle, options, modified=false, recents, then a status line and a toast
(`pushToastAtom` / `toastsAtom`, `Toasts.tsx` bottom-right) worded "Saved" or "Downloaded … in the
browser's downloads folder", since a download is the only route Firefox and Safari have.
`.toasts` sits at **z-index 210** — above the dialog layer (`.dlg-overlay` 100, `.dlg` 101),
below the splash (300). At 60 it was under the overlay's 55% fill and 2px backdrop blur, so
every notice raised from a dialog — a plugin installed, a data set removed, a map exported or
a test map written, five dialog modules raise them — was dimmed and blurred in the one place
the editor most wanted to be read. A toast is then a press *outside* the dialog, so
`DialogFrame` prevents Radix's `onInteractOutside` for a target inside `.toasts`: dismissing a
notice, or pressing its one action, must not close the dialog that raised it. `save(mode)`
in the hook: `"save"` with a path writes with the remembered options; otherwise `askDialog(store,
"saveAs", { copy })` opens `SaveMapDialog` and resolves when it calls `payload.done(true)` (after
`taken`) or leaves the stack — so Close Scenario's Save waits for the whole thing. Save Copy As is the
same dialog with `{ copy: true }`. `tests/save-flow.test.ts` covers the store half with a fake writer.
`SaveMapDialog` builds the real file 150 ms after each option change, for the size line and so
the click has the bytes ready; the last four builds are kept in `createBuildCache` (`editor/save.ts`)
under `saveOptionsKey(opts)` — a key that ignores the order of the fields and of `omitExtras` — for
as long as the scenario, extras and stored members are the same objects, so going back to a
choice already tried does not build again. `of(inputs)` hands back a handle tied to those inputs,
so a build that lands after the map changed cannot be served for the new one. `tests/save.test.ts`
covers the key (a new `SaveOptions` field must be given a variant there), the eviction and that
each option set is served the file a fresh build writes; checked headlessly (presets
switched back and forth: 170 ms the first time, ~0 after; the file saved was the one shown). The
mopaq floor is 1.5.1: before it `writeAsync` / `readFileAsync` started a Worker per zlib sector — 35 s to
write and 6 s to read a 7.4 MB scenario at 4 KB sectors, which is what `requiredSectorSize` picks when
stored members are kept and what other editors' zlib maps use; 1.5.1 keeps small sectors on the calling
thread, paced (0.16 s / 0.15 s, same bytes).

### Build steps and built maps (`editor/mapBuild.ts`, `services/mapBuild.ts`)

Decided with the user for TrigScript going Remastered-only: **one file, built on save**, not
euddraft's source + `-eud.scx` pair (a map maker hosts the wrong one). `api.document.buildSteps.add`
registers `{ id, label, applies(), run({ map, fileName, purpose, signal }) }` on `pluginBuildStepsAtom`;
`services/mapBuild.ts#buildOutgoing` is the single place bytes leave the editor with steps run —
`saveDocument` (the dialog's `req.bytes` are the *plain* bytes and go in as `plain`), `testMapBytes`,
`document.export` (unless `built: false`). With no applicable step it is `buildMapFile` byte for byte
(a test pins that). Steps chain in activation order, each over the last one's output.

`packBuiltMap` does not trust the step's archive layout: it takes the output's **chk** and any
member names the clean map lacks (`added`), and rewrites the archive with the user's save options,
the plan's kept extras and stored members as they were — a step adds members, it cannot change one.
`saveMap`'s `editorMembers` are always zlib and unencrypted (`scmjs\source.chk` = `buildChk(plan)`,
i.e. the scenario *after* the user's strip ticks, same as an unbuilt save; `scmjs\build.json` =
`{ version, chk: sha256 of the built chk, steps, added }`). `openMapFile` hints both names (a
protector's missing listfile), reads `added` through `readMembers`' second pass, and
`restoreBuiltMap` swaps in the source when the hash matches, dropping the editor's members and the
steps' additions from the extras; a mismatch opens the file as it is with a warning and keeps the
members (nothing is lost, the user can get `source.chk` out with any MPQ tool). The built scenario is
parsed once for the sound hints and the source parsed after — two parses only for a built map.

**A step can never cost a save.** Throw, a non-map return, or the notice's *Save without it*
(an `AbortController`; the run is raced against it, since a step may ignore the signal) → the plain
bytes are written, `saveDocument` still returns true and clears modified, and a ttl-0 toast says
why. Test Map throws instead (`TestMapDialog` shows the reason). `.chk` is never built.
How the log and the counts take it: a plain `Error` (`constructor === Error`, `name === "Error"`) from a step or a `before`
handler is the contract's message to the user — TrigScript throws one for a script that does not
compile, a failing test, a block edited by hand — so `stepFailed` logs a *warning* and counts
`map.build.refused` `{ step, plugin }`; anything else (`TypeError`, a plugin's own class,
`NoMapError` for an empty return) stays `logError` and an `error` count with its stack — otherwise
every typo in a script at save time is an editor error on `/admin`.
Same treatment for the STR refusal (seen on `/admin` as `throw Error(strOverflowText(…))` inside
`saveDocument`, users retrying Save 5–7 times): it is
checked before the `try` through `unreachableStrings(scn)` (`validate.ts`; 0 unless `STR ` is
dirty, since an untouched table is emitted byte for byte), logged as a warning and counted
`map.save.refused` `{ reason: "strOverflow" }`. A `RangeError` from the save (seen from
`new Uint8Array(total)` in `serializeChk`, cause unknown — counts carry no message) adds `chkKB`
and `textKB` (powers of two) to the error count: text far past the CHK means a table whose
strings overlap, re-encoded one by one. A `running`
WeakSet makes `export()` from inside a step answer the plain map — Magenta 0.9 and TrigScript 2.6
both call `export()` to feed their own build, so without it the first step to be registered would
recurse. `builtByAtom` (per document: in the `REGISTERS` table, kept across a
`"replace"`) is what lets Save say, once, that the file was built by a step nothing provides now;
it is set from the manifest on open and from the outcome on every non-copy save.

`buildSteps.before({ id, label, applies?, run })` (`pluginBeforeBuildAtom`, added the same day for
TrigScript 3) is the *document* half: handlers run first, inside the same `running` guard and under the
same notice and button, and only then are the plain bytes planned and the steps asked whether they
apply — which is why `buildOutgoing` reads the scenario, extras and stored members from the store
itself rather than taking them from the caller (a handler replaces `archiveExtrasAtom`'s Map), and
why the Save dialog's `plain` bytes are ignored once any handler applied. A handler that throws lands
in `Outgoing.unprepared` (a toast per entry on Save, a throw on Test Map). `applies` exists so a
default plugin with nothing to do does not flash the notice on every save of every map.

Not done, on purpose or yet: the Save dialog does not mention steps or show the built size; there is
no "leave the source out" tick for a release copy; nothing offers to open the stored source of a
changed file. Writing plain first and rewriting after (so a handle save never waits) is rejected in
favour of the notice's button — two writes of one file is two chances to be interrupted.

`Preferences.save` is where the Save dialog starts (`initialSaveOptions` in `editor/save.ts`):
`saveOptionsAtom` (this session's confirmed options) wins; else `defaultSaveOptions` with
`save.compression` as the fresh-map compression — `"asOpened"` is StarEdit's PKWARE +
encryption, anything else goes unencrypted except PKWARE — and then `save.start` applies a
`SAVE_PRESETS` entry over it. An opened archive's own compression is followed whatever the
preference says.

### Recovery copies (`editor/recovery.ts`, `services/recovery.ts`, `services/recoveryCopier.ts`, `hooks/useRecovery.ts`, `RecoveryDialog`)

A copy per modified open map, in the `recovery` object
store of the `scmjs` IndexedDB database — `handleStore.ts` is at **VERSION 2** for it (the
upgrade only adds missing stores; `onversionchange` closes the connection so an older tab never
blocks the upgrade; `idbRequest(store, …)` is the shared entry point). A record is
`{ key: "<session>:<docId>", session, docId, at, name, fileName, width, height, tileset, size,
chk, extras, stored, origin, builtBy, saveOptions, handle }` — `chk` is `serializeScenario`, so a
restore is `parseScenario` + `loadDocumentAtom`, not the file-opening path (no build-step unpack,
no sound hints; the copy is already the source). A `FileSystemFileHandle` is stored with it so Save
goes back to the file; a `DataCloneError` retries without it.

**Which maps, when.** `planRecovery` is pure: write a map that is modified and changed since its
copy (or never copied); remove the copy of a map no longer modified, no longer open, or with the
preference off. `RecoveryCopier` (one per store, in `services/recoveryCopier.ts`; `useRecovery` only starts it and keeps the timer) marks the *front* map
changed on any revision atom, `undoStackAtom`, `archiveExtrasAtom` or `mapModifiedAtom` — a parked
map cannot change, and a switch bumping every revision costs one extra write, nothing more. Writes
happen on the `Preferences.recovery.minutes` interval (default 2, limits 1–30) and on
`visibilitychange` → hidden; removals also run a tick after any `documentsAtom` / `mapModifiedAtom`
change, so a save or close drops its copy at once and a crash straight after a save offers nothing.
All copies of a pass are built synchronously before the first IndexedDB await, so each is the map at
one instant. Over `MAX_COPY_BYTES` (64 MB) is skipped with one `logWarn` per map. Passes are chained
on one promise, never overlapping.

**When the editor's tree is gone.** `CrashScreen` calls `writeCopiesNow(store)` as it
mounts: one more pass of the same copier, so the preference, the size limit and the "due" rule all
still apply, and it answers how many maps have a copy for the page to say. For that the copier is
kept per store in a `WeakMap` (`copierFor`) rather than made by each mount of `useRecovery` —
`App` has unmounted by then, and an `App` mounted again by Try again must find the same `written`
set, or a save afterwards would not remove the copy and the next start would offer a map that was
saved. The module's `copier` (what `flushRecovery` / `forgetSessionCopies` use) is still cleared on
unmount.

**Whose copies.** `SESSION` is a UUID per page; `holdSessionLock` takes the Web Lock
`scmjs.session:<id>` for the page's life, and `liveSessions` (`navigator.locks.query()`) tells a
window still running from one that ended — `leftoverCopies` offers only the latter. Without Web Locks
every other session's copies count as left over (a second tab would see the first's). Restoring
deletes the old record and the copier writes a fresh one under this session.

**Offer.** `usePreload` calls `offerRecoveryWhenClear` after the preload; it opens `recovery` through
`whenDialogsClear` (`services/startupOffers.ts`) — `offerGameDataWhenClear`'s wait (plugins started or 5 s, empty dialog stack),
factored out so Game Data and Recover Maps come one after the other. File ▸ Recover Maps… opens the
same dialog; Preferences ▸ Storage has a Recovery copies section (count, size, Discard of leftovers
only — this session's copies go with their maps). *Clear all data* does not touch them, on purpose:
they are work, not settings. Desktop Quit with `confirmClose` on calls `forgetSessionCopies` after
`quitGuard` answered true (every map was asked about); with the question off the copies stay, since
nothing was asked. The browser's `beforeunload` leaves them — that is the accidental-close case.

Not done: the `.bak`/previous-version slice (2 in the plan); copies of a shared map's guest are
written like any other; no age limit on leftovers.

### Keeping the file a save replaces (`services/previousVersions.ts`, `desktop/backup.ts`, `PreviousVersionsDialog`)

`Preferences.save.backup` (default **on**). `saveBytes` / `saveBlob`
take an optional `BeforeOverwrite` callback, called by `tellBefore` with `handle.getFile()` *after*
the readwrite permission and *before* `createWritable` — on the handle route and on the picker
route (Save As onto an existing file); an empty file (one the picker just made) or an unreadable one
is skipped, and a throwing callback never stops the write. The callback must read the bytes before
it returns: a `File` from a handle goes stale once the file changes. `SaveWriter` takes the same
4th argument, and `saveDocument` passes it only with the preference on (test-pinned).

**Desktop maps go by path, not by handle.** Asking `webUtils.getPathForFile` at save time about
the `File` from `handle.getFile()` does not work: Electron answers **""** (probed in Electron 44: a
*dropped* `File` has its path, one read through a handle does not), so the live `.bak` never happens
and every save falls back to the store silently. So the desktop build never uses browser handles for maps: `services/diskFiles.ts`
`diskHandle(path)` is a `MapFileHandle` whose `getFile` / `createWritable().close()` go to main
by path (`files.read` / `files.write`), so the atoms, tabs, `saveDocument`, recents and plugins
need no change. Paths come from main's own dialogs (`files.openDialog` in `pickMapFile`,
`files.saveDialog` in `saveBlob` for a map-named save), a drop (`files.pathOf(droppedFile)` in
`droppedHandle` — preload reads the path off the dropped `File`, main registers it) and
`file:open` (argv / second instance / macOS open-file, carrying `path`). Main's `MapFiles`
(`desktop/mapFiles.ts`) only reads/writes/backs up **map files the user gave the app** that way —
plugins share the page's privileges — and persists the list (`<userData>/map-files.json`, 500) so
Open Recent works after a restart. The handle store keeps a disk handle as `{ diskPath }`
(`storableHandle` / `revivedHandle` in `storeHandle` / `loadHandle`: a handle with functions
cannot be structured-cloned). `BeforeOverwrite` gets the handle as a 2nd argument;
`keepPrevious(file, handle)` backs up by `handle.path`, and on failure stores the version with
`bakFailed`, which is logged and raised as a warn toast *every* save ("No .bak was written").
A recents entry an older desktop build stored is still a browser handle and saves without a `.bak`
until the map is opened again another way. In the browser the backup is the previous versions
below. Verified live in Electron under WSLg (CDP `Input.dispatchDragEvent` with `files`): drop →
Ctrl+S, launch argument → Ctrl+S, restart → Open Recent → Ctrl+S, each wrote the `.bak` with the
old bytes; the native Open / Save As dialogs could not be driven there. Tests:
`tests/desktop-map-files.test.ts` (real `MapFiles` behind a stand-in bridge, through `saveDocument`).

The browser's previous versions: the bytes go to the `previous` store (IndexedDB **VERSION
3**): `{ key: "<name>:<at>", fileName, at, modified, size, bytes }`, trimmed by `overLimits` to 3
per file name, 30 total, 256 MB total (oldest first). Keyed by *name* — a handle has no path and
`isSameEntry` is async per pair — so two different `map.scx` share the three slots.

The Save toast names the kept copy once per session per kind (`explained`); a failure is a warn
toast every time. File ▸ Previous Versions… lists the store (Open → `openFileInto(…, "new")` with
no handle and `name (previous).scx`, so Save asks where; Save As → `saveBytes` with no handle;
Discard). Preferences ▸ Storage has a Previous versions section beside Recovery copies.

Verified headlessly: Save As → Save over an OPFS handle (picker stubbed to OPFS) keeps the version
and the dialog reopens it.

zlib is Remastered-only: 1.16.1's storm.dll decodes ADPCM, Huffman and
PKWARE alone — its decompressor, run under Unicorn on the editor's own sectors, refused every zlib
one and decoded every PKWARE one. The labels, the save warning, scm.ts and the docs say so. The
scm-sim lifted engine reads archives with mopaq, so it cannot catch this kind of thing.

### The data set member on every way out

Save writes `scmjs\dataset.json` into the document (`stampDataSet` into `archiveExtrasAtom`); Export, My Maps, shares
and Test Map's bytes of a map never saved under the set must carry it too. `services/mapDataSet.ts#withDataSet(extras, set)`
(pure) and `outgoingExtras(store, extras)` (the set in use; the same Map for the game's own data or a map that already
says exactly that) feed `buildOutgoing`'s `document()` (Save, Test Map, `document.export`), `document.export` with
`built: false`, and the sync `snapshot()` (shares, someone joining). Only Save changes the document (`stampDataSet` is
`outgoingExtras` + the atom); the others stamp the outgoing copy, so exporting does not mark the map modified. A joiner's
extras then hold the member the host's do not — harmless (an extras op carries it back), noted in case it matters.
The Save dialog's preview bytes are built from the atom's extras; Save stamps first and drops them when it changed.
`tests/map-dataset.test.ts` "on the way out" (export built and plain, Test Map, snapshot, none for the game's data);
headless: Diplomacy (no member in the original) exported and Test-Mapped with the set's `{ id, hash }`.
Test Map's hint: `testTargets.ts#dropsDataSet` (StarCraft always; plugin `scm-sim` before 0.16.0) and
`droppedDataSetHint` — a line in `TestMapDialog`, a warn toast when a plugin target that drops it is started.

**Editor-owned archive members.** Three: `scmjs\pins.bin` (terrain.md "Pinned tiles"),
`scmjs\dataset.json` (gamedata.md) and one `scmjs\borrowed-<tileset>.bin` per tileset a map borrows terrain from
(terrain.md "Borrowed terrain"). All ride `archiveExtrasAtom`, so Save keeps them like any other file (`keptExtras`, kind
"file"; *Smallest that plays* keeps them too: it strips editor sections of the CHK, not archive files), they are parked with their map and a shared map sends a
changed one whole. The game and other editors ignore them. The pins and the borrowed lattices are size-checked against
the map when read, so a member left at another size reads as none; Resize moves both and its history entry carries
them (`entry.pins`, `entry.members`).
