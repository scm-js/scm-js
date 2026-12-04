# The map file fidelity model

### Map file fidelity model (`src/formats/chk/`)

- `reader.ts` parses the CHK container into `ChkFile` — **every** section in file order, repeats kept.
  `sections/registry.ts` declares each section's `CombineMode` (`last` / `overlay` / `append`) and fixed
  size; this mirrors how the game itself resolves duplicated sections (protected maps depend on it).
  A `last`/`first` spec can carry a `minimum`: `combine` passes over shorter copies (they neither
  count nor replace an earlier one), and `SectionKnowledge.minimum` hands it to plugins (Repair's
  collapse uses it). **STR's is 2, measured in Remastered** on La Mancha 1.1 (KeSPA,
  protected): real 2470-byte `STR ` first, a 1-byte `STR ` near the end. Taking the last copy loses
  every string, and Repair's on-open collapse then deletes the real table, so the saved map does
  not load ("intended for use with a StarCraft expansion set", in Brood War mode too). Probe
  copies settled the rule: two full tables → the second's name shows (last wins); real + a 2-byte
  count-0 table → loads with `<MISSING>` name (the image's spelling) and description (2 bytes counts). **STRx's is 4**,
  read from Remastered's loader (`minimum = 2 + 2·isStrx`), not probed. No other
  section has one — if another decoy turns up, probe it the same way (Maps/Download copies, user
  reads the lobby) before adding one.
  `serializeChk` writes each header's **declared** size, not `data.length`: the two differ only for a
  section the reader could not take whole (a length past the end of the file, or a negative one — a
  protection trick the game acts on), and a plain Save must leave such a header as it found it. So
  `serializeChk(parseChk(bytes))` is `bytes` for any input, `insertionPoint` never places a new
  section behind such a tail, and straightening a bad header out is the Repair plugin's job. Everything
  that re-encodes a section sets `declaredSize` to the new length.
- `scenario.ts` decodes only the sections the editor models into typed fields on `Scenario`
  (`tiles`, `isom`, `units`, `locations`, `strings`, players, forces…). Section codecs live in
  `sections/{terrain,objects,players,strings}.ts`.
- `Scenario.dirty` is a `Set` of section names. On save, `serializeScenario` re-encodes **only** dirty
  sections (via `encodeSection`'s switch) and emits everything else byte for byte. New sections with no
  existing occurrence go in *among* the ones already there, at the place `APPEND_ORDER` ranks them
  (`insertionPoint`: after the last section that comes before them, else at the front) — appending
  them at the end instead leaves a map that gets its ISOM back with the lattice past FORC, which no
  editor writes and the Repair plugin reports as out of order. Any mutation of scenario state must call
  `markDirty(scn, "NAME", ...)` for every section it affects, or the change is silently dropped on save.
  **The names are typed**: `markDirty` takes `SectionName`, the union of the
  `MODELLED` tuple that `MODELLED_SECTIONS` is built from, so a misspelt name, a missing trailing
  space (`"STR"`) or a section with no encoder (`"VCOD"` — `encodeSection` answers null for it, and
  a dirty section that encodes to null is *left out of the file*) fails `npm run build`;
  `scenario.typecheck.ts` holds it to that. `strSectionName`, the `*Sections` helpers and `sync.ts`'s
  `FIELD_SECTIONS` return the union. What this does not catch is a call that is *missing*, and `Scenario.dirty`
  itself is `Set<string>`: `editor/sections.ts`, the plugin API's read-only view and a dozen tests
  build or edit the set directly, and `tests/` is not type-checked at all.
- **Text encoding.** `StringTable.encoding` (`text/encoding.ts`, `TextEncoding`) is how the string
  table's bytes spell characters — the file carries no note of it. `decodeStrings` guesses from the
  whole table's bytes unless told (`detectTextEncoding`: valid UTF-8 wins outright, else every legacy
  encoding that decodes cleanly is scored by the share of non-ASCII text in its own script; the two
  single-byte pages, which decode anything, are told apart by where the high bytes sit in a word;
  Korean beats Chinese on a tie by table order and a `preferred` list can move that), `encodeStrings`
  writes the table's encoding and `?` for a character it lacks (`unencodableStrings` lists them for
  Check Map, the Save plan and the dialog). Decoding is `TextDecoder`; encoding is a reverse table
  built once per encoding by decoding every byte and lead/trail pair (`reverseTable`). **Node's ICU
  decoders differ from the browser's WHATWG ones**: Node's `euc-kr` is KS X 1001 without the CP949
  extension (8822 syllables silently dropped) and its `windows-1252` maps 0x80–0x9F to C1 controls —
  the latter is pinned by hand (`WINDOWS_1252_HIGH`) so tests and the browser agree, the former is
  skipped in the test (`tests/encoding.test.ts`) and works in Chromium. A latin1 table both ways
  does not work: the encoder drops every character to its low byte, so Korean text opens as
  mojibake and typing Korean writes garbage. `setExtendedStrings(true)` moves the encoding to UTF-8
  (Remastered reads STRx as UTF-8 and nothing else reads it); `setTextEncoding` marks the STR/STRx
  section dirty. `create.ts` starts a new map UTF-8. `decodeTbl` (`dat/tbl.ts`) guesses the same way,
  so a localized `stat_txt.tbl` names units in its own language.
- To model a new section: add a codec in `sections/`, decode it in `parseScenario`, add a case to
  `encodeSection`, and add a `tests/chk.test.ts` round-trip. A new section in the registry also needs an entry
  in `docs/chk-format.md` and a layout in `scripts/lib/chk-reference.mjs#LAYOUTS`
  (`tests/chkReference.test.ts` fails without them): the reference's facts table, index, value and
  flag tables are generated from the registry, `create.ts`, `scenario.ts` (`APPEND_ORDER`,
  exported for it, `MAP_VERSIONS`) and the codecs' flag consts by
  `npm run docs:reference`; the layouts are written in that module and held to the encoders by
  the test (sizes for every section, offsets for UNIT/THG2/DD2/MRGN/UPRP and the UNIS/UPGS/TECS
  columns). The index's "Holds" column is each page's first sentence, so the prose stays in the doc.
- `create.ts` builds a fresh scenario (File ▸ New) with every section the game requires: the three the
  editor never models — `IVE2`, `VCOD` (StarEdit's fixed verification table, embedded in
  `sections/vcod.ts`; both fixture maps carry it byte for byte) and the empty CUWP slots `UPRP`/`UPUS` —
  go into `chk.sections` as raw bytes (`rawCreatedSections`), everything else is marked dirty and
  encoded on save, with the settings tables (`unitSettings`, `upgradeSettings`, … `wavs`) non-null on
  their defaults and only the Brood War (`x`) layouts of the revision pairs written — Blizzard's own
  Brood War maps carry no UNIS/UPGS/TECS/UPGR/PTEC; a hybrid file is the one with both.
  `requiredSections(fileVersion)` there (common + original layouts below 205 + `x` layouts from 63) is
  what Check Map tests a file against.
  `scenario.isom` is `null` only when the *file* had no `ISOM`; `encodeSection` then omits the section
  rather than writing a zeroed one; the same holds for `mask`, `wavs` and the settings tables.
- `mpq/scm.ts` wraps `mopaq` (≥ 1.4.0, the user's own library at `github.com/jeany55/mopaq`, published
  to npm from a `v*` tag): `.scm`/`.scx` → `staredit\scenario.chk`; bare `.chk` files are accepted.
  Non-scenario archive members are read by `readMembers`: by name where a name is known — the
  `(listfile)` plus `editor/sounds.ts#referencedMembers` (the WAV table, every `wav` action
  argument, the TrigScript entry file and manifest — the manifest's `files` list then names the
  rest through `readMembers`' second pass), probed with `slotOf`, since protectors strip the listfile
  and the sounds are then only findable by the names the scenario carries — into
  `archiveExtrasAtom`, and everything else (no name, or bytes this build cannot decode) as
  `StoredMembers` into `archiveStoredAtom`: mopaq's `members()` / `hashEntries()`, written back
  through `Creator.addStored` pinned at the same offset and hash slot, which is what keeps a
  member encrypted with the offset-adjusted key (StarEdit's extras all are) readable without its
  name. That forces the saved archive's sector size to the source's (`requiredSectorSize`) and
  the hash table to its old size; `planSave`'s fourth argument carries them (`SavePlan.stored`, a
  warning in words) and `buildMapFile`'s fifth hands them to `saveMap`. Without it, a map with no
  listfile loses every extra member on save with no warning.
  Protectors also point two hash entries at one block, or one block into another, so stored
  members can share bytes. mopaq before 1.6.1 refuses those (`InvalidMember: stored member at
  offset … overlaps another`), so the map cannot be saved at all; 1.6.1 writes them back over each other (one source archive, so
  the overlapping bytes agree) and refuses only an overlap whose bytes differ; `tests/mpq.test.ts`
  ("share their bytes") is the case. Protectors also write block entries that point past the end
  of the file, up to 4 GB out. mopaq 1.6.1 hands those over as empty members at that offset and
  pads the rewrite out to reach them — tens of megabytes of zeros, or a `RangeError` allocating
  the archive (`new Uint8Array(archiveSize)` in `assemble`, then `new Blob` in `saveBytes`). mopaq 1.6.2 leaves them out of `members()`; `scm.ts`'s
  `hasBytes` drops empty stored members on open *and* in `saveMap`, because recovery copies keep
  the members they were made with. ("past the end of the file" is the test.)
  Protectors also size the hash table to their files and fill it with nameless decoys: laid
  over it, a save had no slot for its own `(listfile)` (or a new WAV, or a build's source
  member) and mopaq threw `HashTableFull` from `assemble` — every save of that map failed,
  0.17.0's counts, 2026-11-19 (1 user × 6). `fitStored` (in `saveMap`, and `planSave` for the
  dialog's warning and `PlannedStored.dropped`) now counts the room first; short, it keeps only
  the stored members a name reaches — `unreadable`, or a name the scenario refers to *now*
  (`referenced`, passed by every caller as `referencedMembers`, lazily where it needs a parse:
  Repair may have mended STR after the open, so a sound name can appear later) matched by the
  entry's two name hashes (`stored.ts#entryNames`) — and with none left writes a fresh table.
  Then it drops the `(listfile)`; past that it throws a plain message. The game opens a member
  only by a name from the scenario, all of which `readMembers` probed, so nothing playable is
  lost. Why not grow the table instead: a copy of the table tiled k times keeps every lookup
  (the probe walk mod N is the same), a mopaq change not made yet. `api.document.archive`
  (`unreachable`, `dropUnreachable({ asOpened })` → `{ count, undo }`) lets Repair offer the
  same drop on open (`tests/mpq.test.ts` "no room", "come to name"; `tests/plugins.test.ts`).
  `saveMap`'s options are compression (`none` / `zlib` / `pkware`),
  StarEdit-style encryption, sector size (4096, Blizzard's) and the listfile; `loadMap` reports how
  `scenario.chk` was stored (`scenarioInfo`, from `archive.fileInfo`). PKWARE is what StarEdit and the
  game's own maps use (fixture flags `0x80010200`), so it is the one compression every build reads; zlib
  needs 1.16.1+.
- **Modelling a new section** (checklist): a codec under
  `sections/`, decode it in `parseScenario`, a case in `encodeSection`, its name in the `MODELLED`
  tuple (`MODELLED_SECTIONS`, the `SectionName` union), and a round trip in `tests/chk.test.ts`. An
  optional section is `null` in the model when the file had none; never write a zeroed one.
- **The byte-for-byte suites need `fixtures/maps/*.scx`**: `tests/chk.test.ts`, `save.test.ts`,
  `settings.test.ts`, `data-settings.test.ts`, `trigger.test.ts`, `briefing.test.ts` and
  `cuwp.test.ts` re-encode Blizzard's maps and skip without them, so a green run on a clone (or CI)
  has not exercised them. Run them locally before changing anything under `src/formats/`.
- **The public docs' split.** `docs/chk-format.md` is the format and what the two games do with it,
  and says nothing of what scmJS does: no "In scmJS" row, no "scmJS writes…" sentences. Everything
  the editor does with a file lives in `docs/file-formats.md` (what Save keeps and rewrites, the
  archive, revisions, protected maps, how the text encoding is guessed, how an overflowing `STR` is
  packed, `IOWN` kept equal to `OWNR`, when `CRGB` is written). The one mention in the reference is
  the intro's link there. The `ISOM` explanation is the appendix *The isometric record explained*
  at the end, after every section's entry.

### The reference's extras: ISOM model, examples, pictures, chk.ksy

`docs/chk-format.md` explains ISOM in full (lattice, words, values, 14 shapes, worked
example, diamonds → tiles, per-tileset value tables), the CV5 group record under MTXM, STR
control codes and layout facts, a UNIT/STR/ISOM hex example each, VCOD's SHA-256, and a
"How the sections fit together" page. Everything that can be generated is: `npm run
docs:reference` also writes `docs/images/{isom-lattice,isom-shapes,isom-example,chk-references}.svg`
(`scripts/lib/chk-diagrams.mjs`, sized for the site's ~760 px column — wider pictures shrink
their labels to unreadable) and `docs/chk.ksy` (`scripts/lib/chk-kaitai.mjs`, from `LAYOUTS` —
every row needs a `field` or an explicit `id` — plus the trigger record and enums).

Facts found on the eight fixture maps and pinned by `tests/chkReference.test.ts`:
- a diamond's value is stored 8× and the copies always agree; bits 0/15 always clear;
- the flag nibble is fixed by position (`isomWordFlags`), **except** that ground the map was
  started with and never repainted has flags 0 — one flat value per map. Read a word's owner
  from its position, not its flags;
- ISOM shape semantics (`ISOM_SHAPES`, quarters O/I/edge) agree with flat neighbours; which
  terrain of an edge set is outside/inside (`ISOM_EDGE_SETS`) comes from the brush's
  `isomTables` (test needs the tilesets); the worked example is what `paintIsom` paints;
- STR: 1024 slots, unused ones point at one 0 byte right after the offsets; MASK all 0xFF;
  VCOD identical to `defaultVcod()`.
Chkdraft's shape names for the inner corners ("jut in N" etc.) are inconsistent with the
neighbours, so the page describes shapes by which way the corner points.

`chk.ksy` was checked ad hoc (not a dependency): `kaitai-struct-compiler` 0.11 (npm, JS
build) compiles it to JavaScript and Python, and the generated JS parser read all eight maps
with no disagreement against `parseScenario` (units, sprites, doodads, locations, triggers,
strings, ISOM, MTXM). Redo that after changing the generator.

It also has a "Protected maps" page (container tricks, section tricks, a reading
checklist) and hex examples for THG2, DD2, MRGN, FORC, PUNI and UNIx (`recordDump` in
`chk-reference.mjs`, from the real encoders; the "is up to date" test covers them). The
game-behaviour claims on the Protected maps page are the ones the reader, the registry's
combine modes and the Repair plugin's findings already make; the game's own reads are in
*What the game does* below.

More pictures from the same module: `chk-repeats.svg` (the three combine
modes; its section lists come from `SECTION_SPECS`, so `chkDiagrams` takes `defs`),
`chk-doodad-layers.svg`, `chk-tile-lookup.svg` (schematic — no tileset pixels, which would be
Blizzard art in the repository), and byte rulers for UNIT, THG2 and MRGN drawn from `LAYOUTS`
(`recordRulerSvg`; each field needs a short label in `RULER_LABELS` or it throws) plus the
trigger record from `CONDITION_FIELDS`/`ACTION_FIELDS`, which `docs/triggers.md` shows too.
`chk-diagrams.mjs` and `chk-reference.mjs` import each other; that is safe only while neither
uses the other's exports at module scope. Rendered to PNG for checking with Playwright's
headless shell (`page.setContent(svg)` + element screenshot); labels that do not fit their box
go under it with a leader, staggered.

### What the game does: `scripts/lib/chk-game.mjs`

The reference's game facts (the game's half of Size, Read by, Required, More than one copy, the
index's Map list / Melee / Use Map Settings columns, the "game reads" and "game sizes"
blocks, and the pictures `chk-load`, `chk-reads`, `chk-walk`, `chk-repeats`, `chk-vcod`,
`chk-unit-path`) come from `chk-game.mjs`, **not** from `SECTION_SPECS`. It records
StarCraft 1.16.1: the loader was read from a decompile of the game and every claim that
mattered was run through a copy of the game's own code on 55 probe maps plus 26 variants.
That evidence is private and stays out of every repository (`~/github/scm-sim-reader/
chk-ledger/` LEDGER/LOADER/VCOD/DIFF.md, `chk-run/RESULTS.md`); the docs describe behaviour
in their own words, never code or addresses. `tests/chkReference.test.ts` holds the table
to the registry (every section placed once, editor-only = never read, exact sizes =
registry sizes). The VCOD pseudo-code on the page was run over the probe scenarios and
gives the reader's hashes, including the two the game refused.

The shape of it: the game walks the headers into a list, then runs fixed tables of
(name, handler, required) per revision and pass; table order decides handling order,
file order only orders copies. Passes: map list (9 sections, all required, also re-run at
game creation and start) → "Invalid Scenario" + "unreadable" if VER ≤ 59 else
"Expansion Set" whatever the fault; game start (melee: STR MTXM THG2 UNIT [+COLR at 205];
UMS adds MASK, settings, PUNI, UPRP, MRGN, TRIG) → "Error loading scenario file."; briefing
(STR MBRF) → result ignored. Sizes are exact except MTXM ≤ 131072, FORC ≤ 20 (zero-padded),
STR/MASK any; records whole. VCOD hashes only OWNR+SIDE (12 × 36-byte lobby records).

Where the editor follows the game:
- `requiredSections(ver, game = "ums")` in create.ts: `REQUIRED_SECTIONS` is what every game
  needs (map list + melee start), plus COLR from 205, plus TRIG, which only Remastered's map
  list needs (the editor follows Remastered there); `"ums"` adds `REQUIRED_UMS_SECTIONS`
  (MASK PUNI UPRP MRGN) and the original five below 205 or the `x` five from 205. A
  hybrid does not require the `x` tables. Check Map: missing "melee" sections are an
  error; missing UMS-only ones a warning, an error when the map has triggers.
- MRGN is written at exactly `locationSlots(fileVersion)` records (64 below 63, 255 from
  63), padded or cut; `setMapVersion` marks MRGN dirty and grows the model when the count
  changes; `locationCapacity` / `firstFreeSlot` stay inside it; Check Map errors on a used
  location past it. `tests/maps/original.scm` has MRGN 1280.
- Combine modes: MRGN `last`; the six costs tables `entries` (`EntryLayout` on the spec,
  `reader.ts#layEntries`; plugin API type `CombineMode` has the value, an addition).
  `readPair` in scenario.ts: 205+ reads `x` alone; 59/63 read the original then the `x`
  one on top — costs tables entry by entry (`lay*Settings`), restrictions replaced whole.
  The one approximation: weapon columns go with the unit types that fire them (units.dat),
  so the parser takes them whole from a later copy that customises any unit type.
- Settings dialogs' "beyond the original layout" hint keys on whether the file writes
  the `x` table, not on `VER`.
- STR keeps `minimum: 2` (Remastered's rule) on purpose.
- Remastered was played with twelve probes (the user's maps folder `CHK/Remastered/`,
  CHECKLIST.txt). Eleven matched 1.16.1. The one difference: a map
  with no TRIG is *Invalid Scenario* in Remastered's map list, melee included
  (`REMASTERED_NEEDS` in chk-game.mjs; the page's "Which game" lists the eleven). STR
  decoys differ too (above).

Remastered's loader read (1.23.10.13515 dump + Ghidra; private ledgers
`~/github/scm-sim-reader/chk-ledger/REMASTERED-{loader,strings}.md`, tables in
`remastered/chk-tables.txt`). Same machinery and tables as 1.16.1, plus: VER 64 (= 63's
lists, no BW) and 206 (= 205's, needs BW), each with STR (o) + STRx (o) in every pass; the
map-list pass adds TRIG (required, size % 2400, scans for EUD Deaths/Set Deaths) and CRGB
(optional, exactly 32) for all five versions; after the map-list pass no string table →
fail. STR < 2 / STRx < 4 passed over; STRx after STR (table order). Per-string decoding:
UTF-8 → CP949 → Windows-1252, STRx included. DIM > 256 refused; MASK capped at 65,536;
UNIT start location owner ≥ 8 ignored; COLR values ≥ 12 skipped; CRGB mode ≥ 3 copies the
third byte into the lobby colour choice, but probe R13 played every Palette slot in its COLR
colour — the byte makes no difference in a game. UMS TRIG handler obfuscated (not read).
The page's "Where Remastered differs" and `REMASTERED_VERSIONS` / `REMASTERED_SECTIONS`
in chk-game.mjs carry it.

What the editor does with it:
- CRGB Palette slots get `[0, 0, COLR]` (zeros would be harmless too, R13), Check Map warns on
  COLR ≥ 12 (`settings.md`). Drawing a Palette slot from the third byte is wrong (R13).
- VER 64 is `MapVersion` "remasteredHybrid" (label "Remastered 1.21+ without
  Brood War"); `isRemasteredRevision` (64, ≥206) gates STRx in `setMapVersion`, the Map
  Revision dialog (which offers 64 only to a file that already is one) and Check Map's Ogg
  warning. Every numeric `fileVersion` test treats 64 like 63, as the game does.
- `parseScenario` takes STRx only at VER 64/206 (or when the file has no STR
  at all, so the text still shows — Check Map then errors "strings are in STRx"); an unread
  STRx is never dirty, so it is written back byte for byte. Check Map notes the decoy. STRx
  registry `minimum: 4`.
- The editor guesses one encoding for the whole table (`detectTextEncoding`); Remastered
  decides per string (UTF-8 → CP949 → 1252), so a table mixing UTF-8 and CP949 strings reads
  differently.
- Check Map: CRGB ≠ 32 bytes, DIM > 256 and TRIG ≢ 0 mod 2400 are map-list refusals.

Editor audit against the game (private evidence in
`~/github/scm-sim-reader/editor-audit/`, findings C1–C14):
- `setMapVersion` calls `addMissingSections`: every `requiredSections(newVer)` name and both
  halves `revisionSections` wants are marked dirty when the file lacks them (null settings models
  take the defaults first). Without it, a new map or a 205 map moved to 59/63/64 is saved without
  UNIS/UPGS/TECS/UPGR/PTEC and refused at the start of a UMS game (run: AUD V59/V63/C59).
  `tests/support/testMaps.ts` marks those five by hand, so the committed maps do not show it.
- STR offsets are u16 in both games; past 64 KB they wrap silently (AUD S64K: 126 of 700 strings
  wrong). `layoutStrings` / `stringTableOverflow` in `sections/strings.ts`: the layout is unchanged
  unless it overflows, then the longest blob goes last (only a string's start must fit). Save
  (`saveDocument`) throws `strOverflowText` before writing, so the file on disk stays good; Check
  Map has the same error. Internal round trips (`parseScenario(serializeScenario(…))` in sync, tab
  copies) still wrap — they cannot refuse.
  Checking every save refuses untouched maps: a file's offsets may point partway into another
  string (suffix sharing); decoded, each is its own string, and laid out separately a 40 KB
  table "overflows" by 199 strings. So (1) Save and Check Map ask `unreachableStrings(scn)`,
  0 unless `STR ` is dirty; (2) the fallback layout (`packed`) also points every string whose
  bytes end another's into it (`suffixHosts`: sort by reversed bytes, a suffix precedes what it
  ends), so any table decoded from a file fits once edited; (3) STRx takes `packed` when
  its plain layout runs past 64 KB, which only overlap produces. The plain layout is the
  first choice, so ordinary saves and `tests/maps/` keep their bytes.
- Check Map has no "STR holds 1024" error: 1024 is StarEdit's table, the game reads string 1500
  (AUD S1500). STRx keeps its 65,535 check.

### How the reference is worded, and where its evidence is recorded

`docs/chk-format.md` states each rule once, in the present tense, and says which game it
holds for. It does not say how the rule was learned: no "(found playing Remastered)",
"(checked against 1.16.1)", no accounts of a test map and what it showed, no "has been
studied" or "still open". Those read as a lab notebook, and the user asked for them to go
(2026-12-04). The **Sources** paragraph at the top is the one place provenance is
mentioned; what has not been tested is one "Not tested:" sentence in the section's entry
(only `CRGB` has one). The same goes for vocabulary: the game *rejects* a map, *skips* a
name or a copy, *accepts* a length, *pads* with zeros, writes copies into a *buffer* —
not "refuses", "passes over", "takes", "fills out", "space". The generated rows
(`COPY_RULES`, `REMASTERED_*` in `chk-game.mjs`, `gameSizeText` and the sizes table in
`chk-reference.mjs`) and the diagram captions use the same words.

A second pass (2026-12-04, PR after #325) cut the repetition. What it settled:

- **One home per rule.** A rule is stated in the entry of the section it belongs to; the
  overview parts (*Lengths*, *Repeated sections*, *Where Remastered differs*, *Protected
  maps*, *When a map will not load*) name it in a line and link. Before, the 1-byte `STR`
  copy was told five times and the required sections listed in six places.
- **The rows.** Name, Size, Read by, Required, More than one copy. The old *The game
  accepts* row is folded into Size (`sizeText` + `gameSizeText`: "Exactly 12 bytes. The game
  rejects any other length."), the *In scmJS* row is gone, and the copies row is left out
  for a section the game never reads. `COPY_RULES.last` is the bare rule; that every copy
  must still be the right size is said once, under *Repeated sections*.
- **"Entry" and "this reference", not "page".** The docs site makes every `##` its own
  page, and on GitHub the whole file is one, so "page" is wrong in one of the two wherever
  it is used. A section's part is its *entry*; the whole document is *this reference*.
  Each entry therefore has to stand alone: its rows state its own rules in full.
- **No "Remastered does the same".** *Where Remastered differs* opens by saying the two
  games agree except for its list, so an entry mentions Remastered only where it differs.
- An entry's intro does not restate its rows (who reads it, whether it is required).
  "Abilities", not "technologies". Text codes and player types are printed with a colon or
  a comma where the UI strings have a dash (`textCodeTable`, `valueTable`).

The evidence the page no longer carries, by claim (R-numbers are the Remastered probes in
the user's maps folder; the 1.16.1 runs are the ledger in *What the game does* above):

- **Read in Remastered's loader and played:** the per-string encoding with the loose
  Korean test ("Ärger Don’t" → Hangul on an English client, probe R6), `<MISSING>` for a
  string outside the table, the map list's uncut name and description and the lobby's
  31 UTF-8 bytes, a colour code carrying over a line break, a force name's 29 bytes.
- **Played in Remastered only (not read in its code):** a map with no `MBRF` starts with
  no briefing; a Marine placed on water is removed with the warning; Ogg Vorbis from a
  Play WAV in a `VER` 205 and a 206 map; `CRGB` Custom in `VER` 63, 205 and 206 (59 and
  64 not played); Random and Player choice in `VER` 63 only, where one game dealt Black;
  Palette under `COLR` in 206 (R13) and by its third byte in 63. Every one of these was a
  single-player game against computers.
- **Read in Remastered's code, not played:** the bottom rows of `MTXM` made unwalkable,
  `THG2` reading only flags 0x1000 and 0x8000, the `STRx` minimum of 4, `VER` 64 or 206
  with no string table.
- **1.16.1 only:** `UPRP` slots used by a plain Create Unit; `MRGN` boxes used as stored
  (inverted across, and across and down). In Remastered only Bring on an inverted box was
  played.
- Of the thirteen "same in Remastered" rules the page used to list, the twelve probes
  confirmed nine (lengths, 1.00 with 255 locations and no `MASK`, no `COLR`, start
  locations from the last `UNIT`, the cloaked Ghost, `UNIx` over `UNIS`, a never-read
  section past the end of the file, the `SIDE`/`UNIT` slot rules, the unplaceable unit);
  what a melee game keeps, `VCOD`, the `MRGN` sizes and the settings tables' lengths come
  from the loader read alone.
