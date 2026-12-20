# Scenario settings and CUWP

### CUWP (`src/formats/chk/sections/cuwp.ts`, `src/editor/cuwp.ts`, `dialogs/CuwpDialog.tsx`)

`scenario.cuwp` is UPRP (64 `CuwpSlot`s of 20 bytes: valid-state bits, valid-field bits, owner,
hit points / shields / energy as percentages, resources, hangar, state bits, four unused bytes) and
`scenario.cuwpUsed` UPUS (StarEdit's 64 "in use" bytes), both `null` when the file has no section
and modelled on a new map. The *Create Unit with Properties* action stores the slot **1-based** in
`target` (`triggerDefs.ts` kind `cuwp`; the Classic editor's widget lists slots by `cuwpSlotLabel`
and opens the dialog with `payload.slot`). `editor/cuwp.ts`: `readCuwp` / `applyCuwp` (a
settings-style transaction that marks UPRP and UPUS only when they change; a file with no UPUS gets
one only when a tick goes on), `cuwpUsage`, `cuwpSlotView(s)` / `patchCuwpSlot` / `patchCuwp` (the
plugin API's `tx.cuwp` and `settings.cuwpSlots`). Check Map warns on a slot out of 1..64 and notes a
slot that sets nothing. `tests/cuwp.test.ts`.

### Scenario settings (`src/editor/settings.ts`, `src/formats/chk/sections/{players,settings}.ts`)

The Map Revision, Player Settings, Force Settings, Player Colors and Unit Settings dialogs edit the
scenario directly — each dialog is its own OK / Apply / Cancel transaction, as in StarEdit, and
hands over no change list; `commitSettingsAtom` finds what the OK wrote by diffing against the
map's tables baseline and records it as one history entry (`clipboard.md`, "Dialog undo"). They read a working copy through `useScenarioForm(scenario, read)`
(re-read whenever the scenario *object* changes, so a `?dialog=` deep link that opens before the
startup map exists fills in, and a dialog left open across File ▸ Open does not write stale values),
write back through the `apply*` functions in `editor/settings.ts` (which `markDirty` only what
changed), and end with `commitSettingsAtom` — it sets modified, bumps `settingsRevisionAtom` (what the
dialogs and Map Properties subscribe to) and the units/doodads revisions, since colours reach every
drawn sprite. Strings the dialogs need (force names, custom unit names) go through `internString`:
an identical entry is reused, otherwise one is appended — never overwritten, because the old index
may be shared with a trigger.

Sections: OWNR is always written together with IOWN (StarEdit's copy, decoded into
`scenario.editorPlayerTypes` — `applyPlayerSettings` sets both, `encodeSection` writes IOWN from it,
and Check Map warns when a file's two disagree); `playerRgb` is CRGB
(Remastered: an RGB triple and a `ColorMode` per playable slot; `null` = no section, and Player
Colors drops it again when every slot is back on `Palette`). A Palette slot shows its **COLR**
colour in Remastered: probe R13 (single player) gave Palette slots third bytes Blue /
Orange / Pink and every player played in its COLR colour, although the loader copies that byte
into the lobby colour choice (reading the code alone said otherwise — trust the played result).
`applyPlayerColors` → `playerRgbFor` still writes `[0, 0, COLR]` into Palette slots
(`withPaletteBytes`) so the file does not contradict itself; `applyPlayerSettings` and
`patchPlayer` route colour changes through it. COLR ≥ 12 (`CLASSIC_COLORS`) is a wrong colour in
1.16.1 and skipped by Remastered; Check Map warns. Custom played in a game (F09 VER 206, F10
VER 205: magenta Marine); Random / Player choice not yet played. — `displayColorHex` is the colour a slot shows
anywhere in the chrome and `playerTeamColor` what its sprites are painted with (`TeamColorSpec`: a `tunit.pcx`
row for ids 0–13 and Cyan (14, the file's row 15; its row 14 repeats Pale Yellow), else an RGB — Pink … Black
(15–21) and any CRGB custom colour — for which
`teamColor.ts` synthesises a ramp and `sprites.ts` draws through a palette copy with slots 8–15 overridden,
since the tileset palettes have no pink to remap to; `tests/team-color.test.ts`). `unitSettings` is
one model for UNIS (100 weapons) and UNIx (130), read from whichever the game reads for the file's `VER` when both exist (see *Pairs that disagree* below); `unitSettingsSections`
decides which to write (the file's revision plus whichever it already carries, so a hybrid map keeps
both). `unitAvailability` is PUNI, player-major (`puniIndex`). Both are `null` when the file has no
section (a new map has them). The upgrade and technology tables follow the same pattern:
`upgradeSettings` is UPGS (46 upgrades) / UPGx (61, plus one pad byte after the use-default column),
`upgradeRestrictions` UPGR / PUPx (player-major max / start levels over a global default pair,
`upgradeIndex`, `upgradeLevels`; `DEFAULT_UPGRADE_MAX` is upgrades.dat's `maxRepeats`, what StarEdit
writes for a fresh map), `techSettings` TECS (24 techs) / TECx (44), `techRestrictions` PTEC / PTEx
(`techIndex`, `techState`). The model is always the Brood War width and the original-layout encoders
trim it (`decode*` re-strides the per-player tables). `revisionSections` in `scenario.ts` chooses
which of a pair to write — the revision's plus whichever the file (or its dirty set) already has —
through `unitSettingsSections`, `upgradeSettingsSections`, `upgradeRestrictionSections`,
`techSettingsSections`, `techRestrictionSections`. `wavs` is the WAV table (`sections/sounds.ts`,
512 string indices of `staredit\wav\…` paths; the files themselves are archive extras). Defaults
for the dialogs come from `assets.upgrades` / `assets.techs` (`upgrades.dat`, `techdata.dat` — decoded
in `dat.ts`, optional like `weapons.dat`). `tests/data-settings.test.ts` pins the codecs, the
re-striding, the new-map section set and byte-for-byte re-encoding of the fixture maps. `setMapVersion` rewrites VER/TYPE and flips `strings.extended` (STR ↔ STRx: both names go
dirty and the inapplicable one encodes to `null`, which `serializeScenario` treats as "drop").
The Map Revision dialog also carries the text encoding (`MapVersionView.textEncoding`,
`changeTextEncoding`, `tx.setTextEncoding` on the plugin API): the select is disabled with STRx
ticked (UTF-8 is forced), and the hint under it counts what the *chosen* encoding would lose
against the live table (`unencodableStrings` over `{ ...scenario.strings, encoding }`). See
`chk-format.md` for the model. This dialog is also the worked example of the translation
pattern (`i18n.md`): every string goes through `useT()`'s `t`, the encoding labels through
`translate()`.
Map Properties also changes the tileset: `editor/tileset.ts#changeTileset` (ERA, the terrain laid
again with `flatTerrain` and ISOM to match, the doodads and their overlay sprites dropped — or
`keepTiles` for ERA alone) through `changeTilesetAtom`, a whole-document transaction like Resize
(`afterWholeDocumentChange` records a `whole` undo entry — see `clipboard.md` — and bumps every revision; `tilesetFileNameAtom` reads
the settings revision so it re-derives from the mutated ERA). The dialog `ensureTileset`s the new
graphics first so the fill uses real tile ids.
Upgrade / Technology Settings (`DataDialogs.tsx`) share `CatalogueList` (a race-grouped id list) and
follow Unit Settings exactly: `useScenarioForm(read*Settings)`, in-place typed-array edits plus a
`bump`, `apply*Settings(clone…)`, `commitSettingsAtom`; the per-player rows show the effective value
through `upgradeLevels` / `techState` while on Default.
Unit Settings shows dat defaults for a type on "use default" and seeds its row from them when the
tick comes off; `units.dat` also yields `buildTime`, `armor`, `groundWeapon`/`airWeapon`
(a turreted vehicle's weapons live on its subunit) and `weapons.dat` ships as `assets.weapons`
(optional — an older extraction shows weapon defaults as 0). `tests/settings.test.ts` pins the codecs,
the section choice per revision and byte-for-byte re-encoding against the fixture maps.

**Races a data set adds.** Player Settings' race column is a plain `Select` over
`data/races.ts#raceOptions(value, races)`: the game's eight (StarEdit's order), the set's declared races
(`dataSetRacesAtom`), and the slot's own byte as `t("Race {n}")` when neither has it — so a 69 the map holds stays
selected and `applyPlayerSettings` (which diffs) leaves SIDE clean.
`playerSlotViews().raceName` and `mapStatistics().players[].race` are `dataSetRaceLabel` (English: the set's name or
`Race {n}`); the Statistics dialog shows `raceText` (translated) from the scenario byte.

### Pairs that disagree (`scenario.ts#readPair`)

Such files exist — a fixture the user added, `(8)Ashworld Hunters.scm`, is `VER` 59 (original
StarCraft) carrying all five `x` sections as well, with UPGR ≠ PUPx (184 uses-default flags) and
PTEC ≠ PTEx: an editor wrote the Brood War sections once and later changed only the original ones.
Taking the `x` section whenever it is present does not work: for such a file the dialogs show
settings the game does not use, and the first save that dirties the pair writes those stale values
over the real ones in UPGR / PTEC.

`readPair(fileVersion, original, expansion, decode)` picks by revision, the rule `isExpansion`
states for *writing*: `VER` ≥ 63 reads `x`, below reads the original. Below 63 with both
present, the `x` section is decoded first and the original decoded **over** it (every decoder
takes an optional `over` model), because the original is the narrower table and the columns only
`x` has — upgrades 46–60, technologies 24–43, weapons 100–129 — would otherwise go back to
defaults the next time the pair is written. Untouched sections are still emitted verbatim; a
dirtied pair is written both ways from the one model, so the secondary comes out in step with the
primary (which changes its bytes exactly where the file's two disagreed, on purpose).

Tests: `tests/data-settings.test.ts` builds such a file from the codec (runs in CI) for both
revisions and the write-back; the fixture loop requires byte-for-byte only of the section the
game reads, plus "the saved file parses to the same settings" and "saving it again changes
nothing". Expecting every present section byte for byte after marking it dirty
cannot hold for a file whose two sections disagree unless both are modelled separately, which
nothing needs.

CRGB on VER 59/63/64 (probe R3/R3b played, Hybrid, SP): Custom → the RGB; Palette → the colour
number in the triple's third byte (Orange played orange; the number is Remastered's, which `PLAYER_COLORS` has
followed for 14–21 since #331 — read out of the executable's colour switches, then played in probe R14 (2026-12-19,
VER 63, SP: all of 12–21 show in the lobby and in the game as named; 22 shows Random and deals a random colour). Before
it 14 was "Pale Yellow II" and Cyan … Navy sat one higher, so the byte written for those named the next colour
in the game); Random and Player choice → random each game (the
lobby shows both as Random). No COLR is read in those revisions, so `playerRgbFor(colors, rgb, fileVersion)`
writes CRGB whenever a colour is not the slot's own there, and `changeMapVersion` re-runs
`applyPlayerColors`. In 205/206 COLR overrides the Palette byte (R13). 1.16.1 reads neither in 59/63.

**Upgrade / technology names and entries past the format (C7 audit).** `namesFromAssets` takes the mod's own lists
(`assets.nameTexts`, see `gamedata.md`) over the labels, `rez\stat.txt` where `stat_txt.tbl` has no entry, and
`cleanLabel` cuts at the first line break (five Cosmonarchy techs' labels point at button tooltips: "Hijack (C)Leaps to
the target…"). `LoadedNames.upgrades/techs/weapons` are as long as the table (Cosmonarchy 100/100); `upgradeTypeCount()` /
`techTypeCount()`. The dialogs list every one; ids ≥ `UPGRADES_BW` / `TECHS_BW` get `CatalogueItem.group` = the set's
name (a heading after the races, no "unused" badge) and the sentence "No per-map settings for this upgrade/technology"
instead of the form — the sections stay 61/44. The tech dialog's title is `techLabel`, not `TECH_NAMES[sel]` (StarEdit's,
never the set's). `api.names.upgrades()/techs()` still list 61/44 (the audit's design question).
