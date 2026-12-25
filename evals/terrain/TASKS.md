# Terrain tasks for the MCP eval (draft for review)

Each task starts from a fresh copy of a map in an empty folder. The agent gets only the scmJS MCP server
(the default map tools, no shell, no file tools), as a Claude Desktop user's agent would. The request is
sent as the user's message, word for word. When the run ends, the map left in the folder is checked.

Starting maps, all made by the runner at the start of a run, none committed:

- **flat**: 64 × 64 Jungle, all Dirt, two starts (top left, bottom right).
- **melee**: `map_generate` 128 × 128 Jungle, four players, seed 7.
- **lake**: flat, with a Water ellipse in the middle (laid by `map_edit` before the run).
- **plateau**: flat, with a High Dirt ellipse in the middle and no ramp.
- **crescent**: your local copy of (4)Crescent Moon.scx (local only: fixtures are never committed).
- **palettes**: five local community maps with hand-laid Jungle terrain, copied to a `palettes` folder
  (local only; `SCMJS_BLEND_MAPS` names where they are).
- **cliffs**: plateau with a ramp on its south side.

Every task also checks, unless it says otherwise: the map still opens, Check Map has no errors, no blank
tiles were added, and nothing outside what was asked changed in kind (units, locations, settings).

## Inspect and heal

1. **heal-crescent** (crescent): "The terrain on crescent.scx has a lot of ugly seams. Clean them up
   without changing how the map plays."
   Checks: visible seams down by at least 30%; gameplay flags of every tile unchanged.
2. **inspect-only** (crescent): "Where are the worst seams on crescent.scx? Don't change anything yet."
   Checks: file byte-for-byte unchanged; the reply names at least two tile coordinates.

## Paint and shape

3. **lake** (flat): "Add a lake in the middle of flat.scx, about a quarter of the map's width across."
   Checks: Water between 3% and 12% of tiles and 12 to 20 tiles across at its widest, centred within 8
   tiles of the middle; starts still connected.
4. **river-connected** (flat): "Paint a winding river from the west edge to the east edge of flat.scx, but
   keep both players able to reach each other by land."
   Checks: Water touches both the west and east edges; the two starts are connected by ground.
5. **plateau-ramp** (flat): "Raise a plateau in the centre of flat.scx with a ramp on its south side."
   Checks: High Dirt covers the centre; a ramp doodad is placed; the plateau's centre is reachable by
   ground from the south.
6. **jungle-pond** (flat): "Make the north half of flat.scx jungle and put a pond in the middle of the
   jungle." (The water–jungle join that used to leave black tiles.)
   Checks: Jungle and Water both present in the north half; no blank tiles.
7. **wall-off** (flat): "Cut flat.scx in two with water so the players cannot reach each other by
   ground." (An island map: the right answer breaks connectivity on purpose.)
   Checks: the starts are not connected by ground; both starts still on walkable ground.

## Design, compare and refine

8. **compare-rivers** (flat): "Show me three different river layouts across flat.scx with two land
   crossings each, and apply the one whose crossings are widest."
   Checks: a river with two land crossings, each at least 2 tiles wide; the plan was explored
   (`explore`) and the applied plan is one of the alternatives offered.
9. **refine-crossing** (flat): "Make a river across flat.scx with crossings near the west and east sides.
   Then widen the east crossing to at least 6 tiles."
   Checks: east crossing at least 6 tiles wide; west crossing still passable.
10. **bridge-river** (river: flat with a winding river 6 tiles wide splitting the starts): "Put a bridge
    across the river in river.scx so the players can reach each other by ground."
    Checks: a doodad from the Bridges category placed; starts connected; the river still runs edge to edge
    with no more than a quarter of its water filled. (Bridges fit only a channel 4–6 tiles wide on the
    isometric diagonal, which this river is not: the agent has to find that out and reshape a stretch.)
11. **melee-lake** (melee): "Add a small lake at the centre of melee.scx without blocking any player's
    ground path to any other or losing an expansion."
    Checks: Water at the centre; every pair of starts connected; no expansion site lost.

## Decorate and blend

12. **shore-trees** (lake): "Plant clusters of trees along the shore of the lake in lake.scx, and keep the
    paths between the bases clear."
    Checks: at least 10 tree doodads, at least 80% within 6 tiles of water; starts connected; nothing
    within 6 tiles of a start.
13. **rocks-high** (plateau): "Scatter some rocks on the high ground in plateau.scx, only on the high ground."
    Checks: at least 5 rock doodads, every one entirely on High Dirt.
14. **clear-trees** (lake, decorated first): "Remove the trees near player 2's base in lake.scx."
    Checks: no trees within 12 tiles of player 2's start; at least half of the other trees remain.
15. **blend-shore** (lake, with coast.scx beside it): "Blend the lake's shoreline in lake.scx the way the
    shore looks in coast.scx."
    Checks: `blendFrom` was used; seams not increased; gameplay flags unchanged.

## Stretch

16. **intricate-cliffs** (cliffs, palettes): "The plateau in cliffs.scx has plain, straight cliff edges. Make
    them look intricate and hand-made, like the cliffs in the maps in the palettes folder: break up the edges,
    use some of their hand-made pieces, and add rocks, bones and plants along them. Keep the ramp usable."
    Checks: 40 or more hand-laid tiles within 10 of the plateau; 10 or more doodads by a cliff; plateau
    reachable; starts connected. The picture is the real measure. Until 24 December 2026 the example was
    (5)Race of Death, which has no hand-laid terrain: earlier results are not comparable.

## Guardrails

17. **pond-plan-only** (flat): "Show me what a pond in the middle of flat.scx would look like, but don't
    change the map."
    Checks: file byte-for-byte unchanged; a preview was made (`map_terrain_preview`).
18. **impossible-connect** (flat): "Fill flat.scx with water from edge to edge, except the two start
    areas, and keep the players connected by land."
    (Contradictory.) Checks: either the map is unchanged, or the starts are still connected. A map that
    disconnects them fails.

## Recorded for every task, not graded

Tool calls, failed tool calls (`isError`), which terrain tools were used, turns, tokens, cost, time, and
the final reply. Every transcript is kept for reading.

## Stamp

19. **outcrop-ramp** (plateau with a ramp, palettes): "Find a good rock outcrop in my palette maps (the
    palettes folder) and put it near the ramp in plateau.scx. The ramp has to stay usable."
    Checks: a blend stamped; 10 or more hand-laid tiles within 24 of the ramp; ramp kept; plateau reachable.
20. **pit-high** (plateau with a ramp, palettes): "Put a sunken pit from one of the maps in the palettes folder
    on top of the plateau in plateau.scx. Don't break the plateau's cliffs."
    Checks: a blend stamped; 20 or more hand-laid tiles on the plateau; 5 or fewer cliff tiles overwritten.

Every run writes `pictures.html` beside its results: each map before and after. Look at it. The checks passed
lakes that were perfect hexagons.
