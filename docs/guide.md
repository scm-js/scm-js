# User guide

This guide is for map makers. It starts with getting the editor running, walks through a
first map, and then goes through each layer and dialog in turn. TrigScript, triggers
written as code, has [a guide of its own](trigscript.md); the technical side (file
formats, game data, writing plugins, building from source) is covered in separate
documents, listed in the [README](../README.md#documentation). Several tasks here also
have a terminal form, in the [command line guide](cli.md); **Help ▸ Command Line…** opens
its install page.

> **Beta.** This editor needs to be extensively tested. Keep backups of maps you care about,
> and check anything important in-game before you rely on it.

You do not need to read all of it. Pick the path that matches what you came to do:

- **A first melee map.** [Getting started](#getting-started) to get the editor running,
  then [Your first map](#your-first-map), which takes a blank map to a playable game in
  six steps.
- **A first scripted scenario.** [Your first map](#your-first-map) for the ground and the
  bases, then [Triggers](#triggers) to write the rules in the Trigger Editor, or
  TrigScript's [Quick start](trigscript.md#quick-start) to write them as code. Check them
  with [Check Map](#check-map) and play them with [Test Map](#test-map).
- **An existing project from SCMDraft 2.** [Coming from SCMDraft
  2](#coming-from-scmdraft-2) says what carries over and what works differently.
- **A map for a mod.** Add the mod as a data set ([Data sets made from a
  mod](game-data.md#data-sets-made-from-a-mod)), and the palette, the settings and the
  triggers follow it. The [mods guide](mods.md) covers the rest: the mod as a folder of
  text, playing it on the play page with a bot, and its replays.

## Getting started

There are three ways to run scmJS, each covered in [Installing](installing.md):

- **In the browser** at [scmjs.dev/editor](https://scmjs.dev/editor/). There is nothing to
  install, and your maps stay on your own disk.
- **As a desktop app** for Windows, macOS and Linux, from the
  [releases](https://github.com/scm-js/scm-js/releases) page. It finds a StarCraft
  installation on its own and opens a map on a double-click.
- **In a container**, for a server on your own network ([In a
  container](installing.md#in-a-container)).

### The game's graphics

StarCraft's graphics do not ship with the editor. On first use it asks for your StarCraft
folder, classic (1.16) or Remastered, and keeps a copy of what it needs; a Remastered
folder also turns on [Remastered graphics](#classic-or-remastered-graphics). Without
StarCraft installed, Blizzard's free map editor download is enough to edit maps and watch
replays, though not to test or play them. [The graphics](installing.md#the-graphics) in
the installing guide has the steps and what each choice allows, and [Game
data](game-data.md) what the files are. Without any graphics the editor still runs, with
terrain in flat colours and units as coloured markers.

**Help ▸ Game Data…** opens the same dialog later, to see where the current copy came
from, remove it, add StarCraft: Remastered beside a classic copy, or install a mod's files
as a [data set](game-data.md#data-sets).

### Opening a map

- **Ctrl+O** (File ▸ Open…) opens a `.scm`, `.scx` or `.chk` file, and so does dropping
  one on the window.
- **File ▸ Open Recent** lists what you have had open before. In Chrome, Edge and the
  desktop app it reopens the file straight from disk.
- **File ▸ Find on scmscx.com…** searches the community map archive and opens the map you
  pick. A link like `https://scmjs.dev/editor/scmscx/35b32Dsq`, with the id from the map's
  address on scmscx.com, opens the editor with that map picked.
- **File ▸ Open from scmjs.dev…** lists the maps kept on your scmjs.dev account, with
  every revision you saved (see [Your scmjs.dev account](#your-scmjsdev-account)).
- **File ▸ Open Replay…** opens a replay over the map it was played on (see
  [Replays](#replays)).

A map opens in its own tab, beside the ones already open (see [The editor
window](#the-editor-window)). The blank map the editor starts on is the exception: the
first map you open takes its place.

When no map is open, for example after you close the last one with File ▸ Close Map, the
map area shows a start screen:

- **Drop a map to edit it.** A `.scm`, `.scx` or `.chk` file dropped anywhere on the
  window opens, here as at any other time. A replay dropped there opens in a tab of its
  own (see [Replays](#replays)), and a mod's folder is passed to a plugin that can open
  it. The start screen mentions replays and mod folders only while a plugin that handles
  them is running.
- **New map…** is File ▸ New…, and **Open a file…** picks a file as File ▸ Open… does.
- **Recent** lists the files of File ▸ Open Recent. A click reopens one straight from
  disk. If the browser can no longer reach a file, its entry says *browse for it*, and a
  click lets you pick the file again. *Clear Recent* empties the list.
- In the editor at scmjs.dev, **From your library** leads to your library on the site.

The start screen disappears as soon as a map opens.

A map that is damaged, or that a map protector has altered, is checked and repaired as it
opens. See [Damaged and protected maps](#damaged-and-protected-maps).

## The editor window

The window has nine parts, numbered in the picture below.

![The editor window with its parts numbered](images/editor.webp)

1. **Menu bar.** Every command is here, with its shortcut beside it. The dot beside the
   map's name, at the right, glows while the map has unsaved changes. In the editor at
   scmjs.dev the bar is the site's header as well (see [The menu bar at
   scmjs.dev](#the-menu-bar-at-scmjsdev)).
2. **Toolbar.** New / open / save, undo and redo, cut / copy / paste, the active layer and
   brush size, the grid, locations and fog-of-war toggles, symmetry, find, zoom, and
   buttons for Player Settings, the Trigger Editor and Test Map.
3. **Layer rail.** The seven layers, top to bottom: Terrain, Doodads, Units, Sprites,
   Locations, Fog of War, Cut / Copy / Paste. The keys `T D U S L F C` switch between
   them.
4. **Palette.** What the active layer places: terrain types and brushes, doodads, unit
   types, sprites, the location list, the fog players, the clipboard options.
5. **Map.** Drag to paint or place, click to select, double-click for properties.
   Right-click opens a context menu, or stops whatever you are placing.
6. **Minimap.** Click or drag on it to move the view.
7. **Layers panel.** The eye hides a layer's objects from the view; the padlock locks a
   layer so its tools stop changing the map. Plugin overlays (Walkability, say) are listed
   under it.
8. **Properties.** What is selected, or what is under the cursor: for a tile its id,
   group, elevation, walkability and buildability; for a unit its owner, position and
   vitals; for a location its bounds and elevation flags.
9. **Status bar.** The tile and pixel under the cursor, the tile id, map size, tileset,
   layer and zoom, and a line saying what the last action did or why it was refused. At
   the right end are your scmjs.dev account (or *Sign in to scmjs.dev*) and, when the
   [AI](#the-ai) is on, the *AI* cell. Click either one to open it.

### The menu bar at scmjs.dev

The editor at scmjs.dev is one of the site's three parts, with the play page and replays,
and its menu bar links to the other two. None of what follows appears in the desktop app,
in a container or in an editor hosted anywhere else, since those have no such pages.

- The **scmJS** mark at the left end leads to the site's home page.
- **Play** and **Replays**, at the right end, lead to the play page and to the site's
  replay page. While a replay's tab is active, *Replays* is highlighted, since that is
  where you are.
- **The game's files.** A small box says what this browser holds of StarCraft: *No game
  data*, *Editor graphics* (Blizzard's free download), *StarCraft 1.16*, *StarCraft:
  Remastered*, or both. It matches the box in the site's own header. A click opens the
  Game Data page, where copies are added and removed (see [The game's
  graphics](#the-games-graphics)).
- **Library** leads to your library on the site.

These are links, and they leave the editor in the same tab. With unsaved changes the
browser asks before it goes, as it does when you close the tab; Ctrl+click or a middle
click opens the page in a new tab and keeps the editor where it is.

In a narrow window the menus keep their place and these items are hidden, in this order:
the words in the game's files box (its dot stays, and pointing at it says what it stands
for), the map's name (its dot stays), then Library, Replays, Play and the box. The scmJS
mark always stays, and the site's home page links to everything that was hidden.

### Several maps

Open a second map and a row of tabs appears under the toolbar, one per open map, with a
glowing dot on any that has unsaved changes. Click a tab to switch, or use the Window menu
(Ctrl+Tab and Ctrl+Shift+Tab in the desktop app). The × on a tab, a middle click, or File
▸ Close Map closes that map, asking about unsaved changes first. Each map keeps its own
undo history, selection and view, so switching back lands where you left off.

With one map open the row is hidden. To work on one map at a time, untick *Open each map
in its own tab* in Preferences ▸ General; Open and New then replace the open map.

### Moving around

- **Scroll** with the mouse wheel (Shift for sideways), the arrow keys (Shift for half a
  screen), a middle-button drag or the scrollbars, or click on the minimap. A drag that
  reaches the edge of the window scrolls the view with it, so a stroke, a marquee or a
  unit being moved can carry on past the screen. It speeds up the further past the edge
  you push.
- **Zoom** with Ctrl++ and Ctrl+−, or the toolbar's magnifiers. Ctrl+0 is 100%, and
  Ctrl+Shift+0 fits the whole map in the window. Preferences ▸ View can make the wheel
  zoom instead of scroll.
- **The grid** is Ctrl+G, and stays on or off as you left it. View ▸ Grid Settings… sets
  its spacing, colour and style.
- **The panels** can be hidden from View ▸ Panels, and their widths dragged.

### Undo

Every layer has its own selection and its own palette. Undo is Ctrl+Z and redo Ctrl+Y. The
history is two hundred steps deep and shared across all the layers, so a terrain stroke
and the units it stranded come back together. In a dialog such as Player Settings, the
triggers or the strings, nothing changes until OK or Apply, and each OK or Apply that
changed something is one more undo step ("Edit triggers", "Edit settings"), in the same
history as the strokes around it.

## Classic or Remastered graphics

![The same view drawn with the classic graphics on the left and Remastered's on the right](images/remastered-compare.webp)

The editor can draw a map with the classic graphics or with StarCraft: Remastered's.
**View ▸ Remastered Graphics** switches between them at any time, for the terrain, the
units and the sprites together, and the editor remembers which you chose. The switch
changes only how the map is drawn. It does not touch the map, and the brushes behave the
same with it on or off.

Remastered's pictures have twice the detail, which shows most when you zoom in: at 200%
they are drawn pixel for pixel, where the classic ones are each pixel doubled.

The Remastered graphics come from a Remastered installation:

- If you chose your Remastered folder when the editor first asked for the game's files,
  they are installed and already on.
- If you installed from a classic copy or Blizzard's download, open **Help ▸ Game Data…**
  and choose **Add StarCraft: Remastered…** under *Data sets*, then pick the folder
  Remastered is installed in.

The editor keeps a copy of what it needs (a few hundred MB), so this happens once.
[Installing](installing.md#the-graphics) has the steps in full.

Remastered's files also add several hundred doodads to seven of the eight tilesets, and
with them installed those doodads are in the Doodads palette, whichever look you draw
with. A map that uses one depends on Remastered: it shows blank tiles in an editor with a
1.16 copy, and uses tiles the 1.16 game does not have. Maps that keep to the older doodads
are unaffected. **Tools ▸ Check Map…** says when a map uses any of these tiles, how many,
and where the first one is.

![Big Game Hunters' shore drawn with the Remastered graphics](images/remastered-water.webp)

With **View ▸ Animate Water** on, water ripples and lava shimmers as they do in
Remastered; Desert's tar stays still, as it does in the game. **Preferences ▸ View ▸
Graphics** sets how strongly and how fast.

A few things differ from the game: units are drawn without its lighting, the minimap keeps
the classic colours, and an exported map image has still water.
[game-data.md](game-data.md#remastered-graphics) explains how the graphics are drawn.

## Your first map

This section walks through a small melee map from start to finish. Everything here is
covered in more depth in the sections that follow.

### 1. Make the map

Ctrl+N opens New Scenario. Pick a tileset (each is shown as a sample of its ground), a
size, and how many players. The terrain list under the size is what the whole map is
filled with, and the preview shows the result at its real scale. *Place automatically*
(off by default) lays down one start location per player in a ring; tick it for this map.

![The New Scenario dialog](images/new-scenario.webp)

Give the map a name and a description, which players see in the game lobby, and press
Create.

### 2. Shape the ground

Stay on the Terrain layer and the **Isometric** tab. Pick *High Dirt* (Badlands; every
tileset has a high ground of its own), set the brush to 3×3, and drag across the map. The
cliffs around the high ground are laid for you, and where a stroke meets a terrain the new
one cannot touch, the terrain in between is put in. Painting *Water* works the same way
and gives you a shore.

![A plateau and a lake painted with the isometric brush](images/tutorial-terrain.webp)

The brush size keys are `[` and `]`. Alt+click picks the terrain under the cursor. Ctrl+Z
takes back the whole stroke.

Ramps are not terrain: they are on the **Doodads** layer. Type `ramp` in its search box to
list them, click one, and click on a cliff edge; the ghost is red until the footprint sits
on ground it fits. To make the ramp wider, drag along the cliff instead of clicking
([Stretching a ramp or a bridge](#stretching-a-ramp-or-a-bridge)).

### 3. Place the bases

Switch to the **Units** layer (`U`). The start locations are already there. In the
palette, *Special* holds *Start Location* and *Resources* holds the mineral fields and the
Vespene Geyser, or type a name in the search box. Click a type to arm it, then click on
the map to place; Esc or a right-click stops placing.

![A start location with minerals and a geyser](images/tutorial-base.webp)

A mineral field holds 1500 minerals and a geyser 5000 gas when placed; double-click one to
change the amount, or select a whole line and set them all at once. Eight fields and one
geyser is the usual main.

*Snap to grid* keeps buildings and resources on the tile grid where the game expects them.
The two check boxes above it apply the game's own placement rules. A red ghost means the
game would drop the unit when it loaded the map, and the status bar says why.

For a symmetric map, turn on symmetry with `M` or the toolbar and pick the mode beside it:
what you paint and place is mirrored, and each copy of a start location or base goes to
the next player. The Melee Wizard plugin (Plugins ▸ Browse Plugins…) lays out whole bases
with the mineral line at the distance the game mines fastest from.

### 4. Check the players

Scenario ▸ Player Settings… is where each slot's controller, race and colour live. A melee
map needs *Human* and *User Selectable* on every slot that has a start location; that is
what a new map is set to already. Force Settings… groups them into teams for the lobby.

> **Note.** A Use Map Settings map is different: give each player a fixed race. The game
> treats a player left on *User Selectable* as a melee player, hands them a base and
> workers, and removes every unit you placed for them. It also removes the units of a human
> slot nobody takes in the lobby, so put decorations such as beacons on Player 12, the
> neutral one.

### 5. Check the map

Tools ▸ Check Map… lists what the game would object to: a start location with no player,
units it would leave out, a section it would refuse, and so on. Double-click a line to go
to it.

View ▸ Walkability (Ctrl+Shift+W) draws the ground as a unit sees it: which areas connect,
where the chokes are and how wide, and which pockets cannot be reached at all. It updates
as you edit.

### 6. Save and play

Ctrl+S saves. A new map opens the Save dialog the first time, where the name and the file
format are chosen; `.scx` is a Brood War map. From then on Ctrl+S writes the file in place
(Chrome, Edge, the desktop app) or downloads it (Firefox, Safari); the notice at the
bottom right says which.

To try the map, press Ctrl+F5 (Tools ▸ Test Map). The game cannot be handed a map from the
outside, so the editor writes it into a `scmJS` folder under the game's *Maps* folder,
where **Single Player ▸ Custom Game** lists it; the desktop app then starts the game as
well. In the editor at scmjs.dev, Ctrl+F5 plays the map in a browser tab instead, until
you choose StarCraft under **Edit ▸ Preferences ▸ Testing**. See [Test Map](#test-map).

That is a playable melee map. Triggers, briefings, custom unit settings and everything a
Use Map Settings map needs are in the sections below.

## Coming from SCMDraft 2

Most of what you know from SCMDraft 2 applies here. This section covers what carries over,
what is in a different place, and what to check before you move a map you care about.

### What carries over

- **Your maps.** Open the `.scx`, `.scm` or `.chk` file as it is; there is nothing to
  convert. On save the editor rewrites only the parts of the file that changed (unless you
  choose *Smallest that plays* when saving): your edits, and any fixes the Repair plugin
  made to a damaged map when it opened (see [Damaged and protected
  maps](#damaged-and-protected-maps)). Everything else, including sections and archive
  files it does not understand, is saved exactly as it was.
- **Text triggers.** The Text Trigger Editor uses SCMDraft's TrigEdit syntax, so trigger
  text can be pasted in either direction. It is a plugin that is off by default: turn on
  TrigEdit in Plugins ▸ Manage Plugins… (see [The Text Trigger
  Editor](#the-text-trigger-editor)).
- **`.trg` files.** File ▸ Import and Export read and write SCMDraft's `.trg` format. A
  `.trg` stores string numbers rather than text, so use it only between copies of the same
  map; use text triggers between different maps (see [Importing, exporting and checking
  triggers](#importing-exporting-and-checking-triggers)).
- **Undo depth.** The history keeps 200 steps by default, as SCMDraft does. You can change
  this in Preferences.

### What is different

- **Layers have single-key shortcuts.** `T D U S L F C` switch between Terrain, Doodads,
  Units, Sprites, Locations, Fog of War and Cut / Copy / Paste, and `[` and `]` change the
  brush size. Every command can be given other keys on Preferences ▸ Hotkeys (see
  [Keyboard and preferences](#keyboard-and-preferences)).
- **Dialogs are in the undo history.** Each OK or Apply in Player Settings, the Trigger
  Editor and the other dialogs is one undo step, in the same history as your terrain
  strokes. A resize and a tileset change are one step each too.
- **Saving depends on where the editor runs.** The desktop app and Chrome or Edge save
  over the file you opened; the desktop app copies the old file to a `.bak` first. Firefox
  and Safari download every save instead (see [Saving](#saving)).
- **Plugins are different.** SCMDraft's plugins are Windows programs and do not run here.
  scmJS has its own plugins, several of them on by default (see [Plugins](#plugins)).
- **Symmetry has limits.** It does not mirror the Blend brush or pasting, and the Tile
  brush does not flip edge tiles (see [What it does not do](#what-it-does-not-do)).

### Before you move a project

- Keep a copy of the map as SCMDraft last saved it.
- Open the map and run [Check Map](#check-map). It lists what the game would refuse or
  silently drop, which is worth knowing before you change anything.
- Make one small change, save, and play the map in the game. Then open the saved file in
  SCMDraft and check that SCMDraft still opens it as you expect.

## Terrain

The Terrain layer's palette has six tabs. Five are brushes, and the sixth protects what
they have laid:

| Tab | What it does |
| --- | --- |
| [Isometric](#the-isometric-brush) | Paints terrain types and lays the cliffs and edges around them. The one to use for almost everything. |
| [Rect](#rect-tile-and-blend) | Paints flat ground of one terrain type, with StarEdit's random variation. No cliffs, no edges. |
| [Tile](#rect-tile-and-blend) | Lays any single tile, or a [block of tiles](#the-sheet-and-blocks) picked from the tileset's sheet: cliff pieces, doodad pictures, anything the tileset has. |
| [Blend](#rect-tile-and-blend) | Lays a tile next to one you picked, chosen from those whose facing edge continues it. |
| [Heal](#heal) | Mends seams, the lines where two tiles' pictures do not meet, with look-alike tiles that play the same. |
| [Pin](#pin) | Lays nothing. It marks tiles that the Isometric, Rect and Heal brushes and the fills then leave alone. |

![Cliffs and a shore laid by the isometric brush, with a 3×3 brush ghost](images/terrain-isometric.webp)

Drag to paint. `[` and `]` resize the brush from 1×1 to 7×7, Alt+click picks the terrain
or tile under the cursor, and right-click offers Pick and Fill Area. The Properties panel
breaks the tile under the cursor into group, slot, elevation, walkability and
buildability.

*Remove stranded units*, at the top of the palette, deletes the ground units a stroke has
just left where they cannot walk, as part of the same undo step. The game would remove
them anyway when the map starts. Buildings are kept, because the game creates them on any
ground.

### The isometric brush

The isometric brush is StarEdit's diamond brush. It sets the diamond under the cursor to a
terrain and works outward from there: a neighbour that cannot border the new terrain
becomes the terrain in between, and cliff faces stack as tall as the tileset draws them. A
single click of high ground gives a small mesa; a wider brush gives flat high ground
inside a cliff ring.

The brush works from the map's isometric record, a part of the file that only editors
read. Protected maps often have it stripped. When such a map opens, the Repair plugin
rebuilds the record: exactly where the ground was laid with the isometric brush, and as a
best guess elsewhere. The Isometric tab warns when the record and the ground disagree, and
when part of the map is ground the brush cannot join up with, such as hand-placed tiles or
another editor's work.

### Rect, Tile and Blend

![The Rect tab](images/palette-rect.webp) ![The Tile tab](images/palette-tile.webp) ![The Blend tab](images/palette-blend.webp)

- **Rect** lays flat ground and nothing else, for filling an area you will shape
  afterwards, or for ground under a doodad.
- **Tile** is for the pieces the isometric brush will not give you: a single cliff tile, a
  doodad's tile, a corner the cliff sets do not have. The buttons beside the filter show
  the tileset four ways: grouped rows (each tile group as a labelled block), one grid of
  every tile, the [sheet](#the-sheet-and-blocks) and the [pieces](#pieces). The filter and
  the search box choose which groups each of the four views shows. The tab keeps its view,
  filter and search when you switch to another tab and back, until the editor is closed.
  When the tileset holds the same picture with the same flags several times, the grid
  lists it once. The same picture with different walking, building or height flags is a
  different tile, and the grid lists it separately.
- **Blend** is for joins the cliff sets never had: dirt into a doodad's base, one edge set
  into another, a hand-laid shoreline. Click a tile on the map to make it the anchor, and
  the palette lists for each side the tiles whose opposite edge continues it, best seam
  first.

None of the three changes the isometric record, so the isometric brush does not know what
they laid, and a later isometric stroke beside such tiles can lay over them. [Pin](#pin)
the tiles you want kept.

### The sheet and blocks

The Tile tab's **sheet** view shows the tileset the way its artist drew it: one row for
each tile group, sixteen tiles wide, the rows touching, with the group's number at the
left. Pictures that span several tiles and groups appear whole there: a doodad, a bridge,
the buildings and walls a mod adds. A thin dashed line separates groups that are not
consecutive. The button with two arrows beside the view buttons shows the tiles at full
size, scrolling sideways when the palette is narrower.

![The Tile tab's sheet view with a block picked](images/palette-sheet.webp)

A click picks one tile, as in the other views. A **drag picks a block**: a rectangle of
tiles as wide and high as you dragged, which cannot cross a dashed line. With a block
picked:

- **A click lays it.** The Tile brush shows the whole block under the pointer, its
  top-left corner on the tile you point at, as a paste does. Empty places in the block
  leave the map as it is.
- **A drag repeats it.** The first copy goes where you press, and the drag lays further
  copies edge to edge wherever it passes, so a piece of wall or floor continues without a
  seam. The whole drag is one step to undo.
- **The fills tile it.** Fill Area and **Fill Map with This Block** repeat the block the
  same way, lined up on the tile you clicked or on the map's corner, and leave pinned
  tiles alone. With a block, Fill Area covers the same terrain around the tile you
  clicked, as the Rect fill does, not only the same exact tile.

![A Jungle temple picked as a block and laid three times by one drag](images/terrain-block.webp)

While a block is picked the brush size shows the block's size. Picking a single tile again
(a click in any view, the Tile # box, Alt+click on the map, or *Single tile*) goes back to
the single-tile brush. A block belongs to the map and tileset it was picked on. Symmetry
does not mirror a block: its pictures face one way, so it is laid under the pointer only,
as a paste is.

### Pieces

The Tile tab's **pieces** view lists the parts of the sheet that maps lay whole: a wall, a
ramp, a ruin, each drawn in its own outline. A click picks a piece as a block, to lay as
[above](#the-sheet-and-blocks), and the sheet then shows where it came from. Hold the
pointer over a piece for its size, its group and how often maps lay it; *Most laid first*
puts the pieces maps use most at the top.

Nothing in a tileset says where one picture ends and the next begins, so the editor goes
by how maps lay the tiles: two tiles that are neighbours in the sheet, and are laid as
neighbours most of the times either is laid at all, belong to one piece. At first only the
open map is read. **Learn from Maps…** reads every map in a folder you choose and keeps
what they lay in the browser for later sessions. When it is done, a notice says how many
maps it read and skipped, and how many pieces each tileset now has, and the line above the
pieces says how many learned maps this tileset's list comes from. Learning again replaces
what was learned. *Forget* (the eraser beside that line) discards it, and so does
**Preferences ▸ Storage ▸ Clear all data**.

- **The game's own maps teach no pieces.** A map laid with the Isometric and Rect brushes
  contains no pieces, so the view is mostly for [a mod's tilesets](#pictures-a-mod-adds)
  and for maps built tile by tile.
- **A repeated picture is one entry.** Where a tileset holds one picture several times,
  exactly or redrawn with slightly different dots, the pointer says how many copies the
  entry stands for. A copy under other flags is listed right after it and says what
  differs.
- **Alt+click picks a whole piece.** With pieces listed, Alt+click on the map in Tile mode
  picks the piece when the tile under the pointer is laid beside a neighbour from its
  piece, and the single tile otherwise.
- **What is learned belongs to the tileset's files.** A mod read from its folder and the
  same mod installed share it, and a new version of a mod that changes a tileset starts
  that tileset afresh.
- **A mod or a plugin can name pieces.** A mod's terrain file lists its pieces under the
  data set's name, and a plugin's named pieces come under its own heading. Both are listed
  before the learned ones, and the search box finds them by name. **Save as a terrain
  file…** (the button with a down arrow) writes what the view lists into such a file, for
  a mod to ship ([Terrain a mod declares](mods.md#terrain-a-mod-declares)).

### Heal

A **seam** is a line where two tiles' pictures do not meet: one tile ends lighter or
darker than the next begins. Ground laid with the isometric brush has almost none. Seams
appear around hand-placed tiles, stretched ramps and pasted blocks. While the Heal tab is
open the map marks every seam with a pink line, as [**View ▸ Seam
Overlay**](#overlays-and-tools) does, and the tab counts them.

Drag over a seam, and where the tileset has a look-alike tile that lines up better with
its neighbours, Heal lays that tile instead.

![The same ground before and after the Heal brush, with the seams marked](images/terrain-heal.webp)

Heal only takes a tile that is the same to the game: it walks, builds and blocks sight
exactly as the old one does, at the same height, and is the same kind of ground. A stroke
changes how the map looks and nothing about how it plays. Ground without a seam is left as
it was laid.

The status bar says what each stroke did: how many tiles it changed and how many seams
there were under it before and after. When it changed nothing, it says why:

- **No seam here.** The ground already lines up.
- **The seam is on a placed doodad.** Heal leaves a doodad whole. Convert it to terrain
  first if its tiles are what needs mending.
- **No look-alike tile.** The tileset has no tile that lines up better and plays the same.
  Mend the seam by hand with the Tile or Blend brush.

The tab's button does the same over the marked area, or over the whole map when nothing is
marked. On the game's own maps that removes about half of the seams and changes one tile
in a hundred. A stretched ramp gains less, since few tiles play the same as a ramp's.
*Always show* keeps the seams marked after you leave the tab.

### Pin

Pin keeps ground as you laid it. The isometric brush works out every tile around the
diamonds it changes, so a stroke beside a ramp you built tile by tile takes part of the
ramp with it. Drag the Pin brush over tiles to pin them, and such a stroke leaves them
alone.

![The Pin tab, and a stretched ramp whose pinned tiles an isometric stroke beside it has left whole](images/terrain-pin.webp)

- **What leaves a pinned tile alone:** the brushes that lay terrain by rule (Isometric,
  Rect and Heal), both fills and Replace Terrain. The status bar says when a stroke left
  pinned tiles alone.
- **What still writes it:** whatever you point at the tile. The Tile brush, Blend, a paste
  and a doodad all lay over a pin.
- **The cliffs around it follow the stroke.** The isometric brush still changes its own
  record under a pinned tile, so the ground around is drawn as if the tile had followed.
  Only the pinned picture stays.

The tab's *Unpin* choice makes the brush remove pins instead. **Pin All Hand-Laid Tiles**
pins every tile the map's isometric record does not account for, which on a map from
another editor is the ramps, blends and stray tiles its maker set by hand. With an area
marked on the Cut / Copy / Paste layer, it and the tab's other buttons work inside the
area. A doodad placed as terrain is pinned as it goes down, unless *Pin terrain doodads*
is unticked on the [Doodads](#doodads) layer.

Pinned tiles carry a mark in their corner while the tab is open, and **View ▸ Pinned
Tiles** keeps the marks on elsewhere. Pins are saved in the map file and move with their
tiles when the map is resized. The game does not read them, and another editor will not
keep them.

### Overlays and tools

Two overlays on the View menu show what the ground means to the game. **View ▸ Elevation
Overlay** tints each minitile by its height, and **View ▸ Buildability Overlay** hatches
the tiles a building cannot stand on.

![The elevation overlay tints each minitile by its height](images/terrain-elevation.webp)

![The buildability overlay hatches the tiles a building cannot stand on](images/terrain-buildability.webp)

**View ▸ Seam Overlay** marks the seams, the places where the ground's picture breaks. It
draws a line along every join between two tiles where the picture steps: one tile ends
lighter or darker than the next begins, by more than either picture changes by itself at
that edge. A seam is harder to see on rough rock than on a smooth slope, and the overlay
weighs it the same way. The stronger the line, the plainer the seam. The Heal tab turns
the overlay on while it is open.

![The seam overlay on a ramp stretched along a cliff: lines where its tiles do not meet](images/terrain-seams.webp)

Ground laid by the isometric brush is almost free of seams; a few stand around doodads and
cliff faces, where the game's own pieces meet roughly. Hand-placed tiles, a stretched ramp
and a pasted block show where they need touching up: [Heal](#heal) mends what it can
without changing how the map plays, and the Tile and Blend brushes are for the rest. The
overlay compares the classic pictures, so with Remastered Graphics on it marks the same
seams, whether or not the 2x pictures hide them.

**View ▸ Walkability** (Ctrl+Shift+W) draws the ground as a unit walks it: islands, the
areas the map divides into, the chokes between them with their widths, and the distances
between start locations. In the editor at scmjs.dev its panel (Tools ▸ Walkability…) can
also have the game itself walk the map: the regions the game plans routes over, real units
walked between the start locations, a group of twelve units timed through every choke, and
how fast each start location mines with 8, 16 and 24 workers.

**File ▸ Import ▸ Terrain from Image…** turns a picture into terrain with the isometric
brush, over the whole map or a rectangle. Walkability and Terrain from Image are plugins
that are on by default; see [Plugins](#plugins).

**Tools ▸ Replace Terrain…** turns every tile of one terrain type (or one exact tile) into
another, over the whole map or the area marked on the Cut / Copy / Paste layer. **Tools ▸
Fill Terrain** fills the whole map with the selected terrain. Both are one undo step.

### Symmetry

Symmetry mirrors what you do across the map's axes or about its centre. `M` or the toolbar
button turns it on and off, and the list beside the button picks the mode: left ↔ right,
top ↔ bottom, four-way, a half turn, quarter turns, or either diagonal. The last three
need a square map. While a mode is on, the axes show on the map and the ghost shows where
the copies will land.

- The terrain brushes (all but Blend), the fills and the fog brush also paint on the
  mirror images.
- Placing a unit, sprite, doodad or location places one at each image as well. Each copy
  goes to its own player: P1's start location gives P2's under the two-way modes, and
  P2's, P3's and P4's under the four-way ones. Neutral units and resources stay neutral. A
  doodad that would have to turn is skipped, and so is a copy that does not fit where it
  lands: on another doodad, or on the wrong ground.
- Selecting something also selects whatever stands at its images. Dragging then moves them
  all as mirror images, resizing a location resizes its copies, and Delete removes them
  all. A map made symmetric by hand works the same way.

Each change is one undo step. **Tools ▸ Symmetry…** describes each mode and has the option
to keep copies for the same player instead.

A doodad cannot be flipped, so across a left-right mirror its image is its *twin*: the
doodad the tileset drew as its mirror image. A ramp for a cliff running down to the right
gives the ramp for the cliff running up to the right, a bridge gives the bridge running
the other way, and a stretched one gives its twin stretched the same. Every ramp and
bridge of the game's eight tilesets has a twin, and selecting a doodad selects its twin
too, so the two move together.

![A cliff ramp and its twin placed across a left-right mirror](images/doodad-twin.webp)

The status bar names the twin, and says when the game's two do not play alike: the two
Desert cliff ramps differ in 83 small squares of height and ramp, the Ice ones in 16, and
in Badlands, Jungle, Ashworld and Twilight the cliff ramps are exact images. Across a
top-bottom mirror or a half turn a doodad has no twin, since no tileset has a ramp drawn
facing up the screen, and the same doodad is tried there instead.

#### Is the map the same on every side?

The Symmetry dialog also measures the map as it stands. Beside each mode is how much of
the ground plays alike on every side under it, so a map opened from somewhere else shows
which symmetry it was made with: a mirrored map reads 98% or more under its own mode and
far less under the others, and a map drawn freehand reads low under all of them.

![The Symmetry dialog on a mirrored map, with the places that differ listed](images/symmetry.webp)

Under the mode you pick, *The map as it is* says how many small squares (a quarter of a
tile each way, the size the game decides walking and height at) do not match their images,
split into walking, height and building, and lists the largest places as buttons. A button
applies the mode, goes to the place and turns on **View ▸ Symmetry Differences**, which
paints each such square red, or amber where only building differs, on both sides. Mineral
fields, geysers and start locations are checked too: each should have one of the same
kind, holding the same amount, at every mirror image of its position.

![The Symmetry Differences overlay marking the squares that differ on both sides of the axis](images/symmetry-differences.webp)

Some differences are the game's, not yours. A tile cannot be flipped, so the far side of a
mirrored map is built from other tiles, and the game's own ramp pairs do not carry quite
the same flags: mirror a Desert cliff ramp and 69 small squares stand at another height on
one side.

## Mod terrain

A mod's tileset can hold ground and pictures the game never had. This section covers how
to lay them. It applies only while a mod's data set is in use ([Data sets made from a
mod](game-data.md#data-sets-made-from-a-mod) says how to add one): with the game's own
data, none of these tiles are listed.

What the tileset's files say about the added tiles decides which brush lays them:

| The mod adds | Laid with |
| --- | --- |
| Flat ground: mud on high ground, a swamp, asphalt | The Rect brush ([Ground a mod adds](#ground-a-mod-adds)) |
| Pictures drawn across many tiles: ruins, buildings, walls, roads | The Tile brush, a block or a piece at a time ([Pictures a mod adds](#pictures-a-mod-adds)) |
| One of its own terrains again at another height, with edges drawn for it: Mud on high ground | The isometric brush ([Copied terrain](#copied-terrain)) |
| Another tileset's terrain copied in: Installation's floors inside a Badlands | The isometric brush ([Terrain from other tilesets](#terrain-from-other-tilesets)) |

A mod can also say all of this in a file it ships, and then nothing has to be found or
learned ([Terrain a mod declares](mods.md#terrain-a-mod-declares)).

### Ground a mod adds

A mod's tileset can hold flat ground the game never had: Cosmonarchy's Jungle has mud on
high ground, a swamp, asphalt and more. The tileset's files give that ground no terrain
type and nothing the isometric brush could join it with, so the Isometric tab does not
list it. Instead, the Rect tab lists the flat ground it can identify, below the game's
terrains:

- **The game's ground at another height.** Where a pair of tile groups has exactly the
  pictures of one of the game's terrains under other flags, it is listed under that
  terrain's name and its height: *Mud (mid ground)*, *Mud (high ground)*. Mid ground is
  the level of High Dirt. The Tile tab names those groups the same way, and its *Flat
  terrain* filter includes them.
- **Ground the open map lays.** A pair the map already uses as ground, left and right
  halves side by side, is listed as *Group* and its number. Nothing in a tileset tells
  flat ground from the pieces of a seam between two terrains of nearly one colour, so the
  map is what the editor goes by.
- **A pair you pick.** In the Tile tab, right-click and choose **Paint This Tile's Pair
  with the Rect Brush** to lay any pair as ground, on a map that has none of it yet.
  Alt+click on such ground in the map picks it too.
- **Ground the mod names.** A mod's terrain file can name its flat ground; those names are
  listed too, and so are the names a plugin gives.

All of these paint, flood-fill and take part in **Tools ▸ Replace Terrain…** like the
game's terrains. Replacing Mud with *Mud (mid ground)* raises a mud flat without changing
how it looks.

### Pictures a mod adds

Most of what a mod adds is not flat ground but pictures: ruins, buildings, walls, roads,
drawn over thousands of tile groups the way the game's doodads are. They are laid with the
Tile brush:

1. In the Tile tab's filter, choose *Added by* and the data set's name. The choice appears
   only when the tileset has more groups than the game's, and lists only the added ones.
2. Switch to the [sheet](#the-sheet-and-blocks). The pictures appear whole. Drag over one
   to pick it as a block and click on the map to lay it, or drag on the map to run a wall
   or a floor along.
3. For the parts the mod's own maps lay whole, switch to the [pieces](#pieces) view and
   choose **Learn from Maps…** with the folder of the mod's maps. The pieces are then
   listed ready to pick.

![A mod's added tiles in the sheet view, with a building picked as a block](images/mod-sheet.webp)

![The pieces view after learning from a mod's maps, and a piece laid on the map](images/mod-pieces.webp)

With *Added by* chosen, the grid and the pieces leave out what the mod repeats from the
game's own part of the table. The seams around a picture are the mod's own tiles too: pick
them from the sheet, or let the Blend brush find the tiles that continue an edge.

### Copied terrain

A tileset made for a mod sometimes holds one of its own terrains again at another height:
the same Mud, say, on mid and on high ground. The Rect tab already offers such a copy
("Mud (mid ground)", as [Ground a mod adds](#ground-a-mod-adds) says). Often the mod also
drew that terrain's edges again at that height: the pieces that join Mud to the ground
around it, Mud kept as it was and the other side repainted as the ground the copy is meant
to sit on. The isometric brush cannot use those pieces from the tileset's tables, because
they have no terrain type.

When a tileset holds a copy, the editor searches it once for such pieces, without being
asked. A short line in the Isometric tab says so while it searches, and the tab then lists
what it found under **Copied terrain**, named as the Rect tab names the copy. It finds
them by their pictures (each keeps the original edge piece's picture where that piece
shows the terrain), their flags (raised as the copy is) and the way the pieces are laid
out in the tileset, never by where a particular mod put them. What it found is kept in the
browser, so the next time a map on the same tileset files opens, the list is there at
once.

Painting a copied terrain works as the isometric brush does: the brush size, symmetry and
pinned tiles apply, and a stroke is one step to undo. The terrain is laid by the tileset's
own brush and each tile is written as the tile the mod drew for it. A tileset may hold the
same pieces several times, each set drawn to sit on a different ground (Mud against High
Dirt, Mud against Raised Jungle); the stroke takes the set that joins the ground under it
best. Where that ground is one of the tileset's terrains, the brush lays it under the
stroke first, so a copy painted elsewhere gets its own ground and that ground's usual
cliffs or edges around it. Where the pieces are drawn for ground the tileset has no
terrain type for, the stroke lays only where that ground already is, and the status line
says how many diamonds it skipped.

The editor keeps where copied terrain was painted as a small file inside the map
(`scmjs\copies.bin`), saved with it, moved by Resize, undone with the stroke and shared on
a shared map; the game never reads it. When another isometric stroke cuts into a patch,
the patch is laid again in the same step: the part the ground still holds stays with its
edges, and what the other stroke took is given to that stroke's ground. A few seams can
show where the patch was cut, and a small patch close to the cut may be dropped entirely.
The status line says how many diamonds were dropped and how many seams there are. A tile
laid by hand over a patch is left where it is.

A terrain is listed only when its pieces walk and build as the original terrain does at
the copy's height. One whose tileset lacks some of the edge's shapes is listed after the
complete ones, marked **incomplete**, with a tooltip that says how many shapes are
missing. In those places the brush lays the tile that joins best, and the status line
counts those cells. Cliffs are not offered this way: their faces carry heights of their
own that a copy does not raise the same way.

### Terrain from other tilesets

A tileset made for a mod often holds another tileset's ground copied in: Installation's
floors and walls inside a Badlands, say. That ground has no terrain type in the tileset,
so the isometric brush cannot lay it from the tileset's own tables. It can lay it from the
*other* tileset's: the Isometric tab's **From other tilesets** list paints such a terrain
with its own tileset's brush, cliffs and edges included, and writes each tile as this
tileset's copy of the same picture.

![The Isometric tab's From other tilesets list, and Installation floor painted on a mod's Badlands](images/mod-borrowed.webp)

The first time, the list is a button, **Find terrain from other tilesets**. It looks
through the game's other seven tilesets for terrains whose every tile has a copy here.

- **It runs in the background**, so you can keep editing: about ten seconds for a mod's
  Badlands of 40,000 tiles, with a progress bar and a **Stop** button. A stopped search
  resumes where it left off.
- **What it finds is kept in the browser.** The next time a map on the same tileset files
  opens, the list is there at once.
- **Copies are found by their pictures.** A mod's copies are rarely exact, since they were
  redrawn into the tileset's own colours, so a tile counts as a copy when it looks the
  same up close. Where one tile of an otherwise complete terrain has no copy, the
  closest-looking tile stands in for it, and the terrain's tooltip says how many tiles
  were substituted.
- **A mod's terrain file skips the search.** The terrains it gives are listed straight
  away, and their tooltip says the mod's file named the tiles.

Painting works as the isometric brush does: the brush size, symmetry and pinned tiles
apply, and a stroke is one step to undo.

- **Only the tiles around the stroke are written.** Ground that no borrowed stroke has
  painted counts as the other tileset's base ground, the one a new map of that tileset is
  made of (Floor for Installation), and the rest of the map is left as it is.
- **Later strokes continue earlier ones.** The editor keeps the other tileset's record of
  what you painted inside the map file, so cliffs and edges carry on across strokes and
  sessions. The record is saved with the map, follows undo and Resize, and is shared on a
  shared map. The game does not read it ([What the editor adds to a
  map](file-formats.md#what-the-editor-adds-to-a-map)).
- **Painting over it with another brush gives the ground back.** That part counts as base
  ground again at the next borrowed stroke, so a stroke does not continue edges that are
  gone.
- **Take back**, at the end of each tileset's list, undoes borrowed ground by painting:
  each cell gets the tile it had before the borrowed brush wrote it, and the border around
  what is left is laid again. Painting all of a patch back leaves the map as it was.

Two things it does not do:

- **Walk and build as the other tileset does.** Each tile walks, builds and stands at the
  height this tileset's copy says, and a mod often keeps its copies under other flags than
  the original: in Cosmonarchy's Badlands, about half of Installation's tiles have a copy
  that walks the same. View ▸ Walkability and the Elevation and Buildability overlays show
  what was laid.
- **Join the two grounds where no border is known.** Without a [drawn
  border](#drawn-borders) for a pair of grounds, the two meet with no transition. The
  status line after a stroke counts the seams; the Heal brush softens them, and the pieces
  view lists the transition pieces the mod's own maps use there.

#### Drawn borders

A mod that copies another tileset's ground in usually draws its own pieces for where that
ground meets the tileset's: a trim along a floor's edge, a cliff wall from a raised floor
down to dirt. With **Drawn borders** on, a stroke lays those pieces where its ground meets
the tileset's own, instead of the other tileset's edge to its base ground.

![The same stroke of Installation floor with a plain edge and with drawn borders](images/mod-borders.webp)

The switch is under the list's heading. It is on by default wherever a border is known,
and the editor remembers how you left it. The tooltip on each terrain says which grounds
it has borders against.

The editor learns the borders from the mod's maps, in this order:

1. **Find terrain from other tilesets**, so the editor knows which tiles are copies. The
   more of the other tilesets it knows, the better it tells a copy from a drawn piece.
2. **Learn from Maps…** in the Tile tab's pieces view. It reads the borders as it reads
   the pieces, the open map included, and says how many it found for each pair of grounds.

A mod's terrain file or a plugin can carry the borders instead, and then nothing has to be
learned.

The border is laid when the stroke ends, as part of the same undo step:

- Each border cell gets the piece the maps lay in its place, chosen so that it joins its
  neighbours.
- Where no piece joins, the cell is left as the plain edge: the borrowed ground's own tile
  on its side, the map's ground on the other. A shape of border that no map lays is left
  plain too.
- On the map's side, the tile that was there stays wherever it already joins, so plain
  ground is not scattered with pieces.

The status line counts the cells drawn, the cells left as the plain edge ("left hard"),
and the border tiles that walk unlike either ground, which part of a cliff piece usually
does.

## Doodads

Doodads are the trees, rocks, ruins, ramps and bridges of a map: pieces of terrain that
come with their own tiles and, sometimes, a sprite drawn over them. The palette is built
from the current tileset's own groups, with StarEdit's categories and placement rules.

![The Doodads layer on a Desert map, placing a sand dune](images/doodads.webp)

Picking a doodad arms placement, and the ghost turns red where the footprint leaves the
map, covers another doodad or sits on the wrong terrain. *Place anywhere* drops that rule;
*Snap to grid* keeps the footprint on StarEdit's two-tile isometric grid, for a move as
well as a placement. Right-click or Esc stops placing. With [symmetry](#symmetry) on, a
ramp or a bridge placed on one side of a left-right mirror puts its twin on the other.

The three buttons beside the category list set how large the previews are drawn: small
fits several to a row, large draws one per row so a doodad's detail can be read. The
choice is remembered.

Doodads have no names in the game data, so the search box matches what the data does say:

- the category: `bridge`, `temple`, `coastal`;
- the id: `#12`;
- the footprint: `6×6`;
- the sprite or unit an overlay draws: `hdrock`, `Xel'Naga Temple`;
- `ramp`, for anything whose tiles are ramp tiles (StarEdit files ramps under cliffs and
  walls).

The search stays in the box when you switch to another layer and back, and the palette
scrolls to the doodad you picked. Clearing the search (✕ or Esc) opens the picked doodad's
category, so it stays in view; choosing a category from the list leaves the search and
shows that category instead.

A placed doodad stays whole (its tiles, its record and any canopy or door overlay), and
removing one restores the ground underneath. When you want the tiles without the doodad,
such as a ramp to touch up piece by piece or a cliff edge to paint into, right-click it
and choose *Convert Doodad to Terrain* (the Properties panel has the same button). The
tiles stay, the doodad is removed, and any overlay it had remains as an ordinary sprite.
From then on the Terrain layer treats the cells as ground. *Place as terrain* in the
palette does the same at placement, for ramps and cliff pieces you mean to work over by
hand. With *Pin terrain doodads* ticked, as it is by default, the tiles laid that way are
[pinned](#pin), so a later stroke of the isometric brush beside them does not take them
apart.

### Stretching a ramp or a bridge

A ramp can be made wider and a bridge longer or wider as it is placed. With the doodad
picked, press where it should stand and drag along it instead of clicking. The ghost grows
by a step for every two tiles of the drag, and releasing the button places it.

![A cliff ramp being stretched three steps along its cliff](images/doodad-stretch.webp)

A doodad has ends and a middle: a ramp is two side walls with a slope between them, a
bridge two landings with a deck between them. The stretch moves the ends apart and lays
the middle again in the gap. The game's files do not say where the middle is, so the
editor finds it by comparing the pictures of the doodad's tiles, the way the Blend brush
finds a neighbour, and repeats the tiles that join each other best.

- **Direction.** A doodad stretches only the ways it has a middle to repeat, and the drag
  snaps to the nearest of them: a ramp along the cliff it cuts into, a bridge along its
  deck to make it longer and, for most bridges, across it to make it wider, with the rails
  where they were and more road between them. The status bar shows the ways on offer as
  arrows when the drag begins. Dragging the other way along a line stretches back from
  where you pressed. A doodad with no such line says so in the status bar. Holding Shift
  while dragging offers all four lines whatever the doodad: the two diagonals (two tiles
  across for each one down or up), straight across and straight down. Expect walls across
  the slope and rail ends in the road when you do: Shift is meant for pieces you plan to
  rework by hand.
- **The ground check covers the whole stretch.** Every added tile needs the same ground as
  the tile it repeats, so a ramp stretches along a straight cliff and turns red where the
  cliff bends or ends. *Place anywhere* drops the check as it does for any doodad.
- **It is placed as terrain.** A map's doodad list can only name a doodad as the game
  ships it, so a stretched one goes down as tiles, the same as *Place as terrain*. It
  cannot be selected or moved afterwards. Undo takes the whole stretch back in one step. A
  doodad with a sprite drawn over it keeps the one sprite. Its tiles are pinned unless
  *Pin terrain doodads* is unticked, so the isometric brush leaves the ramp whole when you
  paint beside it.
- **How clean the result is depends on the tileset.** The bridges of Badlands, Space
  Platform and Jungle are drawn to repeat and stretch without a visible join. Cliff ramps
  repeat with a faint join every two tiles, as the long ramps of hand-made maps do. The
  status bar counts the seams and **View ▸ Seam Overlay** marks them; the Heal, Tile and
  Blend brushes are there to touch them up.
- **Some ramps do not stretch.** A ramp built into a wall, such as the Badlands Structure
  ramp, is two tiles wide with a side wall in each. It has no middle, so stretching it
  gives a row of half ramps with wedges of wall between them. The drag does nothing for
  such a ramp and the status bar says why. Shift stretches it anyway.
- **It walks as the doodad does.** In most tilesets, the cliff-ramp tile that repeats best
  carries the tip of a wall, a rock two or three small squares across, which would block
  the slope if it were repeated at every step. In that case the editor repeats another of
  the doodad's own tiles instead, one that is walkable everywhere the first is, so the
  slope of a stretched cliff ramp is clear in every tileset. When a stretch forced with
  Shift leaves spots a unit cannot walk, the status bar counts them, and View ▸
  Walkability shows them.

## Units

The Units layer places everything the game has a unit for: the three races' units and
buildings, heroes, critters, resources, start locations, beacons and powerups. The palette
groups them by race, and the search box takes a name or an id. With a data set made from a
mod that has more unit types than the game, the extra types appear under a heading named
for the data set, by race and buildings; see [Data sets made from a
mod](game-data.md#data-sets-made-from-a-mod). A type of the game's that the mod renamed
into something else (a Zerg unit where the game has a Terran building) moves under that
heading too, by the race and kind the mod gives it. When the mod's races are named and
list their units ([Races a mod adds](mods.md#races-a-mod-adds)), those types are grouped
under the race's name instead. The Trigger Editor's unit lists follow the same groups.

![The Units layer: marines placed, and a tank refused because it overlaps them](images/units.webp)

Picking a unit type arms placement, and each click on empty ground places one for the
player selected at the top of the palette. Esc or right-click stops placing and drops you
into select mode, where a click selects, a drag on empty ground marks a box, and a drag on
a unit moves it. Del deletes the selection.

**Snap to grid** puts buildings, resources, start locations and beacons on the tile grid
by their placement box, the way StarEdit stores them, and every other unit on the nearest
tile centre. Turn it off for pixel placement. It applies to a move as well as a placement,
so dragging a unit that sits off the grid brings it back onto it.

The **placement checks** are on by default and refuse a spot with a red ghost and a reason
in the status bar. They are the rules the game applies when it loads a map, silently
dropping the units that do not fit:

- no overlapping collision boxes for ground units and buildings;
- buildable tiles under a building's whole placement box;
- walkable ground under a unit.

The unit in the way is outlined. Untick the checks to stack units on purpose, and expect
the game to keep only the first.

A plugin can add rules of its own to these, such as a mod's ship that goes on water only.
A spot one of them refuses has the same red ghost, and the reason in the status bar is the
plugin's.

![Unit Properties](images/unit-properties.webp)

Double-click a unit for every field its record holds: owner, position, hit points,
shields, energy, resources and hangar count with their "used" ticks, the special
properties (cloaked, burrowed, lifted off, hallucinated, invincible), and the related-unit
link an add-on or a Nydus Canal uses. The game links two units only when each names the
other, so setting the related unit sets the other unit back to this one. With several
units selected, only the fields you touch are written to all of them, so a mineral line
can be set to one amount in one go.

An add-on placed in its spot beside its owner's building is linked to it, as StarEdit
does, and so is a building placed where a free add-on of its owner stands. Nydus Canals
are linked in pairs as they are placed: each one to its owner's last canal without an
exit. A Refinery, Extractor or Assimilator starts with 5000 gas, as a geyser does; without
an amount in its record it would have none in the game. Mineral fields and geysers are
always placed for Player 12, whatever owner the palette has, as StarEdit places them,
because a melee game removes resources that belong to any other player.

**Tools ▸ Auto-place Start Locations…** puts one start location per player on a ring or in
the corners, each moved to the nearest ground the placement checks accept, and selects
them so you can drag them where you want. For a melee map, the Melee Wizard plugin
(Plugins ▸ Browse Plugins…) lays out symmetric start locations with mineral lines and
geysers at the distance the game mines fastest from; see [Plugins](#plugins).

## Sprites

There are two kinds of sprite. Pure sprites are a graphic drawn where it stands with no
unit behind it: tree canopies, markers, glows. Unit sprites are records the game turns
into a unit when the map loads, which is how StarEdit does Installation doors and traps.

![The Sprites layer](images/sprites.webp)

The palette has a tab for each. Pure Sprites lists all 517 entries grouped as Units,
Effects and Doodads, the last named after the graphics file since the game has no names
for them. Placement is free: click anywhere, and no rule refuses a spot. The *Disabled*
tick is the sprite flag that starts a door or trap closed or switched off. Sprite
Properties also shows the 0x4000 bit StarEdit writes on some doodad overlays; the game
does not read it, and a sprite faces the way its own animation sets.

Doodad overlays are ordinary sprites and can be selected here too. The Properties panel
says which doodad one belongs to, and warns that moving it alone leaves the doodad's tiles
behind.

## Locations

Locations are the rectangles that triggers refer to, as in "bring a unit to *Beacon*" or
"create a unit at *Spawn*". A melee map needs none.

![The Locations layer with two locations](images/locations.webp)

Drag on empty ground to create one, drag the eight handles to resize, drag inside to move,
and use the arrow keys to nudge the selected ones (with nothing selected they scroll the
view). *Snap* can be off, 8 or 16 pixels, one tile, or 64 pixels; a move snaps the box's
corner rather than the pointer, so a box picked up off the grid lands on it. The palette
lists every location in use, and Scenario ▸ Locations… is the same list as a sortable
table.

![Location Properties](images/location-properties.webp)

Double-click one for its name and exact bounds, and for the elevation ticks: a location
applies only on the ticked elevations, which is how you keep a trigger from firing on the
cliff above it. An amber stripe on a location's row marks one that leaves out at least one
elevation.

A location can be stored inverted, its right edge left of its left edge or its bottom
above its top; some maps do this on purpose, and the bounds in Location Properties can set
it. The game finds no units inside such a location, so Bring and the other conditions and
actions that look for units there see nothing, while a unit created there still appears at
its centre. The map draws an inverted location with a dashed edge, and dragging one of its
handles makes it an ordinary location again.

A map has a fixed number of location slots: 64 in StarCraft 1.00 maps, 255 in Hybrid and
Brood War ones. A new location takes the lowest free slot, deleting one empties it, and
triggers keep pointing at the slot they named.

The 64th slot is **Anywhere** (the editor counts slots from 0, so it shows as 63). It is
the location every trigger can pick, and the game and other editors depend on it covering
exactly the map. It is pinned at the top of the list with a lock, never drawn, never
picked by a click, and cannot be moved, renamed or deleted. If a map's Anywhere has gone
missing or no longer matches the map, the editor offers to put it back.

A map built with euddraft (the build tool for eudplib) has no readable locations in the
file. euddraft stores its loader in the location table, scrambled, and the game puts the
real locations back when the map starts. If drawn, those slots would cover the whole map,
so the editor hides locations when it opens such a map and says so in a notice. Its *Show*
button or the Locations eye brings them back. The next map with real locations shows them
again, unless you have turned them on or off yourself in between.

## Fog of war

The fog of war decides which tiles a player starts the game unable to see. Every player
has their own. On a new map every tile is fogged for every player, and the editor draws it
that way until the first stroke. Only Use Map Settings games read the fog a map sets: a
melee game starts every player fully fogged whatever the map says.

![The Fog of War layer at 50% zoom, clearing an area for Player 1](images/fog.webp)

Select any of the eight players at the top of the palette, and every stroke and fill edits
all the selected players at once; *View* picks whose fog the map and minimap show. *Fog*
and *Clear* are the brush modes, Shift-drag paints the opposite, and Alt+click picks up
which players have fog on a tile. Fog All, Clear All, Invert and Copy Fog act on the whole
map for the selected players.

Fogged tiles darken over everything, units and locations included, in the tint the game
itself uses for that tileset.

## Cut, copy and paste

To copy part of a map, drag on it with the Cut / Copy / Paste layer active (`C`) to mark a
rectangle, then Ctrl+C or Ctrl+X. On the object layers the same keys act on the selection
instead, and the clip is the selection's bounding box carrying just those objects, so a
base can be copied from either side.

![A marked area copied and being pasted](images/clipboard.webp)

*Include* says both what a copy takes and what a paste lays down: terrain, doodads, units,
sprites, locations, fog. Terrain carries the ground under the doodads too, so a paste
without doodads shows plain ground rather than half a tree. Doodads are pasted with their
overlays, units get fresh ids with add-on and Nydus links kept when both ends came along,
and locations take free slots. Location slots are the only thing a paste can run out of.

Ctrl+V arms the pointer with a ghost of the clip. A click stamps it and stays armed for
the next; Esc or right-click stops. *Merge* adds to what is there; *Replace* clears the
units, sprites and doodads under the clip first, though never locations. Terrain from a
different tileset is refused, since tile numbers mean something else there, while the
objects still paste. The clip survives File ▸ Open, which is how a base moves between
maps.

A clip stretches as a doodad does (see [Stretching a ramp or a
bridge](#stretching-a-ramp-or-a-bridge)), which is how a ramp or a wall made by hand, or
copied from another map, is made longer. Press where the clip's corner should go and drag
instead of clicking: its picture is pulled out along the drag, the ends moved apart and
the middle laid again, and releasing pastes it. Mark the piece with both its ends in the
area, since the ends are what stay as they are. A stretched clip pastes its terrain only,
into the ground itself: a doodad's record cannot name half a doodad, so the picture goes
down as tiles, and units, sprites, locations and fog stay behind. The drag snaps to the
ways the piece has a middle to repeat, and Shift offers all four.

A piece worth keeping for other maps, such as a ramp, a bridge or a cliff corner, can be
saved as a *stamp* (Edit ▸ Save as Stamp…, or the right-click menu on the marked area) and
laid down on any later map from Tools ▸ Stamp Library…; see [Plugins](#plugins).

## Triggers

Triggers turn a map into a scenario: *when* these conditions hold, *for* these players,
*do* these actions. A Use Map Settings map is built from them. A melee game ignores the
map's triggers and applies its own rules, so a melee map needs none. (Blizzard's melee
maps carry the three standard triggers, for defeat, victory and starting resources, for
anyone who plays them as Use Map Settings.)

Several editors work on the same list of triggers, and you can switch between them freely:

- **The Trigger Editor** (Ctrl+T): StarEdit's form.
- **The Text Trigger Editor**: the triggers as text in SCMDraft 2's syntax. It is a plugin
  that comes installed but turned off.
- **TrigScript**: triggers written as code. See [TrigScript](#trigscript).
- **Magenta** (Plugins ▸ Browse Plugins…): every trigger as a sentence, with a catalogue
  of StarCraft: Remastered EUD conditions and actions.

Mission briefings have an editor of their own. The [trigger reference](triggers.md) has a
page for every condition and action.

To see how a map's triggers fit together, the Trigger Map plugin (Plugins ▸ Browse
Plugins…) draws them as a graph: which triggers set a switch, a death counter or a
location and which ones read it, with a list of switches nothing sets, counters nothing
reads and triggers that never run.

### The Trigger Editor

Ctrl+T, or Triggers ▸ Trigger Editor…. A player filter on the left, the trigger list in
the middle, and for the selected trigger its players, up to 16 conditions and up to 64
actions.

![The Trigger Editor on Big Game Hunters' three melee triggers](images/trigger-editor.webp)

The Players tab offers the players and groups the game runs triggers for: Players 1–8, All
Players and the four forces. A trigger ticked only for other groups never runs, so those
groups (Player 9–12, Current Player, Foes, Allies and the rest, which are arguments rather
than owners) appear only when a trigger already has one ticked, so that you can clear it.

Every condition and action the game has is there, except that *Mission Briefing* is
offered only in briefings, since in a trigger it is never true. Each argument gets a
control to suit it (a player pick, a unit type list, a location list, a number, a text box
with the colour codes), and any value the lists do not include can still be typed as a raw
number, which is how EUD values and unusual unit ids get in. An item can be disabled
without deleting it; a disabled one is kept in the file and skipped by the game. *Preserve
trigger* is the flag that keeps a trigger firing more than once.

A new *Create Unit*, *Create Unit with Properties* or *Set Deaths* starts on Terran Marine
rather than *Any unit*: the game creates nothing for a unit class, and Set Deaths on *Any
unit* writes nothing. A Create Unit amount of 0 makes one unit, where elsewhere 0 means
all of them. The unit list of the two Create Unit actions holds only what the game will
create, the units of StarEdit's palette; larvae, eggs, traps, doors and the like are left
out, because the game refuses them.

### The Text Trigger Editor

The same triggers as text, in SCMDraft 2's TrigEdit syntax, so text from SCMDraft pastes
in and text from here pastes back out. Compile checks it and reports the first line that
does not parse.

![The Text Trigger Editor](images/text-triggers.webp)

It is the [TrigEdit](https://github.com/scm-js/plugin-trigedit) plugin, installed but off
by default. Turn it on in Plugins ▸ Manage Plugins…, and Triggers ▸ Text Trigger Editor…
appears, with its shortcut Ctrl+Shift+T.

A leading `;` disables a line, and a `Flags:` block carries the trigger flags SCMDraft has
no syntax for. The *Briefing* switch at the top edits the mission briefing in the same
syntax.

### Mission briefings

Triggers ▸ Mission Briefing Editor… (also Scenario ▸ Mission Briefing…) is the same form
over the briefing actions: text, portraits, transmissions and the pauses between them, one
briefing per player. The layout matches the briefings on Blizzard's own multiplayer maps.

![The Mission Briefing editor on Ground Zero](images/briefing.webp)

### Unit properties slots

Triggers ▸ Unit Properties Slots… is the table behind the *Create Unit with Properties*
action: 64 slots, each the hit points, shields and energy (as percentages), resources,
hangar count and special states a trigger applies to the units it creates. The action's
argument lists the slots by what they set and opens this editor on one.

![The Unit Properties Slots dialog](images/cuwp.webp)

### EUD

An EUD trigger uses a player or unit value outside the game's tables to reach other parts
of the game's memory ([EUD](triggers.md#eud) in the trigger reference has the details).
For this, the player pick next to a Deaths condition or Set Deaths action has an *EPD*
box. Type a memory address there and the editor works out the player value that reaches it
through the deaths table; for a raw value already set, the box shows the address it
reaches. Check Map points out the raw values so they are not mistaken for errors.

For named reads and writes of the game (a unit's hit points, a player's minerals), use a
[TrigScript program](trigscript.md#programs) or Magenta. Both make maps that play on
StarCraft: Remastered only.

### Importing, exporting and checking triggers

**File ▸ Import** and **File ▸ Export** (also Triggers ▸ Import Triggers… and Export
Triggers…) carry triggers as `.trg` files, SCMDraft's format, or as text. An import can be
added to the map's triggers or replace them. A `.trg` holds string numbers rather than
text, so it fits only a copy of the same map; text works between maps. From a terminal,
`scmjs map triggers export` and `import` do the same ([Triggers and strings as
text](cli.md#triggers-and-strings-as-text)).

**Triggers ▸ Validate Triggers** is [Check Map](#check-map) limited to the triggers.

## TrigScript

![The TrigScript editor on a wave-defence script: the files on the left and the code checked as you type](images/trigscript.webp)

TrigScript writes triggers as code: TypeScript files kept inside the map. It is a plugin
that is on by default, and Triggers ▸ TrigScript… opens it once a map is open. Each
`trigger()` call the script makes becomes an ordinary trigger, the same kind the Trigger
Editor shows, and plays on any version of the game. Code inside `program(() => { … })`
runs in the game itself, with variables, arrays, functions and loops, and **a map with a
program in it needs StarCraft: Remastered**.

TrigScript has [a guide of its own](trigscript.md):

- [Quick start](trigscript.md#quick-start): a first script, from opening the window to the
  triggers it makes.
- [Writing triggers](trigscript.md#writing-triggers): `trigger()` and the helpers for
  writing many at once.
- [Programs](trigscript.md#programs): code that runs in the game. Its language and its
  library of modules have guides of their own: [TrigScript
  language](trigscript-language.md) and [TrigScript library](trigscript-library.md).
- [Coming from eudplib](trigscript.md#coming-from-eudplib): where each eudplib and
  epScript idea went, for map makers who build EUD maps with euddraft.
- [Testing and Simulate](trigscript.md#testing-and-simulate): trying the script in the
  simulator, and tests that run after every change.
- [The workspace](trigscript.md#the-workspace): the script window, its files, and the
  script in a panel beside the map.
- [Reference](trigscript.md#reference): every function, and what is not supported.

## Scenario settings

The Scenario menu holds the map's own tables. Nothing in a dialog changes the map until OK
or Apply, and what an OK or Apply wrote is one undo step: Ctrl+Z after closing the dialog
takes the whole of it back, and Ctrl+Y puts it on again.

### Map Properties, Players, Forces, Colours

![Map Properties](images/map-properties.webp)

**Map Properties** (Alt+Enter) sets the name and description the lobby shows, the tileset,
the size and the revision, and has buttons that open the other settings dialogs.

Changing the tileset refills the terrain with a terrain you pick, because tile numbers
mean something different in every tileset. It also removes the doodads; units, sprites,
locations, fog and triggers stay. You can also keep the tile numbers, to see what they
draw in the new tileset. **Resize / Crop Map…** grows or trims the map about a corner or
the centre. Each is one undo step: Ctrl+Z puts back the old size or tileset, with the
terrain, doodads and units the change removed. (On a shared map, both clear everyone's
undo history instead.)

![Player Settings](images/player-settings.webp)

**Player Settings** sets each slot's controller (Human, Computer, Rescuable, Neutral…),
race, colour and force. Under a mod's data set the race list also has the races the mod
adds, when they are named ([Races a data set
adds](game-data.md#a-map-remembers-its-data-set)); a race the map holds that nothing names
shows as *Race* and its number and is kept as it is.

![Force Settings](images/force-settings.webp)

**Force Settings** groups the players into up to four teams and sets, per team, allied
victory, shared vision, allies and random start locations.

**Player Colors** picks each slot's palette colour and, for Remastered, a custom RGB,
random, or the player's own choice; OK or Apply repaints the map in them. The palette is
the game's 22 colours in StarCraft: Remastered's order: Red, Blue, Teal, Purple, Orange,
Brown, White, Yellow, Green, Pale Yellow, Tan and Dark Aqua, then Pale Green, Bluish Grey,
Cyan, Pink, Olive, Lime, Navy, Magenta, Grey and Black. Pointing at one shows its number
and name. What the game shows depends on the map's revision:

- **Brood War and Remastered 1.21+**: the game reads the palette colours. Only the first
  twelve work this way. For the others, StarCraft 1.16.1 shows a wrong colour and
  Remastered shows the player's usual one; Tools ▸ Check Map warns about this.
- **StarCraft 1.00, Hybrid and Remastered without Brood War**: StarCraft 1.16.1 shows
  every player in their slot's usual colour, whatever the map says. Remastered takes the
  colours from a second colour table in the map, which only it reads and which the editor
  writes whenever a colour is not the slot's own. All 22 colours work this way.

In Remastered, a custom RGB gives the player any colour, which is the way to the ten past
the first twelve in a Brood War or Remastered 1.21+ map. Random and the player's own
choice both show as Random in the lobby; with the player's own choice, the player can
change it from a list. A player left on Random gets a different colour each game.

![Player Colors](images/player-colors.webp)

### Units, upgrades and technology

![Unit Settings](images/unit-settings.webp)

**Unit Settings**, **Upgrade Settings** and **Technology Settings** edit the cost and
availability tables:

- a unit's hit points, armour, build time, cost and weapon damage, a custom name, and
  which players may build it;
- an upgrade's cost and levels;
- a technology's cost, and whether each player starts with it or may research it.

A row on *use default* shows the game's own numbers greyed out, and starts from them when
you untick it.

A map's settings cover the game's 228 unit types, 61 upgrades and 44 technologies; that
size is fixed by the map format. A unit type, upgrade or technology a mod's data set adds
past those is listed in its dialog, which says it has no per-map settings ([Data sets made
from a mod](game-data.md#data-sets-made-from-a-mod)). Upgrades and technologies are named
as the mod's own lists name them where it has them (`arr\upgrades.txt` and
`arr\techdata.txt`).

### Strings

![The String Editor](images/string-editor.webp)

Every piece of text a map carries (its name, the force names, location names, every
trigger message) is a numbered string, and the **String Editor** lists them all with where
each is used. An edited string keeps its number, so triggers and locations still point to
it. *Delete unused* clears every string that nothing refers to.

The row of buttons inserts the game's colour codes, each drawn in the colour it produces,
and the preview under the box shows the string the way the game draws it. The same codes
work in every field whose text the game draws: the map name and description, force names,
custom unit names, and the text of a trigger or briefing action. Each of those fields
shows the string as the game draws it until you click into it, and has a palette button at
its right-hand end.

The previews follow Remastered's rule, where a colour set on one line carries onto the
next. StarCraft 1.16.1 reset the colour at every line break, so an older map's text can
show in colours its author did not choose. The *1.16.1 colours* tick (also in Preferences
▸ View) switches every preview to the old rule, and the Repair plugin offers to write the
resets the old game supplied. Two codes do something you might not expect, in both games:
`<01>` goes back to the colour before the last change rather than to the default, and once
the text is grey (`<05>`) the game ignores every later colour code in the string. The
previews follow both.

**File ▸ Export ▸ Strings (.txt)…** writes every string to a numbered text file, and
**File ▸ Import ▸ Strings (.txt)…** reads such a file back, replacing the strings by
number. That is a way to translate or proofread a map's text outside the editor.

**Text that looks garbled.** If a map's text opens as nonsense, often Korean or Japanese
text in an older map, the editor guessed its encoding wrong. A map file does not say what
encoding its text is in, so the editor guesses from the bytes when the map opens. Open
**Scenario ▸ Map Revision…**, choose the right encoding (*Korean*, say), and every string
is fixed at once. The same choice decides how the text is written on save, so a map made
for 1.16.1 on a Korean Windows stays readable there. A new map is UTF-8, which Remastered
reads, and a map moved to Remastered's string table becomes UTF-8 too. Western text saved
as Windows-1252 can go wrong in Remastered, which reads some of it as Korean: "Ärger
Don’t" shows as "훣ger Don뭪" (see [the string table](chk-format.md#str)). Text saved as
UTF-8 always shows as written. A character the chosen encoding cannot hold is saved as
`?`; Check Map and the Save dialog say so beforehand.

### Sounds and switches

The **Sound Editor** lists the map's sounds with the `.wav` files in the archive. You can
import, play and remove sounds, and add files that are in the archive but not in the list.
Import takes any file the browser can decode (MP3, FLAC, AAC, Ogg, WAV in any encoding)
and writes it as a WAV in the format picked next to the button. The default, 22050 Hz
16-bit mono, matches the game's own sounds; the smaller presets are for maps near the size
limit. A *Play WAV* action then names the file. Some maps made for Remastered carry Ogg
sounds instead; Remastered plays them in a map of any revision, while StarCraft 1.16.1
stays silent, and Check Map points them out.

A trigger can also play one of the game's own sounds, a unit's voice or an interface
click, without the file being in the map. In the Trigger Editor, **Browse…** beside a WAV
argument lists the map's sounds and the game's together. Search by file name, by unit, or
by when the unit says the line: "marine yes" finds the four things a Marine says when
ordered. In a Transmission the list opens on the lines of the unit the action already
names. The line under the field says what the path is, and warns when it is neither in the
map nor one of the game's. The list does not play the sounds.

**Switches** names the 256 switches triggers set and test, so the trigger editors show
"Gate open" rather than "Switch 3".

## Checking, testing and saving

Before a map is played, it can be checked for common mistakes, tried in the game, and
saved in the form you want to release.

### Check Map

![Check Map on a new map: no start locations yet](images/check-map.webp)

Tools ▸ Check Map… looks for what the game would refuse or silently drop. A map with no
triggers is judged as a melee map and one with triggers as a scenario, since that is how
each is played.

- **The file:** missing sections, and any section whose length the game does not accept,
  with what the player would see (*Invalid Scenario* in the map list, *Error loading
  scenario file* as a game starts, in every game type or only in Use Map Settings, a
  briefing that does not play); a revision the game does not know; a map side longer than
  256; a Brood War tileset on a revision without Brood War, and an Installation map with
  no triggers, which the game plays only as Use Map Settings. A verification table
  (`VCOD`) that fails the game's check for the map's players is reported, and Save puts
  StarEdit's table, which always passes, in its place.
- **Players and start locations:** players without a start location, named together, which
  eliminates them at once in melee and only moves the opening view in a scenario; several
  start locations for one player (the game uses the last); start locations for Players
  9–12; player colours on a StarCraft 1.00 or Hybrid map, which StarCraft 1.16.1 does not
  show, and colours past the twelve the game takes from the palette.
- **Units the game leaves out:** in a scenario, the placed units of a player whose race is
  User Selectable (the game removes them and hands out melee start units instead) and of a
  slot that is not in the game; in melee, everything but start locations and Player 12's
  resources and critters; ground units standing where they cannot walk; resource amounts
  past 65,535, which the game keeps as 16 bits; more than 1700 units, or units off the
  map.
- **Text:** a string table past STR's 64 KB of offsets (Save refuses it), or a Remastered
  string table in a revision that does not read it; a map name or force name longer than
  the lobby shows (Remastered counts the name's bytes as UTF-8, where a Korean syllable
  takes three), and a description longer than StarCraft 1.16.1 shows; UTF-8 text a 1.16.1
  player sees garbled; Windows-1252 text Remastered shows as Korean; a custom unit name on
  a type that uses the default settings (the game ignores it).
- **Triggers:** a missing or moved Anywhere location; locations that are unused or not set
  at all (a location action without one does nothing); strings that do not exist; unit and
  player values the game does not have; condition and action types it does not have, which
  crash StarCraft 1.16.1 (Remastered takes such a condition as false and skips such an
  action); Create Unit, Set Resources and Set Score for Players 9–12, which do nothing;
  Create Unit of a unit class or of a type StarEdit's palette leaves out, which makes
  nothing; a trigger ticked twice for one player, which runs twice; a trigger with flag
  0x02, which defeats every other player each time its actions run; Mission Briefing in a
  trigger, and a briefing that does not start with it; AI scripts a trigger owned only by
  people, rescuable or neutral slots cannot run; Play WAV actions with no file in the map,
  and Ogg sounds, which only Remastered plays; switches tested for Set but never set.
- **Terrain:** tiles with bit 15 set, which the game treats as a creep flag, though in
  play such a tile shows no creep and takes no Zerg building; tiles from groups the
  tileset does not have; tiles only Remastered's tilesets have; tiles from terrain neither
  StarCraft 1.16.1 nor Remastered has, which means the map was made for a mod (not listed
  while that mod's data set is in use); a missing or outdated isometric record.

A map with triggers gets three more checks:

- a human player with no way to win or lose: no Victory, and no Defeat or win for another
  player (in a scenario nobody wins or loses unless a trigger says so);
- no Set Mission Objectives;
- with hyper triggers present, a Wait or a person's Transmission in another trigger of the
  same player, which fights them for the player's one wait slot (see
  [Waits](triggers.md#waits) in the trigger reference).

Double-click an issue to go to it. The same check runs inside the Save dialog.

From a terminal, `scmjs map check` runs the same check over any number of maps, and can
fail a CI build on it ([Checking a map](cli.md#checking-a-map)).

### Test Map

![The Test Map dialog](images/test-map.webp)

Tools ▸ Test Map (Ctrl+F5, or the toolbar's Test button) hands the map to the game. The
desktop app has one place to send it: StarCraft. The editor at scmjs.dev has two,
StarCraft and the browser, and **Send the map to** at the top of **Edit ▸ Preferences ▸
Testing** chooses which one Test Map uses. It is the browser until you choose. The Tools
menu also has **Test in StarCraft** and **Test in Browser**, which go to that place
whatever the choice. **Tools ▸ Test Map Settings…** opens that Preferences page.

**StarCraft.** The game cannot open a map from the outside, so the editor writes it into a
`scmJS` folder under the game's Maps folder, where Single Player ▸ Custom Game lists it.

- **The desktop app** finds the installation (or takes a folder you pick) and starts the
  game as well.
- **Chrome and Edge** write the map into a folder you pick once. Start the game yourself
  and open the map under Single Player ▸ Custom Game.
- **Firefox and Safari** download the map; move it into the game's Maps folder.

The folder, and in the desktop app whether the game starts, are set under StarCraft on
Edit ▸ Preferences ▸ Testing. The first test in a browser with no folder yet opens a
dialog to pick one.

**The browser.** In the editor at scmjs.dev, **Tools ▸ Test in Browser** opens the map on
the site's play page, scmjs.dev/play, which runs the game in a browser tab. The map goes
straight from the editor's tab to that one, and testing again sends the new version to the
same tab. The game runs from your own StarCraft files: the first time, the play page asks
for the folder StarCraft is installed in. Blizzard's map editor download is not enough to
play.

How the map is played is set under *This browser* on **Edit ▸ Preferences ▸ Testing**:

- **Game type.** *From the map* (the default) plays with the map's own settings when it
  has computer players or units placed beyond the start locations, and as a melee game
  otherwise. *Use Map Settings* and *Melee* always play that way. *Choose on the play
  page* opens the map on the play page's setup screen, which lists the map's forces and
  slots as the game's own lobby does, and nothing starts until you press Start Game.
- **Your race**, **your slot** for Use Map Settings (the first open one, or a player you
  name), and for melee the number of **computers** and their race. Where the map fixes a
  slot's race or has fewer places, the map's settings win.

**Keeping the game.** **Save Replay** in the play page's Game Menu saves the game you are
playing as a replay file, as far as it has been played. When the game ends, the play page
offers it again beside **Watch the Replay**, **Analyse in the Editor**, which opens the
replay in a new editor tab with Aftermath, and **Play Again**.

**Debugging triggers.** **Tools ▸ Debug Triggers in Browser** plays the map in a panel
under the map instead of a tab, always with the map's own settings, and shows what its
triggers do while you play:

- **Pause**, **Step Frame**, **Next Pass** and **Previous Pass**. A *pass* is one time the
  game runs the triggers: every 31 frames, or more often while Waits are running out.
  Going back replays your own orders, so stepping forward again reaches the same game;
  giving an order after going back plays on from there instead.
- A timeline with a column for each pass: how many triggers fired (green), were held at an
  action such as a Wait (amber), or stopped at a condition (grey). Click a column to see
  that pass.
- The triggers of the selected pass, each with what happened to it: *fired*, *held at
  action 2: Wait*, *condition 2 did not hold: Deaths*. The game stops checking a trigger's
  conditions at the first that does not hold, so that is the one named. Click a trigger to
  open it in the Trigger Editor. Triggers a build step added, such as a TrigScript
  program's, are listed but have no row of their own to open.

Run the command again to rebuild the map and start over in the same panel.

> **Note.** Testing and debugging in the browser come with the scm-sim plugin and appear
> only in the editor at scmjs.dev, not in the desktop app or an editor hosted elsewhere. In
> those, Test Map always goes to StarCraft and Preferences ▸ Testing offers no choice.

**A map for a mod.** While a mod's data set is in use (see [Data sets made from a
mod](game-data.md#data-sets-made-from-a-mod)), the map Test Map builds carries it, so the
play page knows which mod the map was made for. StarCraft started on its own plays with
the game's own data rather than the mod's, and the dialog warns you. It also warns when
the chosen target cannot use the data set.

From a terminal, `scmjs map trace` runs a map's triggers in the game and lists which
fired, and `scmjs map test` plays scenarios you write and checks how each ended ([Triggers
in the game](cli.md#triggers-in-the-game)).

### Saving

Ctrl+S writes the map back where it came from.

- **Chrome, Edge and the desktop app** keep a handle to the file you opened, so Save
  writes in place once the browser has asked for permission.
- **Firefox and Safari** give the editor a file's contents but no way to write it back, so
  every save is a download, and the notice at the bottom right says so.

Save As (Ctrl+Shift+S) and Save Copy As… open the Save dialog. Save Copy As… writes a copy
and leaves the open map's name and file as they were.

![The Save dialog](images/save.webp)

The Save dialog asks for a file name, a format and what to keep. Everything else is folded
away underneath and can be left alone:

- **Format**: `.scx` (Brood War), `.scm` (original StarCraft), or a bare `.chk`, the
  scenario alone with no archive around it. Under it the dialog names the map's revision
  and which versions of the game play it: a new map is Brood War 1.04, which plays in
  Brood War (1.16.1 included) and in StarCraft: Remastered. Scenario ▸ Map Revision
  changes the revision; the extension does not.
- **What to keep**: *Everything* writes the whole file, so any editor can open it and
  nothing is lost. *Smallest that plays* leaves out the parts only an editor uses and
  compresses the archive the way StarEdit does. The map plays exactly the same, but an
  editor that opens the file later loses the isometric brush, the doodads as objects you
  can select and move, and the switch names. *Custom* gives each of those parts its own
  tick, with what leaving it out costs written underneath; hover over a tick to see which
  sections it covers. Only the saved file changes: the map you have open keeps everything.
- **Archive** (folded): the compression, StarEdit's encryption tick, and the other files
  in the archive. PKWARE is what StarEdit writes, and every StarCraft version reads it;
  zlib is smaller but only Remastered reads it (StarCraft 1.16.1 cannot open such a map);
  none is the largest and readable by anything. A map keeps the compression it was opened
  with. The sounds and the files plugins keep in the archive each have a tick, so a copy
  for release can leave them out. Files in the archive the editor cannot name, which are
  common in protected maps, are kept exactly as they were, and the fold says how many
  there are. When the archive has no room for them and the files the save writes, the ones
  the map never refers to are left out, and the dialog says so: the game cannot open them.
- **Sections** (folded): every section the file will hold, with its size and whether it
  changed, was left out or was merged.

If Check Map finds problems, the dialog says how many and shows the first in full, beside
a button that opens Check Map for the rest. The problems do not stop the save. A new map
has one warning: it has no start locations yet. The options confirmed here are what Ctrl+S
reuses for that map from then on.

**The file a save replaces** is kept, so a bad save can be undone:

- **The desktop app** copies the old file to a `.bak` beside it first (`Lagoon.scx` to
  `Lagoon.scx.bak`, replacing an older `.bak`). If the `.bak` cannot be written (a
  read-only folder, say), the save still goes through, a notice says why, and the old file
  goes to Previous Versions instead.
- **Chrome and Edge** cannot create a file beside the one they save, so the replaced
  version is kept in the browser's storage: the last three for each file name. **File ▸
  Previous Versions…** lists them: **Open** puts one in its own tab with "(previous)"
  added to its name, and **Save As** writes it out as it was.
- **Firefox and Safari** download every save and replace nothing, so there is nothing to
  keep.

Preferences ▸ Files ▸ Saving turns this off.

**Maps built on save.** A map with a TrigScript program is built by TrigScript as the file
is written. The file you save is the one the game plays. It also carries the map as you
see it in the editor, and that is what comes back when you open the file again. A notice
shows while the build runs, with a button to save without waiting for it. If the build
fails, the map is still saved and the notice says what went wrong; the file lacks the
built part until a later save succeeds. Test Map builds the same way, and stops on a
failure instead.

**Save to scmjs.dev…**, under File and under Account, keeps a copy of the map on your
scmjs.dev account as a numbered revision with a note. It does not change where Ctrl+S
writes. See [Keeping maps on scmjs.dev](#keeping-maps-on-scmjsdev).

### Comparing two maps

**Tools ▸ Compare Maps…** compares the open map with another one and marks on the map
where they differ: what changed since the last version, what a co-author did to their
copy, or what you have changed since a moment ago.

Choose what to compare with:

- **Another open map.** Open the other version in a tab of its own (File ▸ Open…, or File
  ▸ Previous Versions… for a version a save replaced) and pick it from the list. The other
  map is taken as the older of the two, so a unit this map has and the other does not is
  listed as *added*.
- **This map as it is now.** The editor keeps a copy of the map as it stands, and from
  then on shows everything you change. The copy lasts until you choose something else or
  close the map.

The dialog then says what differs, with a button for each place that takes you there:

- **The ground:** how many tiles differ, joined into places where they touch, the largest
  first.
- **Units:** added, removed, moved, or changed where they stand (hit points, resources and
  the other properties). A unit removed and one of the same type and player added within
  four tiles of it count as one unit that moved.
- **Locations:** added, removed, or moved, resized or renamed. Anywhere is left out.

**View ▸ Differences** draws the same on the map and follows your edits as you make them.
It can be turned on once the map has something to compare with. Ground that differs is
magenta. What this map has and the other does not is green, what only the other has is red
and dashed where it was, and what moved or changed is yellow, with a line from where a
moved unit stood.

What a map is compared with belongs to that map: each open map has its own, and switching
tabs brings it back. Comparing changes nothing in either map.

Two maps of different sizes are compared from the top left corner, and the tiles only one
of them has are not counted as differences. Two maps of different tilesets have their
units and locations compared but not their ground, since a tile number means a different
picture in each. A doodad shows up as the ground it changes. Sprites, fog, triggers,
strings, players and the other settings are not compared here: `scmjs map diff` lists the
triggers, strings, players and forces from a terminal, and its `--picture` draws the same
marks as a picture for a review. [Maps in git](cli.md#maps-in-git) covers keeping maps in
git.

### Recovery copies

While a map has unsaved changes, the editor keeps a copy of it in the browser's storage
(the app's own storage in the desktop app): every two minutes, and whenever the editor
goes to the background (another tab, the window minimised). The copy is removed as soon as
the map is saved or closed, so a copy only survives when the editor closed with work
unsaved: a crash, a closed tab, a power cut.

At the next start the **Recover Maps** dialog lists what was left, with the map's name,
its file, its size and when it was copied. **Restore** opens the map in its own tab with
its changes unsaved, under its old file name, so Ctrl+S writes back to the same file
(after the browser asks again for permission). **Later** keeps the copies for the next
start, and File ▸ Recover Maps… lists them at any time. Maps still open in another tab or
window are never listed there.

Quitting the desktop app and answering Don't Save removes the copies. A copy only covers
changes up to the moment it was made, and it lives in this browser: it is not a backup of
the file, and clearing the site's data removes it. Preferences ▸ Files ▸ Recovery turns
the copies off or changes how often they are made.

### Export an image

![The Export Image dialog](images/export-image.webp)

File ▸ Export ▸ Image (.png)… renders the whole map to a PNG. The scale decides what the
picture shows: at 32 pixels per tile it is the full game art, at 8 or 16 the same art
smaller, at 4 and 2 the average tile colours with units as minimap dots, and at 1 pixel
per tile the game's minimap. Units, locations, fog and the grid each have a check box.

To show how a map was made rather than how it ended up, the Timelapse plugin (Plugins ▸
Browse Plugins…) records the map one change at a time and exports the recording as a GIF
or a WebM video; see [Plugins](#plugins).

Tools ▸ Statistics… counts what the map holds (units per player, resources, doodads,
triggers, strings), and Ctrl+F finds a unit, location, sprite, string or trigger by name.

## Replays

The editor opens StarCraft replays (`.rep` files) and shows, on the map the game was
played on, what the players did: where buildings went down and when, where units were
sent, each player's build order and actions per minute, and the chat, on a timeline you
can scrub or play. Map makers use it to see which paths and chokes players use, where and
when they expand, and whether one start location plays differently from another.

Replays come with the [Aftermath](https://github.com/scm-js/plugin-aftermath) plugin,
which is installed and on by default. To open one:

- **File ▸ Open Replay…** picks one or more replays;
- **File ▸ Open…** takes a replay as well as a map;
- dropping replays anywhere on the editor opens them.

Replays from every version of the game are read. **View ▸ Aftermath** opens Aftermath's
panel even when no replay is open, so you can drop replays on it.

### A replay's tab

Each replay opens the map it was played on in a tab of its own. A replay opens view-only:
its tab has an eye where the unsaved-changes dot would be, and the status bar says *View
only*. You can scroll, zoom, switch layers and select things, but nothing can be changed
or saved:

- the palette, Layers and Properties panels are hidden (the View menu has the layer
  switches);
- the tools do nothing, and every menu item and dialog that would change the map is
  greyed;
- the toolbar leaves out Save, Undo and Redo, Cut and Paste, the brush, Symmetry, Players
  and Triggers, and has an **Edit a Copy** button in place of Save.

Save Copy As… still works. **Edit a Copy** (the button, or File ▸ Edit a Copy) opens an
ordinary copy of the map in a new tab, which asks where to save the first time you save
it.

Switching tabs switches replays, each keeping its own place on the timeline, and closing
the tab closes the replay. In the editor at scmjs.dev, *Replays* in the menu bar is
highlighted while a replay's tab is active.

### The timeline and the panel

While a replay's tab is active, a timeline runs under the map: Play and Pause, the time
and the speed, a graph of the game, and marks for the fights, the chat and players
leaving. Space plays and pauses, ← and → go ten seconds back or forward (a minute with
Shift), and Home and End go to the start and the end.

The column on the right has the game's details, the players, and tabs for the build order,
the chat and the rest. On the map, each player's buildings and orders are drawn in their
colour as the timeline moves. The [Aftermath
README](https://github.com/scm-js/plugin-aftermath#use) describes every part.

![Six replays of Crescent Moon open, each in a tab with an eye. The one in front shows its Map at ten minutes: buildings outlined in their player's colour, a fight boxed and labelled Turning point, the timeline underneath with the fights marked in red over a graph of who was ahead, and Aftermath's column on the right](images/replay-map.webp)

### The Replay view

In the editor at scmjs.dev, a replay's tab opens on the **Replay**: the game itself
replaying in the map's place, from the game's files you installed. Blizzard's map editor
download is enough for this. A switch in the top-left corner goes between the Replay and
the **Map**, the overhead view with Aftermath's marks and heat maps. The timeline drives
whichever is shown.

![The same moment on the Replay: the game's own picture of the fight, with the Map and Replay switch in the top-left corner and the Vision menu under it in the timeline](images/replay-view.webp)

While the Replay is shown, the editor keeps the tools that still make sense there:

- zoom works on it: View ▸ Zoom In and Zoom Out, Zoom to Fit, and the toolbar's
  magnifiers;
- the grid, the locations and other plugins' overlays are drawn over it, and View ▸ Grid,
  Locations and Location Names turn them on and off;
- View ▸ Fog of War shows the game's own fog, through the eyes picked in the **Vision**
  menu under the replay: everyone, or one player;
- the status bar's tile and position follow the pointer, and the minimap shows where the
  game looks; press or drag on it to move the game's camera;
- pointing at a unit shows what the game's console would: its name, owner, hit points and
  what it is doing.

Whatever applies only to the map behind it is left off the toolbar and greyed in the
menus: the layers, selecting, the clipboard, Find, the brush and the map's own toggles
such as Units or Elevation.

### Analysis

In the editor at scmjs.dev, every replay you open is also analysed: the game is played
through in the background to see what really happened rather than what was ordered. Once
it is done, Aftermath shows the units where they stood, what each player really built and
lost, the fights and the key moments, and a camera (*Spectate*) that follows the action.
The build order is then written the way players write one, with the supply each step was
begun at (`9 Spawning Pool`), under a card that names the opening. **View ▸ Replay
Analysis** opens a larger window with each player's economy, tech, scouting and production
over the game. Its Macro tab shows when each production building stood idle while there
was money to spend, and when workers stopped.

![The Replay Analysis window on its Economy tab: each player's income a minute, what they left unspent and how long they were supply blocked, over a chart of income through the game](images/replay-analysis.webp)

Open several replays of one map and **Map stats** combines them: how each start location
did, which bases were taken and when, where the fights happened, and the ground no unit
ever entered.

![Map stats over six games of Crescent Moon, the whole map in view: a heat map of where units were lost along the paths between the bases, circles where fights happened with how many, and each start and base marked with how often it won or was taken](images/replay-map-stats.webp)

### Play From Here

In the editor at scmjs.dev, **Play From Here** on the replay's timeline opens the replay
on the play page at the moment shown, seen as the player picked in the **Vision** menu.
The game stops there. Take one of the players and play on alone, against a community bot,
or with others who join by an invite. Going back to an earlier moment returns to watching
the replay.

Once you have taken a player, **Save Replay** in the Game Menu saves the whole game as one
replay: the original up to your moment, and what you played after it. **Try Again From
Here** in the Watch Replay menu goes back to the moment you took over, with the same bot
on the other side, and the end of the game offers it too.

### Sharing a replay

**Share** on the replay's timeline makes a link to the replay. Choose **From the start**
or the time under the playhead, and for a time, whether whoever opens the link **Watches**
or **Plays as** one of the replay's players. **Copy link** copies it.

A link needs the replay on your scmjs.dev account. The first time you share a replay, the
button reads **Keep and copy link** and saves the replay to your account; a replay the
account already has is not uploaded again. If you are signed out, the button asks you to
sign in first, and the link is ready once you have. Anyone with the link can open it.

A link with a time opens the replay at that moment, paused. A link that says to play opens
the play page instead, on a card that names the moment and the player: **Play from here**
runs the game to the moment and stands you in it, paused, with a **Start** button. Someone
whose browser has no StarCraft yet chooses the folder on that card.

The command line makes the same links from a replay file:
`scmjs replay share game.rep --at 6:42 --play Drywater` ([A moment in a
replay](cli.md#a-moment-in-a-replay)).

> **Note.** In the desktop app and an editor hosted elsewhere, Aftermath works from the
> players' orders alone: there is no Replay view and no analysis.

### Replays of a mod

A replay saved on the play page from a game of a mod names the mod. Aftermath then shows
*Replay of a mod* with the mod's name, its hash, its makers' link and the plugins that
ran. In the editor at scmjs.dev it plays the replay with the copy of the mod your browser
keeps, the one added on the play page (Game Menu ▸ Mods ▸ Add a Mod…, see [the mods
guide](mods.md#on-the-play-page)):

- the Replay view plays the game with the mod, its plugins running where they ran;
- the analysis plays it the same way, so the Game, Analysis and Cast tabs fill as for any
  replay;
- Play From Here opens the play page with the mod.

When the browser does not have the mod, or has another version of it, the Replay view and
the analysis say so, with the mod's hash and its makers' link, and play nothing.

The replay's map itself is drawn from the editor's data set, like any map. When that data
set does not have the mod's terrain, those tiles are hatched and the editor says so, with
a button to draw from the mod's folder ([Terrain the data set has not
got](game-data.md#terrain-the-data-set-has-not-got)).

Names and costs come from the data set the editor draws with. Add the mod as a data set
(Help ▸ Game Data… ▸ Add a data set…, see [Data sets made from a
mod](game-data.md#data-sets-made-from-a-mod)), or press **Attach the Mod's Folder…** in
Aftermath's panel, and units, upgrades and technologies are named by the mod. Until then
they show by number.

When a mod's plugins run, the replay plays at about the game's own speed, which you notice
in two places:

- the analysis takes over ten minutes for a twenty-minute game;
- jumping ahead on the timeline to a part not yet played makes the game play forward to
  that moment, and the timeline shows how far it has got. Going back is quick: the game
  returns to a moment kept on the way. A drag along the timeline moves the game once, when
  the drag ends.

## Plugins

Plugins add tools to the editor, and several of the tools in this guide are plugins. Most
come installed and on; a few more are a click away in **Plugins ▸ Browse Plugins…**.

| Plugin | Starts | Where | What it does |
| --- | --- | --- | --- |
| [Aftermath](https://github.com/scm-js/plugin-aftermath) | On | File ▸ Open Replay… | Opens replays over their map; see [Replays](#replays) |
| [Paint](https://github.com/scm-js/plugin-paint) | On | Tools ▸ Paint… (Ctrl+Shift+P) | Lines, shapes, spray and text, from the palette's pick |
| [Repair](https://github.com/scm-js/plugin-repair) | On | Tools ▸ Repair Map… | Repairs damaged and protected maps as they open |
| [scm-sim](https://github.com/scm-js/plugin-scm-sim) | On | Tools ▸ Test in Browser, Debug Triggers in Browser | Plays the map on scmjs.dev/play, or under the map with its triggers shown |
| [scmjs.dev](https://github.com/scm-js/plugin-scmjs-dev) | On | Account menu | Your [scmjs.dev account](#your-scmjsdev-account) |
| [scmscx.com](https://github.com/scm-js/plugin-scm-scx) | On | File ▸ Find on scmscx.com… | Searches the scmscx.com map archive |
| [Stamp Library](https://github.com/scm-js/plugin-stamp-library) | On | Tools ▸ Stamp Library… (Ctrl+Shift+L) | Pieces of map kept across maps |
| [Terrain from Image](https://github.com/scm-js/plugin-image-to-terrain) | On | File ▸ Import ▸ Terrain from Image… | Turns a picture into terrain |
| [TrigScript](https://github.com/scm-js/plugin-trigscript) | On | Triggers ▸ TrigScript… | Triggers as code; see [TrigScript](#trigscript) |
| [Walkability](https://github.com/scm-js/plugin-walkability) | On | View ▸ Walkability (Ctrl+Shift+W) | The ground as a unit walks it |
| [TrigEdit](https://github.com/scm-js/plugin-trigedit) | Off | Triggers ▸ Text Trigger Editor… (Ctrl+Shift+T) | Triggers as SCMDraft text |
| [Magenta](https://github.com/scm-js/plugin-magenta) | Browse | Triggers ▸ Magenta… | Triggers as sentences, with Remastered EUD |
| [Melee Wizard](https://github.com/scm-js/plugin-melee-wizard) | Browse | Tools ▸ Melee Wizard… (Ctrl+Shift+M) | Start locations and mineral lines |
| [Mod Editor](https://github.com/scm-js/plugin-mods) | Browse | File ▸ Open a Mod… | A mod's tables, strings, pictures and scripts, with the map drawn from them; see [Mods](mods.md) |
| [Section Explorer](https://github.com/scm-js/plugin-section-explorer) | Browse | Tools ▸ Section Explorer… (Ctrl+Shift+H) | The map file, section by section and byte by byte |
| [Timelapse](https://github.com/scm-js/plugin-timelapse) | Browse | View ▸ Timelapse… | Records the map as you build it |
| [Trigger Map](https://github.com/scm-js/plugin-trigger-map) | Browse | Triggers ▸ Trigger Map… | The triggers as a graph |

*On* plugins are installed and running. *Off* plugins are installed but must be turned on
in Plugins ▸ Manage Plugins…. *Browse* plugins are installed from Plugins ▸ Browse
Plugins….

![The Walkability overlay on Big Game Hunters](images/walkability.webp)

A few that need more than a line:

- **Paint** lays down whatever the active layer's palette has picked, so it paints units,
  doodads, sprites, terrain or fog depending on the layer.
- **Stamp Library** keeps named pieces of map, such as a ramp, a bridge, a cliff corner or
  a mineral line, in the browser's storage. Click one and it hangs under the pointer,
  drawn with the map's graphics; click to lay it down. Stamps can be searched, tagged,
  exported and shared as a line of text.
- **Melee Wizard** lays out symmetric start locations, and mineral lines and geysers at
  the distance the game mines fastest from, with presets for main, natural and third, a
  symmetry check and a resource summary.
- **Timelapse** records one frame per change and plays the recording back with a box
  around each change. Export it as a GIF or a WebM video. Opening the same file again
  continues the same recording.
- **scm-sim** is the game engine behind the play page. Besides Test in Browser and Debug
  Triggers in Browser, it is what Aftermath and Walkability use to have the game play a
  replay or walk a map. It works only in the editor at scmjs.dev.

![The Paint panel, drawing a line of the terrain palette's pick](images/paint.webp)

Each plugin's own README, linked in the table, has the details.

### Adding and managing plugins

![Browse Plugins](images/browse-plugins.webp)

**Plugins ▸ Browse Plugins…** lists the plugins the project publishes; press Install on
one and it shows where the code comes from before adding it. The plugins listed there are
reviewed before they are listed.

**Plugins ▸ Manage Plugins…** lists what is installed, turns each on or off, and takes the
address of any other plugin: a GitHub repository, a link to its `plugin.json`, or
`http://localhost:3000/` while you write one. A plugin that has settings keeps them on its
own page under Edit ▸ Preferences ▸ Plugins.

There is no sandbox: a plugin has the same access as the editor itself, so only add
plugins you trust. The Add screen shows the manifest, the repository and the addresses the
plugin will fetch from.

Browse Plugins also lists two plugins for people writing their own: [Hello
World](https://github.com/scm-js/plugin-hello-world), an example with nothing in it but a
Tools menu item, and the [API
Playground](https://github.com/scm-js/plugin-api-playground), a code editor for trying the
plugin API on the open map. Installing plugins, what they are allowed to do, and writing
one are covered in [docs/plugins.md](plugins.md).

## Your scmjs.dev account

[scmjs.dev](https://scmjs.dev) is the project's own service. An account there does two
things for the editor:

- it keeps maps for you, with a history of revisions and links that give anyone a copy;
- it lets you share the map you have open so others can edit it with you at the same time
  ([Editing a map together](#editing-a-map-together)).

None of it is required. The editor works completely without an account, and it sends
nothing to scmjs.dev until you use one of these features; there is no request at startup
unless you are already signed in.

The `scmjs` command line can sign in too, and make a copy link or an edit link from a map
file on your computer ([Sharing from the terminal](cli.md#sharing-from-the-terminal)).

All of it lives in the scmjs.dev plugin, which is installed and on by default. If you
would rather not see the Account menu at all, turn the plugin off in Plugins ▸ Manage
Plugins….

### Signing in

![The Account dialog, signed in](images/account.webp)

**Account ▸ Sign in to scmjs.dev…**, or the *Sign in to scmjs.dev* cell at the right end
of the status bar, starts the sign-in. Sign in with Discord: the provider's own page opens
in a small window, you approve it there, and the window closes itself. The editor never
sees a password, only a display name and an id from the provider.

Once you are signed in, the same cell (or **Account ▸ Account…**) opens the Account
dialog, which shows:

- your name and the sign-in you used;
- a *Status* list of what the account can use: map storage, shared editing, and the AI
  features (on your own key; see [The AI](#the-ai));
- how much of your map storage is in use;
- the maps you are sharing (see [Your shared maps](#your-shared-maps)).

Its buttons open your account page on scmjs.dev (to link another sign-in, or delete the
account and everything with it), open My Maps, and sign out. Under *Settings*, a tick
hides the status-bar cell.

scmjs.dev keeps the id and display name from your sign-in and the maps you store there.
The account page deletes all of it.

### Keeping maps on scmjs.dev

![My Maps: three maps on the account, one with two revisions](images/my-maps.webp)

**Account ▸ My Maps…** (also File ▸ Open from scmjs.dev…) lists the maps on your account,
newest change first, each with a picture, its tileset, size and player count, and how many
revisions it has. The box above the list searches the names, tilesets, file names and
notes. The map you last opened or saved from here is picked when the list arrives, and its
revisions appear on the right: the number, the note you wrote, the file name, the size and
when it was saved. Up and Down move through the list, and Enter opens the map.

- **Open** puts the picked revision in the editor, asking first if the map you have open
  has unsaved changes.
- **Download** saves the file to disk as it was uploaded.
- The note can be added or edited later, and the map renamed.
- A revision can be deleted, except the last one; to remove that, delete the map.

![Save to scmjs.dev: a second revision of Big Game Hunters with a note](images/save-to-scmjs.webp)

**Account ▸ Save to scmjs.dev…** (also under File, beside Save Copy As) saves the open map
to the account, as a new map or as the next revision of one you pick; the map it was
opened from or last saved to is picked for you. Write a note saying what changed, and
choose whether to include a one-pixel-per-tile picture for the list. The file is what File
▸ Save would write, with the save options you last confirmed, so what comes back is
playable. It is a copy: Ctrl+S keeps writing to the file on your disk, and nothing on the
account changes until you save there again.

Revisions are numbered in order and a number is never reused. Saving a file whose bytes
are already on the account costs no storage; only the new note is kept. Storage is 250 MB
per account, shown as a bar in both dialogs.

### Giving someone a copy

A link can hand a map to anyone: whoever opens it gets a copy of the map in their own
editor, without signing in. The copy is theirs: it opens as a new file, File ▸ Save asks
where to keep it, and nothing they change reaches your map. To edit a map together
instead, see [Editing a map together](#editing-a-map-together).

**Account ▸ Copy Link to This Map…** saves the open map to your account (as the next
revision of the map it came from, or as a new map) and gives you the link, already on the
clipboard. The link opens the version you just saved, so a link you have posted somewhere
does not change under the people who follow it; tick *Let the link follow my later saves*
for one that opens whatever you save to that map next.

Pasted into Discord, Slack, a forum or most other places that show previews, a link to the
web editor shows a card with the map's name, who shared it, its tileset, size and players,
and its picture. A link that has been removed shows a card saying it no longer works.

**Embed…** beside a link in My Maps gives you that card as a picture to put somewhere
yourself, with the link around it: a forum post or signature (BBCode), a GitHub README or
a Discourse forum (Markdown), or a website (HTML). Pick the large picture (1200 × 630) or
the small one (600 × 315) for a signature, and copy the code. The picture's own address
opens nothing: only the link you wrap it in does. When the link is removed, the picture
says the map is no longer shared.

The picture of the map on the card is drawn by your editor when it saves the map to
scmjs.dev, so a map saved without the game's graphics installed shows its size instead.

In **My Maps**, the *Links* part of a map lists its links, how many times each was opened,
and **Remove** for each; a removed link stops working at once and the map stays. *Link to
#3* makes a link to the revision you are looking at, and *Link to the newest* makes one
that follows your saves. Deleting a revision removes the links to it, and deleting a map
removes all of its links. A map can have up to ten links.

Opening a link starts the editor with an *Open a Copy* dialog showing the map's name,
picture, size and who shared it; **Open a copy** opens it. **Account ▸ Open a Map Link…**
opens a link you paste in, which is how you open one in the desktop app.

## Editing a map together

![Big Game Hunters shared by three people: Kim's pointer beside the marines she just placed, Sam in Player Settings, and the edges of what each of them can see](images/share-editing.webp)

Several people can work on one map at the same time, each in their own editor. One of them
shares the map they have open and sends the others a link; whoever opens it gets the map
in their editor, and from then on every change anyone makes shows up for everyone:
terrain, doodads, units, sprites, locations, fog, the settings dialogs, triggers, strings
and sounds. Each person also sees the others' pointers on the map with their names, a
dashed box in their colour around what each of them has on screen, and which dialog they
are in.

Sharing goes through scmjs.dev: the person who shares needs a signed-in
[account](#your-scmjsdev-account), and the people joining need only the link.

### Sharing a map

![The Share dialog while the map is shared: the link, how long it is kept open, the three people in it, and Leave and End sharing](images/share-dialog.webp)

**Account ▸ Share this Map…** asks for a name for the map (its current name by default)
and how long to **keep it open**, and copies it to scmjs.dev when you press **Start
sharing**. The dialog then shows the link: **Copy** puts it on the clipboard for you to
send. A cell such as *Shared · 3 people* appears in the status bar, and clicking it opens
the dialog again. Pasted into Discord, Slack or a forum, the link shows a card with the
map's name, who shared it and, for a map kept open, its picture.

![Share this Map before sharing starts: the name, Keep it open set to For a week, and what that means](images/share-keep.webp)

*Keep it open* decides what happens when people leave:

- **Until everyone leaves** (the default) shares the map only while people are in it.
  Nothing is stored: sharing ends when you stop it, half an hour after the last person
  leaves, or when the server restarts.
- **For a day**, **for a week** or **for a month** saves the map to [My
  Maps](#keeping-maps-on-scmjsdev) and keeps it open at its link, so people can come and
  go as they like, on different days if they want. Each time everyone has left, the map is
  saved as a new revision with a note naming who changed it (*Edited together: Kim, Sam*),
  and the next person to open the link carries on from there. The time counts from the
  last edit, so a map people are working on stays open, and one nobody has touched for
  that long ends. The dialog shows the date: *ends 3 Oct unless someone edits it*.
- **Until I end it** keeps it open with no time limit. It still ends after a year with no
  edits.

When a map kept open ends, only the sharing ends: the map and its revisions stay in My
Maps. If the open map came from My Maps, sharing it adds a revision to that map rather
than making a second one.

The dialog lists who is in, in the colour their pointer is drawn in, and what each of them
has open. The link is the key: anyone who has it can join and edit, so send it only to
people you want in the map. Only you, as the person who shared it, see the link and the
controls:

- **Remove** sends one person out of the map. They keep what they had.
- **New link** makes the old link stop working without sending anyone out, for when the
  link has spread further than you meant.
- **Stop sharing** (**End sharing** on a map kept open) ends it for everyone. On a map
  kept open, **Leave** takes only you out and leaves it open for the others; you can
  change how long it stays open here too.

Up to eight people can be in one map, and an account can share five maps at a time,
counting both kinds. A map shared from the desktop app gets a link to the web editor,
since that is what anyone can open.

### Your shared maps

![The Shared maps part of the Account dialog: two maps kept open and one shared until everyone leaves, with who is in each, the last edit and when it ends](images/share-account.webp)

The **Shared maps** part of **Account ▸ Account…** lists every map you are sharing: who is
in it now, the last edit and who made it, and when it ends. Each has **Join**, **Copy
link**, **New link**, how long to keep it open, and **End sharing**. When you are already
sharing five, Share this Map… shows the same list so you can end one first.

![My Maps with a map kept open: marked Shared · 3 editing, with Put #1 into the shared map and End sharing](images/share-mymaps.webp)

A map kept open also has **Embed…** in that list and in the Share dialog. Its picture can
open a copy of the map (the default; a link to the newest revision is made for it) or the
shared map itself. The second lets anyone who sees the picture join and edit, and the
dialog says so. If the picture spreads further than you meant, **New link** makes the old
link stop working.

In **My Maps** a map kept open says so (*Shared · 2 editing*, or when it ends), and
**Join** opens it with whoever is there; **Open** still gives you a revision on its own.
While you are in one of your maps kept open, a revision of it has **Put #N into the shared
map**, which replaces the map for everyone with that revision: the way back if someone
spoiled it. Everyone's undo history starts again, as after a resize on a shared map, and
the map as it was is not kept unless you saved it first.

### Joining

![Joining from a link: the map's name, who shared it, and the name the others will see](images/share-join.webp)

Open the link in a browser and the editor starts with the Join dialog open. In the desktop
app, or in an editor that is already open, paste the link into **Account ▸ Join a Shared
Map…**. The dialog says which map the link leads to, who shared it and how many people are
in it; type the name the others will see you by and press **Join**. The map opens in a new
tab beside whatever you had open (or in place of the empty map the editor starts with).
Closing that tab leaves the shared map.

You can be in one shared map at a time. Joining another leaves the first, which stays open
as an ordinary map.

### Talking to each other

While a shared map's tab is active, a **Chat** button sits in the bottom-right corner of
the map, next to the tileset and zoom. It opens a small window over the map with what
everyone has written and a line to type in; Enter sends. What you type there goes to
everyone in the map and nowhere else, and typing in it does not trigger the editor's
shortcut keys.

When the chat is closed, a new message shows as a notice and as a count on the button.
Anyone who joins later sees what was said before them. The chat is kept only while people
are in the map: it is gone when sharing ends, or when everyone has left a map kept open,
and it is not saved with the map.

### When two people change the same thing

- **Your stroke is never cut in two.** While you hold the mouse button on the map, other
  people's changes wait and arrive when you let go. The same happens while a dialog that
  edits the map is open (Player Settings, the Trigger Editor, Unit Properties and the
  like); the others see that you are in it, next to your pointer and in the Share dialog.
- **The later change wins.** If two people paint the same tile, the change the server got
  second stays. If two people move the same unit, the first move stands and the second is
  dropped, because the unit is no longer where the second person's editor had it; the
  status bar says when some of your change no longer applied. A dialog's OK writes its
  whole table, so if two people change the triggers at the same time, the second OK wins.
  If you see someone in the Trigger Editor, agree with them in the chat before you open it
  too.
- **Your replaced version is kept.** If someone else's OK replaces triggers, a briefing or
  settings you wrote, and they had not seen your version, a notice says so and stays until
  you close it. **Put mine back** writes your version again, as one more undo step that
  everyone receives; closing the notice keeps theirs. This works when everyone in the
  session has an editor recent enough to say what each change was made from.
- **Undo is yours.** Ctrl+Z takes back your own changes, not other people's, and leaves a
  tile alone once someone else has painted over it. Undoing your own OK puts a table back
  only if nobody has written it since.
- **Resize, a tileset change and a raw section edit** replace the whole map for everyone,
  and everyone's undo history starts again. On a map you edit alone, a resize or a tileset
  change is an ordinary undo step instead.

### Saving, and when it ends

Saving is each person's own: File ▸ Save writes your copy to your disk, and anyone in the
map can save at any time. A map shared *until everyone leaves* is kept on scmjs.dev only
while it is shared, and nothing of it is stored there afterwards. A map kept open is one
of the sharer's maps in My Maps, and its revisions stay there after sharing ends. Everyone
still has the map open in their editor when sharing ends, so nobody loses work as long as
they save it.

A server restart ends a map shared until everyone leaves, but not a map kept open: the
editors in it reconnect on their own when the server is back and carry on.

If your connection drops, the status bar says *Reconnecting…* and you can keep working:
your changes are kept and sent once the connection is back, and you get everyone else's
changes from while you were gone. Meanwhile, the others see that you have lost the
connection. If you are away so long that the server has moved on, the shared map opens
again in a new tab with everyone's latest, and your copy stays open in its own tab, with a
note saying how many of your changes the others never got. After two minutes of trying,
the editor gives up and leaves the shared map; the map stays open, and the link still
works.

If the server cannot take one of your changes, your editor leaves the shared map and says
so. The map stays open; save it, or open the link again to carry on with everyone's
latest.

## The AI

![The Tools ▸ AI menu](images/ai-menu.webp)

**Tools ▸ AI** holds an assistant that reads and edits the open map with you, and tools
that lay out maps, write triggers, names and briefings, review a map and rewrite its
strings. They come with the scmjs.dev plugin and run on your own Anthropic API key.

Claude Desktop, Claude Code, Cursor and other AI apps can work on your maps too, the open
map included, with each change as one undo step. Claude Desktop needs no terminal: you
install scmJS into it from one file. See [AI tools](ai-tools.md).

### Adding your key

1. Make an API key at [console.anthropic.com](https://console.anthropic.com).
2. Open **Edit ▸ Preferences ▸ Plugins ▸ scmjs.dev** (or *Add your key…* in the Account
   dialog), paste the key under **Your Anthropic key** and press **Check and use**.
3. The key is checked with Anthropic first, which costs nothing. When it passes, the
   **Tools ▸ AI** menu, the assistant and the AI buttons in the editor's dialogs appear.

Only an Anthropic key works: the key is checked with Anthropic, and a key for another
service or for a model running on your own computer is refused. No scmjs.dev account is
needed for this. Anthropic bills each request to your Anthropic account. The key stays in
your browser: scmjs.dev passes it on with each AI request and keeps no copy. **Forget the
key** on the same page removes it, and the AI features with it.

A few things are the same for every feature:

- **What is sent.** Only what the feature needs: what you typed and the map's facts (size,
  tileset, players, what is where), and for some features a picture of the map, the
  strings or the triggers. The map file itself is never sent.
- **Undo.** Every change the AI makes is one undo step, labelled "AI: …", including what
  it writes to the name and description, strings, triggers, players and unit settings.
- **Cost.** Every AI dialog shows its progress while you wait, and what the request cost
  when it finishes.

### Where your key goes

Each AI request goes from your browser to the scmjs.dev server with your key attached. The
server passes it to Anthropic and sends the answer back. It keeps nothing of the request:
not what you typed, not the answer, not your key or your address. To limit everyone to 30
requests a minute, 1,000 a day and 4 at once, it counts requests per address, in memory
only: the counts are never written to disk. What Anthropic keeps is set by Anthropic's own
terms for the API.

What the model is told, and what the editor does with its answer, is public in
[scm-js/ai-engine](https://github.com/scm-js/ai-engine). Each AI feature is one file
there. The server's sign-in, accounts and limits are not public.

If a feature gives you a bad result, open an issue on
[ai-engine](https://github.com/scm-js/ai-engine/issues) with what you asked, what came
back, and the map if you can share it.

### The assistant

![The assistant placing a squad for Player 1 on Big Game Hunters](images/assistant.webp)

**Assistant** (Ctrl+Shift+A, or the *AI* cell in the status bar) opens a conversation
about the open map. Ask a question or say what to change, and the assistant reads the map
and edits it with the editor's own tools while you watch.

- **What it reads:** everything, including units and their properties, doodads, sprites,
  locations, strings, switches, sounds, triggers and the trigger script, unit, upgrade and
  technology settings, fog, terrain, Check Map results, your selection, and a screenshot
  of any area.
- **What it changes:** nearly everything the editor can, from terrain and units to
  triggers, players and forces, settings and the map's size. It draws terrain as shapes,
  such as a plateau with a ramp that fits, a lane that stays walkable or a river with a
  bridge, and can tell you whether units can walk from one place to another.

Each turn is folded into one block under your message. While it runs, the block shows the
latest steps (**▸** a read, **✎** a change), and the map outlines what is about to change
and follows the work, zooming out but never in. Scroll or zoom yourself and the view stays
where you put it for the rest of the turn. When the turn ends, the block shows the steps,
the time and the cost, with an **Undo** button that reverses the whole turn. Escape stops
a turn.

To start a message, use the suggestion chips above the input, or right-click the map and
choose *Ask AI about this spot / the selection / this area…*. Tick *Picture* to send a
screenshot of the visible area. Player Settings has a *Set up with AI…* button that sets
up players and forces from one sentence. After 24 rounds of tool calls the assistant stops
and offers to continue.

### Make Scenario

![Make Scenario: the design document for a four-player madness map](images/make-scenario.webp)

**Make Scenario…** builds a whole scenario from a sentence, such as "a madness map" or "a
two-lane tower defense". Set the size, tileset and number of players and press **Design**.

1. **The design.** The model writes a design document first: the premise, the players and
   forces, each trigger system and its settings, the layout and its locations, the
   objectives and the briefing. Edit it directly, or describe what should change and press
   **Design again**. A location name can include `{p}`, as in "Spawn {p}", to build that
   system once per player.
2. **The build.** **Build** works through the design one step at a time, each step a row
   that passes or fails on its own: the terrain and locations, players and forces, each
   system, the objectives and briefing, the name, and a Check Map at the end. Common
   layouts (corner camps, lanes, arenas, a bound's course, a town) are laid out by the
   editor itself; others are drawn from the model's shapes. Common systems (spawns,
   income, waves, lives, shops, leaderboards and the like) are built by the editor and
   shown in green; anything else is written in [TrigScript](#trigscript) and shown in
   gold.

When it finishes, press **Review it…** or **Open the assistant** to keep going.

### Generate Map and Redo Area

![Generate Map: the plan as a coloured grid, with the designer's notes](images/generate-map.webp)

**Generate Map…** lays out a melee map from a description: the number of players, the kind
of terrain, where the bases go and the symmetry. It shows a *plan* first: a rough grid of
terrain, the bases with their resources, ramps, a name and the designer's notes. **Apply**
paints it with the isometric brush onto a new map, or onto the open map if it is the same
size. **Refine** sends the plan back with your changes ("more room around the naturals")
and a picture of the result. Treat the result as a starting point, and check the ramps
against the cliffs before you play.

**Redo Area…** does the same for part of an existing map. Mark an area (or right-click it
and choose *Redo this area with AI…*) and describe what should be there; the new ground
joins the old at the edges.

### Triggers, names and strings

- **Write Triggers…** turns a description into [TrigScript](#trigscript) and applies it,
  keeping the script with the map. It can add to the map's triggers or replace them.
- **Explain Triggers…** describes what the triggers do in play: all of them, a range, the
  mission briefing, or an answer to a question. The Trigger Editor and Mission Briefing
  Editor have the same *Explain*, *Write…* and *Ask* buttons.
- **Name and Describe…** suggests three names with descriptions from what is on the map.
  Map Properties offers the same through its *Suggest a name* button.
- **Write Briefing…** writes objectives and narration and creates a mission briefing for
  each player.
- **Review Map…** critiques the map from a picture, its statistics and Check Map, with a
  **Go to** button on each finding that has a place.
- **Rewrite Strings…** translates, corrects or shortens the map's strings, showing a
  before-and-after table where you tick the changes to keep. It is also the String
  Editor's *Rewrite with AI…* button.

![Review Map on Big Game Hunters](images/review-map.webp)

### Options

**Tools ▸ AI ▸ Options…** opens the same Preferences page as the key:

- **Quality**: *Quick*, *Standard* (each feature at the level it was tuned for) or
  *Thorough*. Higher quality takes longer and costs more.
- **Spending**: a ceiling for one assistant message and for one Make Scenario run. At the
  ceiling the work stops with the map as edited so far. 0 means no ceiling.
- **Assistant**: rounds per message, the picture tick, following the work on the map,
  docking the panel on the right, and showing the model's reasoning summary.
- **Use the AI features**: unticking it removes the menu, the assistant, the status-bar
  cell and the AI buttons, but keeps your key.

## Keyboard and preferences

Press F1 for a list of every shortcut. These are the ones the editor starts with; any of
the commands can be given other keys on Preferences ▸ Hotkeys:

| Keys | |
| --- | --- |
| `T` `D` `U` `S` `L` `F` `C` | switch layer |
| `[` `]` | brush size |
| `M` | symmetry on / off |
| Alt+click | pick what is under the cursor |
| Ctrl+Z / Ctrl+Y | undo / redo |
| Del / Esc | delete selection / stop placing |
| Ctrl+O, Ctrl+S, Ctrl+N | open, save, new |
| Ctrl+Shift+S | save as |
| Ctrl+T | Trigger Editor |
| Ctrl+Shift+T | Text Trigger Editor (when TrigEdit is on) |
| Ctrl+Shift+A | AI assistant (with your Anthropic key) |
| Ctrl+F | find |
| Ctrl+A | select all on the layer |
| Ctrl+G | grid |
| Ctrl+0, Ctrl+Shift+0 | 100%, zoom to fit |
| Alt+Enter | map properties |
| Ctrl+F5 | test map |
| Ctrl+, | preferences |
| Ctrl+Tab, Ctrl+Shift+Tab | next / previous open map (desktop app) |
| Ctrl+W | close map (desktop app) |

![Preferences](images/preferences.webp)

Preferences (Ctrl+,) are kept in the browser. Nothing is written until OK or Apply.
**Reset this page** restores the defaults of the page you are on. **Reset everything…**
asks first, then resets every page, the language and hotkeys included. A plugin's page is
reset only if you opened it since the dialog opened. Neither reset turns Privacy back on.

The box above the page list finds a setting on any page. Each section whose heading,
labels or hints hold the words you type is shown under its page's name, and its controls
work as they do on the page; a plugin's own page is found by the plugin's name. On Hotkeys
the box narrows the list instead, to the commands whose name or keys match (`save`,
`Ctrl+S`). Esc empties the box, and Find's keys (Ctrl+F) bring you back to it. Reset this
page is unavailable while the box shows sections from several pages.

The pages down the left:

**General**

- **Language**: English or Korean. The default follows the browser's language, and a
  change applies at once. A map's own text is never translated.
- **Startup**: the splash screen; whether to reopen the last map (the desktop app does it
  straight away; a browser that has to ask before reading the file again offers it in a
  notice); how many recent files to keep. In the desktop app, whether to check for updates
  at startup, and whether to include nightly builds.
- **Maps**: whether each map opens in its own tab, and whether to ask before closing or
  replacing a map with unsaved changes.
- **Privacy** (the editor at scmjs.dev only): whether to count which parts of the editor
  are used. It is on unless you turn it off. When you use a feature, the editor sends its
  name and a few words about it, such as which dialog opened, which layer an edit was on
  and which tool made it, which overlay or layer was shown or hidden, the type of each
  unit placed, the tileset and size of a map opened, or the name of the mod in use when
  the game data comes from a mod. When something goes wrong, it sends the kind of error
  and where in the editor's code it happened (the file, line and function, and which part
  of the editor, such as which dialog) and whether the browser was translating the page,
  but never the error's message. It never sends the map itself, its name, a file name, its
  text or anything you typed, and nothing that identifies you. Turning it off also stops
  the visit count for this browser, and the site's [privacy
  page](https://scmjs.dev/privacy.html) has the same switch and the details. The desktop
  app and copies of the editor hosted elsewhere count nothing.

**Files**

- **New scenario**: the tileset, size and revision a new map starts with.
- **Saving**: what the Save dialog starts from (how the file was opened, *Everything* or
  *Smallest*), the compression for a map with no file yet, and whether a save keeps the
  file it replaces (a `.bak`, or a previous version in a browser).
- **Recovery**: whether to keep [recovery copies](#recovery-copies) of unsaved maps, and
  how often.

**Editing**: the grid's spacing, colour and style, and what snaps to it (View ▸ Grid
Settings… opens this page); what the palettes start on (the owner of placed units, the
brush size, the size of a new location); and how many undo levels each map keeps.

**View**

- **Interface**: the size of the editor's own interface, 100%, 115% or 130%. The menus,
  toolbar, palettes and panels, status bar, dialogs and notices grow, while the map keeps
  its own zoom and a press on it still lands on the tile under the pointer. In a browser,
  the browser's own zoom enlarges the map as well.
- **Notices**: whether they stay until you close them, rather than leaving after 6 seconds
  (12 for an error). Kept notices pile up instead of the fifth pushing the oldest out, a
  pile taller than the window scrolls, and *Close all* appears above two or more.
- **Mouse wheel**: whether it scrolls (Ctrl+wheel zooms) or zooms, and whether a wheel
  zoom keeps the tile under the pointer in place.
- **Animation** and **Graphics**: how fast water and units animate, and how Remastered's
  water and lava move.
- **Status bar** and **Text colours**: which cells the status bar shows, and whether
  string previews follow Remastered's colour rule or 1.16.1's.

Whether water and units animate at all, and whether the map is drawn with Remastered's
graphics, are ticks on the View menu.

**Testing**: where Test Map sends the map (at scmjs.dev, StarCraft or the browser), the
folder it writes into for StarCraft, in the desktop app whether the game starts after the
map is written, and how the browser plays the map.

**Plugins**: what to do when an installed plugin has a newer version (tell you, do
nothing, or install it; see [docs/plugins.md](plugins.md#keeping-a-plugin-up-to-date)),
and each plugin's own settings page.

**Storage**: where the game data comes from, and everything the editor keeps in the
browser, one row per setting or cache, with a plugin's own data under its name. Each row
can be cleared on its own, or **Clear all data** removes all of it, the pieces learned
from maps included. Maps are not part of that list and are not touched by it. The recovery
copies and the previous versions of saved files have their own lines. **Export** writes
the settings, the plugins' included, to one file, and **Import** reads such a file into
another browser or machine. Caches and the recent files are not exported.

**Hotkeys**: every command and its keys.

- **+** on a row waits for the next keys you press and adds them (Esc stops waiting); the
  × on a key removes it. A command can have several keys or none.
- Keys used by two commands, or by a command and a plugin, are marked. A plugin's keys are
  tried first; between two commands, the one higher in the list wins.
- Delete, Esc, the arrows, Tab, Enter, Space and F11 keep their own jobs and cannot be
  given to a command.
- A plain key such as `T` never fires while you type in a text box, and most Ctrl
  shortcuts leave a text box's own undo, clipboard and select-all alone.
- The browser keeps Ctrl+Tab and Ctrl+W for its own tabs, so Next Map and Close Map start
  with no keys there; give them others if you want them.

The placement options, the panels and the recent files are remembered too, and so are five
of the View menu's ticks: Grid, Location Names, Animate Water, Animate Units and
Remastered Graphics. The others, such as the overlays and whether units or doodads are
shown, start each session on their defaults. If your system is set to reduce motion,
Animate Water and Animate Units start off until you tick them. The reset buttons in
Preferences leave these ticks alone; clearing their row on the Storage page resets them.

### What's new

**Help ▸ What's New…** lists what changed in each release, newest first, with the release
you are running open and the older ones folded below it. The part written for plugin
authors is folded as well. The notes come with the editor, so the list works offline and
always matches the version you are running; a nightly build shows the notes of the last
release. The version line in **Help ▸ About scmJS…** opens the same list.

The first time you start a release with new notes, a notice says the editor has been
updated and offers the list. It appears once per release. The notes are written in
English.

In the desktop app, **Help ▸ Check for Updates…** looks for a newer version.

## When something goes wrong

If the editor does something strange, the debug console shows what happened, **Copy Bug
Report** puts it on the clipboard, and **Report an Issue** sends it to the project.

### Damaged and protected maps

The Repair plugin checks every map as it opens, the way the game reads it. Protected maps
in particular often have parts missing, damaged or repeated.

- **Safe repairs are made at once.** These only write down what the game does anyway, or
  restore what the editor needs: rebuilding the isometric record a map protector stripped,
  for example, or leaving out files a protector added to the archive that nothing in the
  map refers to. They do not mark the map as changed, and the next save writes them.
- **Judgement calls are left to you**, such as a player slot with a race the game does not
  have. A cell in the status bar (*Repaired 3 · 1 to review*) opens a list that says what
  the game does about each one and what the repair would change.

Undo in that list puts the file back as it opened. Tools ▸ Repair Map… runs the check
again, and Edit ▸ Preferences ▸ Plugins ▸ Repair can make it ask before repairing
anything, or not check at all. To look at the file section by section and byte by byte,
install Section Explorer from Plugins ▸ Browse Plugins…. [Protected and damaged
maps](file-formats.md#protected-and-damaged-maps) has the details.

### The debug console

**View ▸ Debug Console** opens a strip along the bottom of the window with the log in it:
maps opened and saved, plugins started and stopped, where the game data came from, and
every error the page threw.

![The debug console](images/debug-console.webp)

The log is kept whether the strip is open or not, so opening it *after* something odd
happened still shows what happened. The last couple of thousand lines are kept. **Clear**
empties the log, so you can start clean before reproducing a problem.

**Warnings** and **Errors** narrow the list to what went wrong; the box beside them
filters on any text. **Verbose** adds a line for every edit and every call a plugin makes
into the editor. It helps answer "which plugin did that?". It is noisy by design, and it
turns itself off the next time you load the editor.

### When part of the editor fails

If a panel, the palette, the map view or the menu bar hits an error that stops it drawing,
that part alone is replaced by a short notice with the error in it. Everything else keeps
working, your maps included. **Try again** draws the part afresh, and **Show the log**
opens the debug console at the line that says what failed.

A dialog that fails is closed, and a notice says so with the same **Show the log** button.
What you had changed in it and not yet applied is lost; what you had applied is in the
map.

The editor downloads each dialog the first time you open it. If that download fails, the
dialog does not open and a notice says *Part of the editor could not be downloaded*, with
a **Reload** button. That happens when the connection drops, or when the page was opened
several releases ago. scmjs.dev keeps the files of the three releases before the current
one (and the nightly keeps those of the three nightlies before it), so a page older than
that asks for files that are gone. Reload brings the page up to date. Recovery copies of
maps with unsaved changes are brought up to date first (unless you switched them off), so
the editor offers those maps back after the reload.

If the whole editor fails, a plain page takes its place with the error, the end of the
log, and **Copy the log** and **Save the log…** for a bug report. Your maps are still open
behind it: **Try again** brings the editor back with them. A recovery copy of each map
with unsaved changes is written as that page appears (unless you switched recovery copies
off in Preferences), so **Reload** offers them back too.

### Copying a bug report

**Help ▸ Copy Bug Report** puts the log on the clipboard with a short header above it (the
version, the browser or desktop app, where the game data came from, the map's size and
tileset, and the plugins with their versions), ready to paste into an issue, a forum post
or a message. A long session is trimmed to its most recent lines so the paste fits in an
issue; when it has been trimmed, the report says so.

The console's own **Copy** does the same without the trim, and **Save…** writes the whole
log to a file, for when it is too long to paste.

### Filing an issue

**Help ▸ Report an Issue…** opens a new issue on GitHub with the report already filled in,
under three questions: what you did, what you expected, and what happened. Answer those,
check the rest, and submit. You need a GitHub account.

The issue holds a shortened log. If the lines that matter were cut, use **Copy Bug
Report** and paste the full report over it.

Nothing is sent until you submit the issue yourself. The report names the map *file* you
have open, the plugins you have installed and the version you are running, and nothing
else about you.

## What it does not do

This section lists what the editor does not do, and the limits worth knowing before you
rely on a feature.

### Undo and history

- Undo takes back what a dialog's OK or Apply wrote, as one step. What you change inside
  an open dialog before that is not in the history; Cancel is the way back. The larger
  editors (triggers, the briefing, strings, sounds, switches, and the unit, upgrade and
  technology settings) ask before Escape, the close button or a click outside the dialog
  throws away changes you have not applied.
- A raw section edit (a plugin rewriting the file's sections, such as an edit in Section
  Explorer) clears the undo history. So do a resize and a tileset change on a shared map;
  on a map you edit alone each is one undo step.
- A step that rewrites thousands of triggers (a TrigScript build, say) is kept, but the
  oldest steps are then dropped sooner than the undo-levels setting says, so the history
  does not grow without limit.

### Browsers and the desktop app

- In Firefox and Safari, every save is a download, and a recent map reopens through File ▸
  Open instead of straight from disk. Chrome, Edge and the desktop app write in place.
- In a browser, Tools ▸ Test in StarCraft writes the map where the game lists it but
  cannot start the game; in Firefox and Safari it downloads the map. At scmjs.dev, Test
  Map plays it in a browser tab unless Preferences ▸ Testing says StarCraft.
- The Windows zip does not register `.scm`, `.scx` and `.chk`, since nothing is installed.
  A map dragged onto `scmJS.exe` still opens.
- On macOS the app sees a new version but cannot install it until the app is code-signed,
  so it offers the download page instead.

### Terrain and objects

- The isometric brush needs the map's isometric record. The Repair plugin, on by default,
  rebuilds one a protected map had stripped.
- The isometric brush lays terrain types only. On a mod's tileset that includes a terrain
  the mod drew again at another height and another tileset's terrain it copied in, but not
  the flat ground and the pictures the mod adds: those are laid with the Rect and Tile
  brushes ([Mod terrain](#mod-terrain)).
- A stretched ramp or bridge goes down as tiles, not as a doodad, so it cannot be selected
  or moved afterwards. Undo is the way back.
- Pins, and the records of copied terrain and of terrain painted from another tileset, are
  kept in files inside the map that only scmJS reads. The game ignores them, and another
  editor will not keep them when it saves the map.
- Symmetry does not mirror the Blend brush, a block on the Tile brush, or pasting. The
  Tile brush copies the same tile to each image, so an edge tile faces the same way on
  both sides; use the isometric brush for cliffs and shores.
- Changing the tileset refills the terrain and removes the doodads; the units, sprites,
  locations, fog and triggers stay.

### Triggers and text

- In the Trigger Editor, EUD values are raw numbers: the EPD box turns a memory address
  into the player value that reaches it, but nothing names what an address holds. For
  named reads and writes of the game, use a [TrigScript](trigscript.md#programs) program
  or the Magenta plugin. Both play on Remastered only.
- Transmission is the one briefing action no Blizzard map uses, so its layout could not be
  checked against one.
- TrigScript's programs play on Remastered only; `trigger()` works on every version. The
  full list is under [TrigScript's reference](trigscript.md#reference).
- A character the map's text encoding cannot hold is saved as `?`. Check Map and the Save
  dialog say so beforehand.
- The Korean translation was not written by a native speaker. A review is welcome (see
  [docs/development.md](development.md#translations)).

### The scmjs.dev features

- Keeping maps on an account and editing a map together run on scmjs.dev and need a
  connection. Keeping and sharing maps need an account; joining a shared map needs only
  the link.
- The AI features need your own Anthropic API key and a connection (see [The
  AI](#the-ai)).
