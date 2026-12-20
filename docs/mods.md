# Mods

A Brood War *mod* is the game with other data: other unit tables, animation scripts,
pictures, sounds, strings and AI, and in the larger mods other code as well, through
plugins or edits to the game's program. scmJS reads mods in the form their makers ship
them. It can also turn a mod into a folder of text and pictures that you can edit in any
editor, keep in git, and pack back into the files the community's launchers load.

Everything here works on your own copy of the game and your own copy of the mod. Nothing
is uploaded, and nothing a mod carries as a program is run on your computer: its plugins
run only inside the game that the play page and the engine's bot runners play.

## Three ways in

A mod can be worked on from the command line, played on the play page, and given to the
editor to make maps for.

**The command line.** `scmjs mod` reads a mod from what it ships as — a folder of files,
an `.mpq`, a self-executing `.exe` or a `.zip` — says what it is, unpacks it into a folder
of text, checks it, compares two versions, packs it again and hands it to the play page.
[The commands](#the-commands) go through each.

**The play page.** The play page at scmjs.dev/play plays a mod from your own copy of
StarCraft, 1.16.1 or Remastered. Add it once (Game Menu ▸ Mods ▸ Add a Mod…: the mod's
folder as its makers ship it, an `.mpq`, a self-executing `.exe` or a `.zip`), and the
page keeps it, runs its plugins and FireGraft project inside the game, seats bots made for
it, and writes the mod into every replay it saves. [On the play page](#on-the-play-page)
has the details. `scmjs mod play` hands a mod to it from a terminal, with a map and a bot
made for the mod if you like.

**The editor.** The editor makes maps for a mod through its [data
sets](game-data.md#data-sets-made-from-a-mod): Help ▸ Game Data… ▸ Add a data set… takes a
folder of the mod's archives and loose files and lays them over the game's. Its tables are
read at any width, so its new unit types are in the palette with their names and pictures,
under the race the mod gives them. Upgrade and technology settings, the trigger editor's
unit lists and the trigger text use the mod's names. A map saved with it remembers the
data set, and every export, share and Test Map build carries it. The folder holds `.mpq`
archives, a mod's self-executing `.exe` (read for its archive, never run) and the game's
paths; a mod that ships as a `.zip` is unzipped first. A replay of a mod opens in the
editor too, and plays with the mod your browser keeps from the play page ([Replays of a
mod](guide.md#replays-of-a-mod)).

With the mod's data set in use, the ground and pictures its tilesets add can be laid. The
Tile tab's filter lists the groups the mod adds, and its sheet shows them as the mod's
artist drew them, a group a row: drag over a building, a ruin or a run of wall to pick it
as a block, and the Tile brush lays it whole, or repeats it along a drag. Its pieces view
learns from a folder of the mod's maps which parts of the sheet they lay whole, and lists
them as pieces to pick, each picture once however often the tileset repeats it. The Rect
brush lists the game's terrains the mod repeats at another height, and the pairs the open
map lays as ground ([Ground a mod adds](guide.md#ground-a-mod-adds)). Where a mod's
tileset holds another tileset's ground copied in, the Isometric tab can lay that ground
with the other tileset's own brush, cliffs and edges included ([Terrain from other
tilesets](guide.md#terrain-from-other-tilesets)); a plugin can hand the editor the exact
pairs of tiles the mod meant ([`provideBorrowTable`](plugins.md#api-terrain)).

You do not need to install anything just to look at a map made for a mod. Opened without
the mod, the map shows the terrain the data set in use lacks as hatched tiles. A notice
offers to switch to the mod's data set if it is installed here, or to draw from the mod's
folder of loose files straight away ([Terrain the data set has not
got](game-data.md#terrain-the-data-set-has-not-got)).

**The Mod Editor.** To change the mod itself, install the [Mod
Editor](https://github.com/scm-js/plugin-mods) plugin from Plugins ▸ Browse Plugins…. File
▸ Open a Mod… opens a mod's folder, an `.mpq`, a mod's self-executing `.exe` or a `.zip`
in a panel under the map, where its tables, strings, pictures, sounds, animation scripts
and AI scripts can be edited. Dropping the mod's folder on the editor opens it too; the
status bar counts the folder's files while the editor reads them. A dropped folder is read
whole. A folder chosen in the browser's folder picker is not: the browser silently holds
back `desktop.ini`, shortcuts and, on Windows, whole file types (`.ini`, `.cfg`, `.dll`)
([what a folder pick leaves out](plugins.md#what-a-folder-pick-leaves-out)). If a mod has
such files of its own, such as a plugin's `config.ini`, drop its folder instead of picking
it. While the mod is open, the editor draws from its files as they are now: change a
unit's hit points and Unit Settings shows the new default. The Mod Editor saves the mod as
an MPQ or as the folder of text `scmjs mod unpack` writes, and plays it on the play page.

## A mod as a folder

`scmjs mod unpack` writes a mod as a folder like this one:

```
mymod/
  mod.json              the mod's name, version, authors and licence, and what the folder needs to pack
  README.md
  tables/units.txt …    the unit, weapon, flingy, sprite, image, upgrade, technology, order,
                        sound, portrait and campaign tables, as PyDAT's text
  strings/stat_txt.txt  the string tables, as PyTBL's text (images.txt, sfxdata.txt, unitnames.txt …)
  iscript/iscript.txt   the animation scripts, as PyICE's text (a mod may have several)
  ai/aiscript.txt       the AI scripts, aiscript.bin and bwscript.bin, as PyAI's text
  overlays/unit/terran/marine.lob.txt …   the overlay offsets, as PyLO's text
  graphics/unit/terran/marine.png …       each GRP as a PNG sheet
  sounds/sound/…        the WAV files, as they are
  grafts/Units.txt …    GPTP's .graft files (requirements, buttons), as graftc's text
  maps/…                the mod's maps
  plugins/, Firegraft/  the mod's code and FireGraft files, as they are
  files/…               every other file of the game the mod changes, as it is
```

The texts are PyMS's own dialects, so a table exported here reads in PyDAT and the other
way round, and the same for PyTBL, PyICE, PyAI and PyLO. A few lines start with
`# scmjs:`. PyMS reads them as comments; they record what the text form cannot express
(where the game's own iscript keeps its headers, the order of its table), so the file
packs back exactly as it was. Each table entry's header line names it
(`Unit(0):  # Terran Marine`), and the AI script names units, upgrades and technologies,
with the names from the mod's own string tables, or the game's when the mod has none.

**Pictures.** Each GRP is one PNG: every frame in a cell of the GRP's size, 17 cells to a
row for a unit's facings. The PNG is an indexed picture in a named palette (the jungle
tileset's by default, or the one `mod.json` names; the mod's own `tileset\<name>.wpe` when
it has one, else your game's), with the frame boxes and the palette's name written inside
it, so the GRP that comes back is the same bytes. If you draw over a sheet in a program
that keeps its palette, only the pixels you changed are different. A picture saved in full
colour is brought to the nearest of the palette's colours when it is packed, and
`mod pack` says how many pixels moved.

**What comes back the same.** A file is written as text or a picture only when that text
or picture packs back into exactly the same bytes; the unpacker checks this by running the
packer. A file that would not is kept as it is under `files/`, and `mod.json` lists it
under `kept` with the reason. Examples are a GRP another tool encoded, which reads as the
same pictures but in other bytes, and a file that is not what its name says. So an
unpacked folder packs back into the mod it came from, file for file, and an edit to one
text changes that one file. The mod's code goes under `plugins/` as it is: its plugin
files, the plugins a patcher `.exe` carries in itself and the libraries its plugins load,
so the folder has [the mod's hash](#the-mods-hash) too.

**mod.json** holds what a person fills in (`name`, `version`, `authors`, `licence`,
`base`, the game the mod is for) and what packing needs: each table's file and layout,
each string table's text encoding, the palette, where the names came from, the files kept
as bytes, the plugins and FireGraft files and whether they were inside the mod's archive,
and the sources the folder was made from in their load order (`layers`). An unpacked mod's
file names stay as they were (`Units.graft`, `arr\units.datex`).

**Tables in other layouts.** A table may be the game's own size, DatExtend's expanded
`.dat` (PyMS's reading, more entries and a wider flingy column), or GPTP's `.datex` (more
entries again, wider columns, no header). Each is written as text in the same way and
packed back in the layout it came in, at the width its text has.

### Races a mod adds

To the game a race is a number: one byte in each player's record, in a map and in a
replay. 0 to 7 are the game's own: Zerg, Terran, Protoss, then Independent, Neutral, User
Selectable, Random and Inactive. A mod can give its players other numbers, and nothing in
its files says what those races are called (the names are in its plugin's code). So the
tools keep the number as it is and, until something names it, show it as *Race* and the
number: `Race 69` in `replay info`'s player list, in Player Settings and in Statistics.

`mod.json` names them, under `races`:

```json
"races": [
  { "id": 69, "name": "Askosi", "letter": "a", "like": 1, "units": [228, 229, 230, 231] }
]
```

- `id` is the race's number, 8 to 255.
- `name` is what it is called, up to 40 characters.
- `letter` (optional) is the letter the race's own files go by, as `game\aconsole.pcx` and
  `rez\statbtna.bin` do for `a`.
- `like` (optional) is the game's race it plays as: 0 Zerg, 1 Terran, 2 Protoss.
- `units` (optional) lists the race's unit types by their units.dat number. Which race a
  type belongs to is also in the mod's code rather than its files (an Askosi unit may
  carry the game's Terran flag), so this is the only way the tools learn it. The editor's
  Units palette lists them under the race's name, its units and then its buildings, in the
  order given. A type two races list goes to the race with the lower number; a number the
  mod has no type for is skipped.

A row with one of the game's numbers, a number an earlier row has, or no name is left out.
`mod.json` is not one of the mod's files, so naming races leaves [the mod's
hash](#the-mods-hash) as it was. `mod.json` is read from the folder you name or one folder
down (for a release that keeps the mod in a folder of its own), never from one of the
game's folders, and also from a folder `mod unpack` wrote. When `mod unpack` unpacks a new
release over a folder that names races, it keeps them. Beside `races`, the same file can
give the mod's `name` (up to 80 characters) and its makers' address (`link`, `url` or
`homepage`, an `http` or `https` address).

`mod info` lists them, `replay info --mod` names a player's race by them when the replay
does not name it itself, and `mod play --race` takes one by its name or its number.
`mod check` points it out when a mod's files suggest races of its own but `mod.json` names
none: strings past the game's own in `rez\network.tbl`, or a console picture
`game\<letter>console.pcx` or `rez\statbtn<letter>.bin` under a letter other than z, t, p
and n. That is a hint, not a finding: the check fills in no name and fails nothing for it.

In the editor, a data set added from a folder (Help ▸ Game Data… ▸ Add a data set…) takes
the races of the `mod.json` in that folder or one folder down; a plugin can name them too,
and a map made with the data set carries their names, without the `units` lists ([A map
remembers its data set](game-data.md#a-map-remembers-its-data-set)).

### Terrain a mod declares

A mod's tilesets often hold ground the game's tables do not describe: flat ground with no
terrain type, buildings and walls drawn across many tiles, another tileset's ground copied
in. The editor can find some of it by itself (the Tile palette learns pieces from a folder
of maps, the Isometric tab looks for another tileset's terrain), but every mapper has to
repeat that work, and it takes a while. A `terrain.json` beside `mod.json` says it once,
for everyone who adds the mod:

```json
{
  "format": 1,
  "tilesets": {
    "badlands": {
      "table": "1q2w3e4r5t6y",
      "terrains": [{ "name": "Plating", "group": 2466 }],
      "pieces": [{ "name": "Long ramp", "category": "Ramps", "cols": 2, "rows": 2, "tiles": [35010, 35011, -1, 35027] }],
      "borrow": [{ "source": "install", "pairs": [[1234, 35010], [1235, 35011]] }],
      "borders": [{ "source": "install", "terrain": 2, "ground": 2, "shapes": { "A,A,B,h53|L": [36130, 36131] } }],
      "copies": [{ "terrain": 4, "height": 1, "ground": { "terrain": 3 }, "pieces": [[9216, 39248], [9217, 39249]] }]
    }
  }
}
```

- `table` says which version of the tileset's tile table the numbers are for. If the
  tileset's table has changed (a new release of the mod renumbered it), the section is not
  used, and the editor says so once.
- `terrains` names flat ground for the Rect brush and the fills: each `group` is the even
  group of a left and right pair.
- `pieces` lists blocks of tiles under a name and a category, for the Tile palette's
  pieces: `cols` × `rows` tile numbers, row by row, -1 for a gap.
- `borrow` gives, for another of the game's tilesets, which tile of this one to lay for
  each of its tiles, so the Isometric tab can lay that tileset's terrain here with no
  search. A row may also carry `standIns`, the other tileset's tiles whose pair is only
  the nearest picture and not a copy; a terrain is offered only where few of its tiles are
  stand-ins, as when the editor searches by itself.
- `borders` gives the drawn border between a borrowed terrain and this tileset's own
  ground: `terrain` is the other tileset's terrain, `ground` this tileset's, and `shapes`
  the tiles to lay for each shape of the border, the likeliest first. The shapes are named
  as the editor reads a border: its four sides and which half of a two-tile rect the tile
  is. You do not write these by hand; the editor learns them from the mod's maps and
  writes them (see below).
- `copies` gives the pieces of [copied terrain](guide.md#copied-terrain): for one of this
  tileset's terrains (`terrain`) held again at a height (`height`: 0 low, 1 mid, 2 high),
  the ground its pieces are drawn to meet (`ground`: a terrain of the tileset, or
  `{ "pair": group }` for an untyped pair of flat ground), and which tile stands for each
  piece of the terrain's edge (`pieces`, pairs of tile numbers). A tileset with such a row
  uses it in place of what the editor would find by itself for that terrain and height.

`terrain.json` is found the same way as `mod.json`: in the folder you name or one folder
down, never in one of the game's folders. It does not need a `mod.json` beside it. It is
not one of the mod's files, so it leaves [the mod's hash](#the-mods-hash) as it was. A row
the editor cannot use (a name too long, a tile number past the table, a gap where a
block's size says a tile) is left out; keys the editor does not know are kept, so a later
version of the file can add to it.

The easiest way to make one is the editor's: open a map of the mod with the mod's data in
use, learn its pieces and look for its borrowed terrain, then **Save as a terrain file…**
in the Tile palette's pieces view. It writes the section for the open map's tileset from
what the editor lists: the pieces (with the names a plugin or an earlier file gave), the
terrains named for the Rect brush, the borrowed-terrain tables and the drawn borders
learned from the mod's maps (look for the borrowed terrain before learning: the borders
are read only for tilesets whose copies are known), and the copied terrain the Isometric
tab lists. If you save over an existing `terrain.json`, its sections for other tilesets
are kept. The editor reads the file along with the mod: a data set added from a folder
(Help ▸ Game Data… ▸ Add a data set…) or a mod's folder chosen for a map reads it, and
while that data set is in use its pieces are listed under the data set's name, its
terrains are in the Rect tab, its borrowed terrain is offered with no search, and its
borders are drawn with nothing learned. A plugin that declares the same thing is listed
first, and a border the file gives stands ahead of one learned from maps.

`mod info` says whether a mod has one and what it holds per tileset (the drawn borders and
their shapes, and the blocks of copied terrain, counted), `mod check` lists the rows that
would be left out and a section made for another version of the tileset's table, and
`mod unpack` keeps a folder's `terrain.json` when it unpacks a new release over it.

## The commands

Every `scmjs mod` command that reads a mod takes it in any of its forms: a folder (a
release's, or one `mod unpack` wrote), an `.mpq`, a self-executing `.exe` (MPQDraft's or
FireGraft's patcher, read and never run) or a `.zip`. The commands read your copy of
StarCraft when they find one, as the [commands that need
StarCraft](cli.md#commands-that-need-starcraft) do, for the game's own files under the
mod. They work without it and tell you what they could not look at.

### What a mod is

```sh
scmjs mod info "Cosmonarchy BW"
```

```
Cosmonarchy BW
A mod for StarCraft 1.16.1, from a folder of the game's files

  Files            7,767 · 931.2 MB
  Kinds            11 tables (748 KB), 13 scripts (2.0 MB), 3,895 pictures (254.1 MB), 3,525 sounds (553.1 MB), …
  Tables           flingy.datex, images.datex, mapdata.datex, orders.datex, portdata.datex, sfxdata.dat, …
  Extended         flingy.datex: 1,000 entries (the game's 209), GPTP's .datex layout
                   …
                   units.datex: 3,000 entries (the game's 228), GPTP's .datex layout
  Plugins          aise.qdp (1.0 MB), aize_debug.qdp (1.1 MB), gptp.qdp (5.9 MB), …, _qdp-hotloader.qdp (358 KB) — kept, not run
  FireGraft        1161.fgd (555 KB), Cosmonarchy BW.fgp (98 KB) — kept, not applied
  Exe              Cosmonarchy BW.exe: FireGraft's patcher with 1 plugin (qdp-hotloader.qdp, id fc724f8c, 358 KB), its archive at byte 804,352
  Layers           mpq then Cosmonarchy BW.exe
  Hash             c94acdf31982fa4b
  Without plugins  db23a1f9dd8cef66 (a page that runs none of the plugins)
  Earlier hash     20e1c6d89ae2af75 (by the rule before 2026-11-11, when only plugin files had lines)
  Older hash       1c41a2d7701fe842 (with sound\cm\desktop.ini, sound\desktop.ini, which the hash leaves out)

▲ A library of the mod's code: discord_game_sdk.dll. A plugin of the mod may need it; it is in the mod's hash, and nothing here loads it.

▲ temp.mpq is _qdp-hotloader.qdp's own packing of its folder of files (it names it): the folder is laid in its place, at 500000.
```

It takes a folder (the game's paths at its root or in a folder under it, as a release
keeps them under `mpq/`), an `.mpq`, a mod's `.exe` or a `.zip`. A folder's own archives,
exes and zips are read too, and every source is laid where the mod's loader would lay it,
with later sources winning: archives as MPQDraft's patcher takes them first, then the
archive of a FireGraft patcher, and loose files over all of them. A plugin that loads a
folder of plugins (Cosmonarchy's hot loader) lays its folder of files below FireGraft's
archive, and an archive it packs that folder into is read as that folder. `Layers` lists
them in that order. A self-executing exe is read for the archive appended to it, never
run: MPQDraft's self-executing MPQ, FireGraft's patcher, or any other program with an
archive appended. FireGraft's patcher can carry plugins of its own after the program, and
`mod info` lists them in the order the patcher loads them, each by the name it gives
itself and its id (`GPTP.qdp, id 1b4d69b6`; some ids are four letters, `EUDE`). Some
patchers keep the archive's tables in front of its header and write nonsense in its size
fields; the archive is still read the way the game reads it. An exe that holds no archive,
or a patcher laid out in a way not known here, is refused with the reason rather than
shown as a mod of no files.

A library (`.dll`) in the mod's `plugins` folder, or beside the exe that holds the mod, is
named in a ▲ line: a plugin of the mod may load it, or need it to load at all (Burning
Ground's GPTP takes its sound functions from the `fmod.dll` that ships beside it). It is
part of the mod's code and has a line in its hash. A `.dll` anywhere else is left out.

A mod is named by the `name` in its `mod.json`, else after the one program at the top of
the folder you name that holds the mod (a release's launcher), else after the folder or
file itself. If two plugins have the same file name, the first in the folder's order is
the mod's and the other is left out. A folder whose name starts with a dot (`.git`)
belongs to a tool and is never read.

A zip's stored and deflated members are read; a zip64 or encrypted zip is not. An
archive's list of its files is taken as its files; an archive with no list is searched for
the names the game reads, the names its own image, sound and portrait tables give, and the
names the game's own three tables give. A name the list holds and the archive does not
(Cosmonarchy's loader lists six tileset files it never packed) is left out, and the
command says so.

A copy of the game in the folder is not the mod. Some downloads carry the whole game the
mod runs on beside the mod itself; a folder that holds a `StarDat.mpq` is taken for such a
copy, and its own archives (`StarDat.mpq`, `BrooDat.mpq`, `patch_rt.mpq`, `StarCraft.mpq`,
`BroodWar.mpq`) and everything under its `Maps` folder are left out; a ▲ line names the
archives among them. Anything else in it, such as a mod's own archive or exe, is read as
usual. A folder that holds only a copy of the game is refused. Outside such a copy, an
archive with one of the game's own names, such as a `patch_rt.mpq` (the form some older
mods ship in), is the mod's, and stands in for the game's archive of that name.

`Hash` and `Without plugins` are [the mod's hash](#the-mods-hash). An `Earlier hash` line
follows them when the mod's hash by the rule before 11 November 2026 was different (a mod
with a patcher's own plugins, a library, or a FireGraft project found only through
FireGraft's own list), and an `Older hash` line when the mod holds files an operating
system left in its folders (`desktop.ini`, `Thumbs.db`, `.DS_Store`): the hash it had
while those counted. A replay or a kept mod from before those dates names the mod by one
of these older hashes. A mod's `mod.json` adds a line for the races it
[names](#races-a-mod-adds), and its `terrain.json` one for what it
[declares](#terrain-a-mod-declares).

The command takes several mods at once. `--json` prints the same as data; each mod has
`file` and `path`, the path as you typed it. Reading a large mod, an `.exe` or a `.zip` of
hundreds of megabytes, takes several seconds, and a line on standard error says it is
reading. Something that holds none of the game's files is not a mod: the command names
what it is instead (a map, a replay, an empty folder, an `.exe` with no archive in it) and
exits with 2. A `mod.json` that is not JSON, a damaged archive and a patcher laid out in
an unknown way are each reported with the file and the reason.

### A folder to edit

```sh
scmjs mod unpack MyMod.mpq mymod
```

```
✔ My Mod: 1,018 files · 41.3 MB · → mymod
  As text        11 tables, 6 string tables, 1 iscript, 2 AI scripts, 96 overlay files
  As pictures    832 GRPs (the jungle palette)
  As they are    70 other files
  Names          from the mod's string tables
```

`--palette badlands` draws the sheets in another tileset's palette. From then on the
folder is the mod's source, so unpacking into a folder an earlier unpack wrote stops
rather than overwrite your edits. `--force` replaces that folder whole: nothing of it is
kept but its dot files and folders, such as `.git`, so no file of the old release lingers
in the new. The races the old folder's `mod.json` named are kept. A folder that holds
something other than a mod folder is refused either way; an empty one is fine.

An edit is a change to a line of text. This is the Marine's rifle in
`mymod/tables/weapons.txt`, with its damage raised from 6 to 7:

```
Weapon(0):  # Gauss Rifle
	…
	damage_amount 7
```

### Back into an MPQ

```sh
scmjs mod pack mymod                    # mymod.mpq beside the folder
scmjs mod pack mymod -o MyMod.mpq --compression pkware
scmjs mod pack mymod --folder samase/   # the files loose in the game's paths
```

The MPQ has a file list and is compressed with zlib by default (`pkware` is what
Blizzard's own tools wrote, `none` stores the files). The same folder packs into the same
bytes every time. A sound under `sounds/` that is not a WAV (an Ogg, an MP3) is converted
to one with ffmpeg, when ffmpeg is on your PATH. Files outside the known folders are left
out and named. A mistake in a folder's text stops the pack, with the file's path from
where you ran the command and its line: `mymod/tables/units.txt:26: …`.

| Option | What it does |
| --- | --- |
| `-o <file.mpq>` | The MPQ to write; its folder is made when it is not there. `-o -` writes the MPQ to standard output, and the command's own lines go to standard error |
| `--compression` | `zlib` (the default), `pkware` or `none` |
| `--folder <out>` | Loose files in the game's paths instead of an MPQ, as samase reads them. Not with `-o` |

### Looking for mistakes

```sh
scmjs mod check mymod
```

```
My Mod · ✖ 2 errors (over StarCraft 1.16.1 (2 archives))
  ✖ units 1 (Terran Ghost) ground_weapon: points at weapons 200, past the 130 entries weapons.dat has
  ✖ images 5 grp_file: names unit\custom\nothere.grp, which is in neither the mod nor the game: the game stops when it draws it
```

Errors are what makes the game stop or draw nothing: a reference past its table (a unit's
weapon, flingy or subunit, a flingy's sprite, a sprite's image), a string past its string
table, an image with no GRP or overlay file, an image whose animation script is missing, a
button set or requirement for something the tables do not have. Warnings are what is
probably a mistake: a weapon or animation script the mod added that nothing uses, a sound
row the mod changed whose file is nowhere, units with the same name, tables in both
DatExtend's and GPTP's layouts. Anything the mod leaves as the game had it is not checked,
since the game has leftovers of its own. The check runs over your copy of the game when it
finds one; without one, references to the game's own files are not looked at, and it says
so. It exits 1 when there is an error.

Two more things are checked when the mod has them. A `terrain.json` gets a warning for
each row the editor would leave out, for a section made for another version of the
tileset's tile table, and for rows naming tiles the table has no picture for ([Terrain a
mod declares](#terrain-a-mod-declares)). And when the mod's files suggest races of its own
and its `mod.json` names none, one line says so; it is a hint and fails nothing ([Races a
mod adds](#races-a-mod-adds)).

### A changelog

```sh
scmjs mod diff mymod             # what the mod changes in the game
scmjs mod diff v1.mpq mymod      # what changed between two versions
```

```
StarCraft 1.16.1 (2 archives) → mymod · 6 changes

Tables
  Terran Marine: ground weapon damage 6 → 7
  unit 228 added: Terran Maverick
  sound 69 → Bullet\TGoFir00.wav

Animation scripts
  iscript: Terran Marine's GndAttkRpt animation changed

Pictures
  3 pictures changed, 1 added
```

A weapon's change is reported through the units that carry it, a sound row's through the
file it plays, and an animation script's through the unit drawn with it and the animation
that changed. With one mod, the other side is your copy of the game, and the command exits
with 0. With two, it exits with 1 when they differ and 0 when they are the same, as
`map diff` does.

### Starting a mod

```sh
scmjs mod new mymod --name "My Mod"
```

writes `mod.json` and a README of one paragraph. Put the game's files you change under
`files/` at their paths (`files/arr/units.dat`), or the texts in their folders, and pack.
To start from an existing mod, use `mod unpack` instead.

```sh
scmjs mod new mymod --tables units,weapons
```

starts it with the game's own tables, read from your copy of StarCraft and written as text
as `mod unpack` writes a mod's (`tables/units.txt`, with the game's names beside each
entry); `--tables all` writes all eleven. Unedited, they pack back into the game's own
bytes, so the mod changes nothing until you edit them.

### Check, then pack

```sh
scmjs mod build mymod -o MyMod.mpq
```

runs `mod check` and, when it finds no error, `mod pack` with the same options.
`--ignore-errors` packs anyway (`--force`, its old name, still works).

```
My Mod · ✔ nothing found (over StarCraft: Remastered 1.23.10.13515)
✔ MyMod.mpq: 2 files · zlib · 8.0 KB
```

### Playing it

```sh
scmjs mod play mymod --map "(2)Ridge.scx"
scmjs mod play "Cosmonarchy BW" --map "(4)Exodus 1.0.scx" --bot cosmonarchy-example --race terran
scmjs mod play "Cosmonarchy BW" --map "(4)Exodus 1.0.scx" --bot mybot/out/mybot.scmbot --start
```

`mod play` opens the play page in your browser and hands it every file of the mod, its
plugins and FireGraft files with them, and [the mod's hash](#the-mods-hash). The page
keeps the files that differ from your copy of the game, in your browser; nothing is
uploaded. [The hand-over from the command line](#the-hand-over-from-the-command-line) has
the message the page is sent.

| Option | What it does |
| --- | --- |
| `--map <map>` | Starts this map with the mod. A mod with plugins plays the map with its own settings |
| `--bot <key or file>` | Puts a [community bot](cli.md#bots) on the other side: one of the play page's bots by its key (`cosmonarchy-example`, `mcrave`, `ualbertabot`, `example`), or a `.scmbot` file you built. The map waits on the page's setup screen with the bot in the row beside yours, and you press Start Game |
| `--race` | The bot's race where the map leaves it open: zerg, terran, protoss or random, or a race the mod's `mod.json` [names](#races-a-mod-adds), by its name or its number. Needs `--bot` |
| `--start` | Starts the game at once instead of waiting on the setup screen. Needs `--bot`; a map alone always starts at once |
| `--json` | The result as JSON on standard output; the page's address and its messages go to standard error |

The command prints what the page told it. With a bot, the last line is the bot's row on
the setup screen, which says whether the bot was [made for the mod](#a-bot-for-your-mod),
plays vanilla data, or was made for another mod:

```
Cosmonarchy BW: 7,767 files to hand over (and 10 plugins and FireGraft files) · 931.2 MB · hash c94acdf31982fa4b
ℹ Opening the play page with Cosmonarchy BW in your browser
  If nothing opens, go to http://127.0.0.1:33525/58aab12d25f4b5a8cf293c11
ℹ The play page is ready: the mod is handed over
ℹ The play page is ready again: the mod is handed over again
✔ On the play page's setup screen: press Start Game
  Bot  Cosmonarchy Example — made for Cosmonarchy BW
```

The page's own bots need a scmjs.dev account: the page asks you to sign in, and the
command prints that it is waiting. A file of your own needs no account. A bot the page
does not have, or a map with no place for it, is an error and the command exits with 1.
The command waits five minutes for the page. With `BROWSER=none` it opens no browser,
prints the address and waits for you or a script to open it.

### The mod's hash

A mod is identified by a hash of sixteen hex digits. The play page, `scmjs mod info`, the
editor's data sets and the tools that read a replay of the mod all work it out with the
same library, [`@scm-js/mod`](https://github.com/scm-js/mod), so one mod has one hash
everywhere. It covers every file the mod provides:

- each file it lays over the game, loose under its game folders or inside its archives (an
  `.mpq`, or the archive inside a FireGraft or MPQDraft loader `.exe`), and the file that
  wins where two layers give the same one;
- its FireGraft project (`.fgp`), whether a folder holds it, an archive lists it, or only
  FireGraft's own list names it in an archive with no list of its files;
- every module of its code: each plugin it carries as a file, each plugin a patcher `.exe`
  carries in itself, and each library its plugins load (a `.dll` in its `plugins` folder,
  or beside the program that holds the mod).

Two people whose code differs never hold the "same" mod. It is never compared with
anyone's copy of the game, so two people with different copies give the same mod the same
hash, and a release unpacked into a folder and packed again keeps it. A release folder and
its `.exe` named alone have the same hash: what sits beside the exe is a readme or a
library, never a file of the game. Anything that is not one of the mod's files is left
out: a file an archive lists but does not hold, a folder's readmes and programs with no
archive, a plugin inside an archive (no loader loads one from there), and FireGraft's
database (`.fgd`). A page that does not run the mod's code plays a different game, so
there is a second hash without the code's lines. `mod info` prints both, and a page that
runs none of the code uses the second one.

**How it is worked out.** Each file is one line, `name<TAB>sha256 of the file's bytes`.
The lines are sorted by name and joined with newlines, and the hash is the first sixteen
hex digits of the SHA-256 of that text. A game file's name is the game's, in lower case
with backslashes (`arr\weapons.dat`). A module of the mod's code is `plugins\` and its
file name, in lower case (`plugins\gptp.qdp`, `plugins\fmod.dll`). The FireGraft project's
is its file name, in lower case (`cosmonarchy bw.fgp`).

**Files an operating system leaves in folders are not the mod's.** Windows Explorer writes
`desktop.ini` and `Thumbs.db` into folders it has shown, the macOS Finder `.DS_Store`, and
a mod's loader that packs its folder into an archive packs them in too. The game never
asks for them, and not every way of reading a folder hands them over: a browser's folder
picker never shows `desktop.ini` or `Thumbs.db`, while a dropped folder and the command
line do. So they have no line in the hash, wherever they lie, and the same mod has the
same hash however it was read. These are the names, matched in any letter case:

| Name | What leaves it |
| --- | --- |
| `desktop.ini` | Windows Explorer, a folder's view and icon |
| `Thumbs.db`, `ehthumbs.db`, `ehthumbs_vista.db` | Windows Explorer and Media Center, thumbnails |
| `.DS_Store`, `Icon` followed by a carriage return | the macOS Finder, a folder's view and icon |
| a name that starts with `._`, and everything under a folder `__MACOSX` | macOS, the second half of a file on a disk that is not its own, and the folder its zips keep those in |
| `.directory` | KDE's file manager, a folder's view |

A file whose name only holds one of these (`mydesktop.ini`, `thumbs.db.txt`) is a file of
the mod like any other. So is every other file a browser's folder picker does not show.
Chrome hides more than the two names above: shortcuts (`.lnk`, `.url`, `.scf`), names
Windows keeps for devices (`aux.wav`, `con.grp`), and names that begin or end with a space
or `~` or end with a dot; on Windows its list of file types it does not hand to a page
adds `.ini`, `.cfg`, `.dll` and `.manifest`. Those may be a mod's own (a plugin's
`config.ini`), so they keep their lines: a mod read through the folder picker is missing
them, and its hash differs as a result. Read such a mod with `scmjs`, or drop its folder
on the editor or the play page: a dropped folder is read whole.

**Replays that name a mod by an older hash.** The rule has changed twice. Until 9 November
2026 the files an operating system leaves in folders had lines; until 11 November 2026, of
a mod's code only the plugins it carries as files had lines (not a patcher's own plugins,
not a library, not a FireGraft project found only through FireGraft's own list). A mod
those changes touch had another hash before them, and a replay saved then, or a mod a
browser kept, names it by that hash. Wherever hashes are compared, the older ones are
still accepted where they can be worked out: `mod info` prints them as `Older hash` and
`Earlier hash`, the replay commands accept both (and the hash the play page gave for one
day in between, with lines for every module of the code but not a project found only
through FireGraft's list), and the play page finds a mod it kept under an older hash by
the new one and plays an older replay with it. A route that never saw the files cannot
work one out: a folder chosen with the browser's folder picker has no older hash, so an
older replay is not matched to it. Drop the folder on the play page instead.

### Testing with it

```sh
scmjs mod test mymod ridge.scx
scmjs map test ridge.scx --mod mymod
scmjs map trace ridge.scx --mod MyMod.mpq
```

`mod test` is `map test` with the mod's files laid over the game's; `map test`,
`map trace` and `map cost` take `--mod`. The game engine's runners are fetched from the
play page once like any [command that plays the
game](cli.md#commands-that-need-starcraft); with an engine older than the one a command
needs, the command names the version it needs and stops. These commands lay the mod's
files only and run none of its plugins; its plugins and FireGraft project run beside a bot
in `scmjs bot run` and `bot ladder` ([a bot on a mod](cli.md#a-bot-on-a-mod)). A test
scenario with a bot on the other side is not supported yet: `map test` plays the person's
seat and the map's own computers.

The first line under the run counts the mod's files the game read; `--json` has the same
under `mod`. A mod that changes animation scripts, pictures, overlays or the sound table
makes the game read its startup data again, which opens every unit picture the image table
names. On a Remastered copy the command reads those pictures out of your installation and
lays them under the mod, so such a mod runs there as on a 1.16.1 copy. They are the
classic pictures, the same in both.

### Replays of modded games

A replay holds the players' commands, not the files the game read. Played back with other
files, the same commands make another game: a unit costs something else, a building is
somewhere else, and the replay drifts away from the game that was played. So a replay of a
mod says which mod it was. scmJS adds a short section at the end of the file, after what
the game wrote, that holds the mod's name, [its hash](#the-mods-hash) (with its plugins,
or without them when the page ran none), its makers' link, the plugins that ran and the
FireGraft patch applied. StarCraft itself does not read it: 1.16.1 plays the file as it
would the same file without it, and Remastered skips it like any section it does not know.
The [replay package's README](https://github.com/scm-js/replay#mod-identity) describes the
bytes.

What reads it:

- `scmjs replay info` shows it on the `Mod` line. With `--builds` it lists what each
  player ordered, by id until `--mod` names the mod's folder, and then with the mod's
  names and costs. A mod whose data set is not the one the replay names is refused. A
  replay saved under an earlier rule for the hash is matched by [the hash the mod had
  then](#the-mods-hash): `Earlier hash` and `Older hash` in `mod info`. The oldest
  replays, saved before the hash had lines for the plugins and the FireGraft project, are
  matched by the hash of the game files alone, or of those that differ from your copy of
  the game. A player of a race the mod adds is named by the section's `races` when it has
  them, else by the [`races` of the mod's `mod.json`](#races-a-mod-adds) with `--mod`,
  else `Race` and the number.
- `scmjs map trace --replay` and `map cost --replay` need the mod named with `--mod` and
  check it the same way. A game the mod's plugins ran in is refused, as the engine's
  runners do not run plugins.
- `scmjs replay watch`, `replay export`, `map heatmap`, `map coverage` and
  `map test record` refuse a mod's replay, or leave it out of a list, for now.
- The play page plays it with the mod it names, switching to that mod when your browser
  keeps it, or saying which mod it needs and where its makers publish it ([On the play
  page](#on-the-play-page)).
- The Aftermath plugin, the editor's replay viewer, shows the mod and its link, plays the
  replay with the mod your browser keeps, and takes the names and costs from the mod's
  folder when you attach it ([Replays of a mod](guide.md#replays-of-a-mod)).

The play page writes the section into every replay it saves of a game of a mod: Save
Replay, and Watch the Replay and Analyse in the Editor at the end of a game. A replay
StarCraft itself recorded with a mod has no such section. On the play page, choose the mod
under Mods first; the page then asks whether to watch the replay with the mod or without
it. Such replays are expected to play, but none has been checked yet.

### A bot for your mod

```sh
scmjs mod header "Cosmonarchy BW"
scmjs mod header "Cosmonarchy BW" --out mybot --bot
scmjs mod header "Cosmonarchy BW" --js
```

A [community bot](https://github.com/scm-js/scmbot) made for a mod names the mod's units,
weapons, upgrades and technologies, which BWAPI's own names (`Terran_SCV`) do not cover.
`mod header` writes them for it in two files: `<Mod>.h`, C++ for a BWAPI bot built with
scmbot, and `<Mod>.ids.json`, the same ids and names for bots and tools in other
languages. `<Mod>` is the mod's name made an identifier (`Cosmonarchy_BW`), or
`--namespace`. Every name the mod has is there, not only the ones it added, since a mod
may rename everything.

```cpp
#include "Cosmonarchy_BW.h"
namespace cosmo = Cosmonarchy_BW;
// …
if (unit->getType() == cosmo::UnitTypes::Terran_Ministry) unit->train(cosmo::UnitTypes::Terran_Mason);
```

The header is one namespace. It holds `MOD_NAME` and `MOD_HASH` ([the mod's
hash](#the-mods-hash), as `mod info` prints it), the units in `UnitTypes` (each a
`BWAPI::UnitType` made from its id), the weapons in `WeaponTypes`, the upgrades in
`UpgradeTypes` and the technologies in `TechTypes`. The same ids are there as plain
numbers (`constexpr int`) in `Ids::Units`, `Ids::Weapons`, `Ids::Upgrades` and
`Ids::Techs`. The JSON is
`{ "mod": { "name", "hash" }, "units": [{ "id", "name", "identifier" }], "weapons", "upgrades", "techs" }`.
On Cosmonarchy BW the header names 621 units, 330 weapons, 67 upgrades and 54
technologies. The header says it was generated, from which mod and hash and on what day;
run the command again rather than edit it.

| Option | What it does |
| --- | --- |
| `--out <folder>` | Where the files go; this folder by default |
| `--bot` | `--out` is a bot's folder, one with `scmbot.json`, which gains `"mod": { "name", "hash" }` (and `"link"` when the mod's `mod.json` has one). The next `scmjs bot build` writes the mod into the `.scmbot` file, and `bot run` and `bot ladder` then say whether the game's mod is the one the bot was made for |
| `--js` | `<Mod>.mjs` in place of the header, for a JavaScript bot. Not with `--bot`, since it writes no `scmbot.json` |
| `--namespace <name>` | The C++ namespace and the files' name |
| `--starcraft <folder>` | The copy of the game whose tables are read for any the mod does not have |

When the bot plays, the runners and the play page's setup screen say "made for" the mod
when the game's mod is the one its `.scmbot` file names by hash, "plays vanilla data" for
a bot made for no mod, and warn (the game still plays) for a bot made for another. To try
a bot on the mod without a page,
`scmjs bot run mybot/out/mybot.scmbot "(4)Exodus 1.0.scx" --mod "Cosmonarchy BW"` plays it
with the mod's plugins, and `scmjs bot ladder … --mod` plays a ladder on the mod ([a bot
on a mod](cli.md#a-bot-on-a-mod)). The scmbot repository's `examples/cosmonarchy/` folder
holds a small bot for Cosmonarchy written against such a header, which mines, builds
Stockades and attacks with Mavericks.

**How a name becomes an identifier.** Every name is the mod's.

- A unit is named as the editor names it: by the mod's `unitnames.tbl`, else its
  `stat_txt.tbl`. A weapon, upgrade or technology is named by its table's label in the
  mod's strings, where a GPTP mod's `rez\stat.txt` fills the entries `stat_txt.tbl` leaves
  empty. When the mod has a name list of its own with a line for every entry
  (`arr\weapons.txt`, `upgrades.txt`, `techdata.txt`, as Cosmonarchy ships them), that
  list is used.
- Every run of characters other than letters, digits and `_` becomes one `_`:
  `U-238 Shells` is `U_238_Shells`, and `Terran Ogun (Worker Mode)` is
  `Terran_Ogun_Worker_Mode`.
- A name that starts with a digit, or is a C++ keyword or the name of a Windows macro,
  gets a `_` in front. A name with no such characters left is its kind and id, `Unit_612`.
- When two entries of a kind have the same name, the first keeps it and each later one
  gets `_` and its id: `Floor_Hatch_385`.
- Rows that name nothing are left out: an empty name, "None", "Reserved", "Unused", "*",
  and a data editor's "Extended Tech #54".

**A bot written in JavaScript** needs no header: in the mod's game it is told the mod's
name and hash, and its tables call every unit by the mod's name, the same ones the header
uses (`Terran_Mason`). `--js` still writes them as a JavaScript module, for code
completion in your editor and for ids pinned to one version of the mod: `MOD_NAME`,
`MOD_HASH`, and `UnitTypes`, `WeaponTypes`, `UpgradeTypes` and `TechTypes` by name
(`UnitTypes.Terran_Mason` is 7), with the JSON beside it. Its names follow the same rules
with one difference: a C++ keyword stays as it is (`max`, not `_max`), since any word may
name a member of a JavaScript object. [Bots for mods](bots.md#bots-for-mods) in the bot
guide has an example made for Cosmonarchy.

### For AI tools

`scmjs mcp` has the mod commands as tools: `mod_info`, `mod_check`, `mod_diff`,
`mod_unpack`, `mod_pack`, `mod_new`, `mod_header` and `mod_play`. An AI tool can unpack a
mod, change a table's text and pack it again, as you would, and write the header for a
bot. It can also hand the mod, with a map and a bot, to the play page in your browser, and
then report the page's link and what the page answered. `map_trace` and `map_cost` take a
`mod`. See [AI tools](ai-tools.md).

## On the play page

The play page at [scmjs.dev/play](https://scmjs.dev/play/) runs the game in a browser tab
from your own copy of StarCraft, which it asks for the first time: the folder the game is
installed in. A mod is laid over that copy. A Remastered installation works as well as a
1.16.1 one.

### Adding a mod

Open the Game Menu, then **Mods ▸ Add a Mod…**, and pick the mod's folder as its makers
ship it; **Or choose a .mpq, .exe or .zip** takes a single file instead. Dropping the mod
anywhere on the page does the same. The page says in one line what it found, keeps the
files that differ from your copy of the game in your browser, and plays with the mod from
then on. Nothing is uploaded. A mod of Cosmonarchy's size takes a few minutes the first
time.

The Mods list shows every mod the page keeps, with what each changes. **Use** plays one,
**None** goes back to the game's own data, and **Remove** forgets one. Choosing a mod
reloads the page, since every table and picture is read again through the mod. A mod the
page kept is found again by [its hash](#the-mods-hash) on later visits.

### Its plugins and FireGraft project

A mod's plugins, and the changes its FireGraft project makes to the game's program, run
inside the game on the live engine. The page reloads onto the live engine when you choose
or add a mod with code under Mods, when `scmjs mod play` hands one over, and when a replay
or an invitation to a game needs it, so you never type its address. A game with a mod's
plugins needs 2 GB of the browser's memory; close other tabs if the page says it was given
less.

### Maps and bots

The maps the mod carries are offered beside the page's own, and the setup screen shows a
map's forces and slots as the game's lobby does. With a mod in use, the game's own
computer players are the mod's AI, and their rows say so ("Computer — Cosmonarchy BW's
AI"). A community bot's row says whether it was made for the mod, plays vanilla data, or
was made for another mod, which plays all the same with a warning. The catalogue's
Cosmonarchy Example is a small bot made for Cosmonarchy BW; Options ▸ Community bots ▸ Add
a bot from a file… adds one [you built](#a-bot-for-your-mod). The catalogue's bots need a
scmjs.dev account; your own file does not.

### Games between people

A game between people carries the mod. The host's invitation link names the mod, its hash
and where its makers publish it, and a page that keeps the mod and follows the link loads
itself again on the mod, run the way the host runs it. A joiner without the mod is told
which mod it is and where to get it, and plays nothing until it is added under Mods. A
replay saved by either player is the same file up to where each stopped.

A mod with a FireGraft project and no plugins is the one case the page cannot settle
alone: if you join by typing the invitation on a page opened another way, the page tells
you how the host runs the mod rather than switching. Join by the host's link.

### Replays

A replay saved on the page [names its mod](#replays-of-modded-games). Opening it later,
from Watch a Replay, a drop, a link or the editor, plays it with that mod: the page
switches to the mod when your browser keeps it, and otherwise says which mod it needs and
where its makers publish it, with an **Add a Mod…** button; once you add it, the replay
plays. If your browser keeps a different version of the mod, the page refuses the replay
and shows both hashes.

A replay of a mod whose plugins run plays at about the game's own pace. Going ahead to a
part it has not played yet plays forward to the moment, and the page says how far it has
run. Going back is quick: the page keeps a moment about every ten seconds of the game as
it plays, returns to the one before the moment asked for, and plays on from there.

### The hand-over from the command line

This is for a tool or a page of your own. `scmjs mod play` and `scmjs map play` hand their
files to the play page the same way. The command serves a page on 127.0.0.1, and that page
opens the play page with `?handoff=1`. Each time the play page says `scmjs.ready` or
`scmjs.play.ready`, the command's page posts it this message:

```js
{
  type: "scmjs.play",
  dataSet: {
    name: "My Mod",
    hash: "3f9a0c2e5b7d1146",          // 16 hex digits
    files: [{ path: "arr/weapons.dat", file: File }, …, { path: "plugins/gptp.qdp", file: File }],
  },
  map: Uint8Array,                      // with --map: the map's bytes
  name: "(2)Ridge.scx",                 // and its file name
  bot: { key: "cosmonarchy-example", race: 1 },   // with --bot: a key, or { file: File, name, race }
  setup: true,                          // with --bot and without --start: show the setup screen
}
```

| Field | Holds |
| --- | --- |
| `dataSet.files[].path` | The game's path in lower case with forward slashes. Each module of the mod's code that [the hash](#the-mods-hash) has a line for is under `plugins/`, and a FireGraft file under `firegraft/`. Files an operating system leaves in folders are not handed over |
| `dataSet.hash` | [The mod's hash](#the-mods-hash). The page works it out again from the same files and arrives at the same one. A page that already keeps a mod with that hash can skip storing it again |
| `bot.race` | 0 for zerg, 1 terran, 2 protoss and 6 random |
| `setup` | With a bot, the message also names the kind of game: the map's own settings for a mod with plugins or a FireGraft project, otherwise the page's own guess |

A game file the page would not take as a loose file goes in a small MPQ,
`scmjs-members.mpq`, which the page opens as it opens a mod's own. Such files are those
beside the game's folders, or under `plugins\` or `firegraft\`, such as the members
`plugins\apply` and `firegraft\reqlist.txt` of Cosmonarchy's loader archive.

A mod with plugins or a FireGraft project is handed to the page at `?lift=live`, the
address where the page runs them.

The page answers with `scmjs.play.started`, `scmjs.play.shown` or `scmjs.taken`, which end
the wait, or with `scmjs.play.error` and a `message`, which the command prints before it
exits with 1. `scmjs.waiting` and `scmjs.play.waiting` messages are printed as they come.
With a bot, `shown` and `started` carry `bot`, the bot's row as the setup screen words it.

## From a mod folder to a replay

The whole path, from a mod as its makers ship it to a bot made for it playing you on the
play page, and the game's replay played on from a moment. Cosmonarchy BW is the example;
any mod goes the same way. You need your copy of StarCraft, Node (for
`npm install -g @scm-js/cli`, which gives the `scmjs` command), and Docker for building
the bot. To play the catalogue's example bot instead of your own, skip steps 3 and 4 and
give `--bot cosmonarchy-example` in step 5.

1. **The mod.** Use the release folder as its makers ship it, here `Cosmonarchy BW`, or a
   folder `scmjs mod unpack` wrote. `scmjs mod info "Cosmonarchy BW"` names it, counts its
   files, plugins and FireGraft project, and prints its hash.
2. **Check it.** `scmjs mod check "Cosmonarchy BW"` lists the mistakes it finds across the
   tables, pictures, scripts and sounds, errors first. Nothing here stops on a warning.
3. **A bot for it.** In a new folder beside the mod's, `scmjs bot new` writes a bot to
   start from. Then `scmjs mod header "../Cosmonarchy BW" --bot` writes `Cosmonarchy_BW.h`
   and `Cosmonarchy_BW.ids.json` beside it and names the mod in its `scmbot.json`; the
   command prints how many units, weapons, upgrades and techs it named. Write the bot
   against the header's names (`Cosmonarchy_BW::UnitTypes::Terran_Mason`); the scmbot
   repository's `examples/cosmonarchy/` is one to start from.
4. **Build it.** `scmjs bot build` writes `out/<key>.scmbot`. The first build downloads
   the toolchain, a Docker image. To try it without a page,
   `scmjs bot run out/<key>.scmbot "(4)Exodus 1.0.scx" --mod "../Cosmonarchy BW"` plays
   it, and its first lines say "made for Cosmonarchy BW".
5. **Hand it all to the play page.** With Exodus, one of the mod's maps (`--map` takes the
   map's file, so give its path if it is not in this folder),
   `scmjs mod play "../Cosmonarchy BW" --map "(4)Exodus 1.0.scx" --bot out/<key>.scmbot`
   opens the play page in your browser. The first time, the page asks for your StarCraft
   folder, then keeps the mod (a few minutes for a mod of Cosmonarchy's size) and loads
   again; then Exodus is on the setup screen with its own settings, and the row beside
   yours names your bot "made for Cosmonarchy BW". The terminal says the same and returns.
   With `--bot cosmonarchy-example` the page's own example bot plays instead.
6. **Play.** Press Start Game. The mod's plugins run in the game, the mod's AI plays the
   map's computers, and your bot plays its side.
7. **Save the replay.** Game Menu ▸ Save Replay downloads the game as a `.rep`, with [the
   mod's name and hash](#replays-of-modded-games) at the end of the file.
8. **Read it.** `scmjs replay info game.rep` shows the `Mod` line (Cosmonarchy BW, its
   hash, and its makers' link if you gave the page one) and the `Plugins` line (the four
   that ran, and the FireGraft project). `--builds --mod "../Cosmonarchy BW"` lists what
   each player ordered by the mod's names.
9. **Open it in the editor.** At [scmjs.dev/editor](https://scmjs.dev/editor/), File ▸
   Open Replay… opens it with Aftermath, which shows the mod and its link. The Replay view
   plays the game with the mod the play page kept in step 5, and the analysis plays it
   through the same way: the Game, Analysis and Cast tabs fill as for any replay. With the
   mod's plugins running, the analysis goes at about the game's own pace, so a long game
   takes a while, and the Fights tab lists the fights without playing them again ([Replays
   of a mod](guide.md#replays-of-a-mod)). Help ▸ Game Data… ▸ Add a data set… with the
   mod's folder, or Aftermath's **Attach the Mod's Folder…**, names the units by the mod.
10. **Play from a moment.** Stop the timeline where you want and press Play From Here. The
    play page opens with the mod and its plugins running, at that moment; take a player
    and play on, alone or against a community bot such as yours.

## Working with other tools

- **PyMS.** The folder's texts are PyDAT's, PyTBL's, PyICE's, PyAI's and PyLO's own, so a
  file opens in the PyMS program for it, and one PyMS wrote can replace the one here.
  `# scmjs:` lines are comments to PyMS. aise's AI commands are read; where an AI plugin
  added commands nobody has written down, those bytes stay as `raw_bytes(…)` lines, which
  pack back unchanged, and `mod.json` notes how many.
- **IceCC.** Mods' iscript sources are often IceCC's, with `ub`, `uw` and `pw` lines for
  commands a plugin added; those are read and kept.
- **MPQDraft and the launchers.** `mod pack` writes the MPQ MPQDraft, Chaoslauncher and
  FireGraft's patcher load. A self-executing mod is MPQDraft's own job: make it from the
  MPQ there. scmJS never writes a program.
- **FireGraft.** `.fgp` and `.fgd` files are kept as they are and listed. GPTP's `.graft`
  files, which hold the same buttons and requirements as text, are unpacked to graftc's
  text in `grafts/`.
- **samase.** `mod pack --folder` writes the files loose in the game's paths, as samase
  reads them next to StarCraft: Remastered.
- **SCMDraft and Chkdraft.** A mod's maps are ordinary maps, kept under `maps/`.

## What it does not do yet

- The command line keeps and lists plugins (`.qdp`, `.bwl`) and never runs them on your
  computer; a FireGraft file's edits to the game's program are applied only inside the
  game that the play page and the engine's bot runners play, where the plugins run too.
- The plugins FireGraft's patcher carries inside its exe are listed and nothing more:
  `mod unpack` does not write them out, `mod play` does not hand them to the play page,
  and the play page does not run them. Nor does anything load a library that ships beside
  the exe.
- `scmjs mod test`, `map test`, `map trace` and `map cost` lay a mod's files over the game
  but run none of its plugins, and have no scenario with a bot on the other side yet.
- With a mod's plugins running, a game goes at about the game's own pace: analysing its
  replay takes about as long, and so does going ahead in it to a part not yet played. A
  game being played, as opposed to a replay, cannot be taken back to an earlier moment
  with plugins running.
- In a game between people, a mod with a FireGraft project and no plugins needs the host's
  invitation link; a page joined another way is told, not switched.
- Replays recorded by StarCraft itself with a mod are expected to play with the mod, but
  none has been checked.
- The editor does not open a mod's `.zip` or `.exe` itself; its data sets take a folder
  (an `.exe`, `.mpq` or `.zip` in the folder is read as the command line reads it).
- `mod pack` does not make a self-executing exe; MPQDraft does.
- PNG sheets need the palette they name when a picture has lost its palette (saved in full
  colour). An untouched sheet carries its own.
- Sounds are copied as they are; an Ogg or MP3 is converted only when packed, and only
  with ffmpeg.
- Remastered's own formats (`.anim`, `.dds`) are kept as bytes.

## In the source

For developers. Reading a mod is a library of its own, and the folder's form, the checks
and the commands are in the editor's repository.

| File | Does |
| --- | --- |
| [`@scm-js/mod`](https://github.com/scm-js/mod) | Reading a mod, a library of its own: what a mod comes in, where the game's paths start in a folder, a copy of the game beside the mod, the archive and plugins in a self-executing exe, a zip, the mod's code in its loader's order, `mod.json`, and the mod's hash; every sentence it says, which the editor and `scmjs` translate |
| `src/formats/mod/folder.ts` | The folder's form: where each file goes, each form written and read back with the same function, `mod.json` |
| `src/formats/mod/data.ts` | A mod's tables, string tables and scripts over the game's, and which entries it changed |
| `src/formats/mod/check.ts` | The lints |
| `src/formats/mod/races.ts` | Races a mod adds: a race's name by its number and the choices offered (the `races` table's rule and the hints a mod's files give are `@scm-js/mod`'s) |
| `src/formats/mod/diff.ts` | The changelog, the animation scripts compared an animation at a time |
| `src/formats/dat/` | The codecs: every table in all three layouts, PyMS's texts, GRP, PCX, overlays, iscript, AI scripts, `.graft` |
| `cli/src/mod/` | The `scmjs mod` commands: the mod read with `@scm-js/mod` and put in the commands' shape, unpack, pack, info, check, diff, new, play, the engine's overlay |
