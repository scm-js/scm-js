# The TrigScript library

TrigScript comes with eleven modules written for programs: motion and maths, chance,
timers, events of your own, menus and dialogs in the text area, cutscenes, pictures drawn
in the fog of war, pixel screens on the minimap, music, workers that go to work on their
own, and Medics that restore on their own. A script imports what it needs:

```ts
import { chance, range } from "trigscript/random";
import { every } from "trigscript/timers";

program(async () => {
  every(seconds(10), (n) => createUnit(P8, units.ZergZergling, range(n, n + 3), locations.Spawn));
  while (true) {
    if (keyPressed(P1, "Space") && chance(25)) print("A lucky shot.");
    await nextFrame();
  }
});
```

Each module is TrigScript, written the way your own files are, and only the modules a
script imports go into the map. In the editor, hovering a name shows its documentation.
These pages show what each module is for, with an example to start from and a table of
what it has. The language the examples are written in is the subject of the [TrigScript
language](trigscript-language.md) guide.

| Module | What it is for |
| --- | --- |
| [`trigscript/math`](#math) | Easing, distances, angles, and `Vec`, a point of two fixed numbers |
| [`trigscript/random`](#random) | `chance`, `range`, `pick`, `weighted`, `shuffle`, and a seeded `Random` |
| [`trigscript/timers`](#timers) | `every`, `after`, `Cooldown`, `Countdown`, `Stopwatch`, and loops spread over frames |
| [`trigscript/signals`](#signals) | `Signal`, an event of your own that several parts of a map listen to |
| [`trigscript/ui`](#ui) | Meters, panels, menus and dialogs in a player's text area |
| [`trigscript/cutscene`](#cutscenes) | A camera that pans and follows, units that walk to a mark, lines spoken by a portrait |
| [`trigscript/fog`](#fog) | The fog of war as a picture: discs, rectangles, pictures, columns, videos |
| [`trigscript/screen`](#screen) | A grid of pixels shown on the map and the minimap as units |
| [`trigscript/music`](#music) | Instruments, patterns and songs, played note by note or mixed when the script is built |
| [`trigscript/workers`](#workers) | New workers rallied to minerals or gas start gathering, and idle workers get a light above them |
| [`trigscript/spells`](#spells) | Medics that cast Restoration on their own |

Other plugins can provide libraries of their own; see [Libraries from other
plugins](#libraries-from-other-plugins).

Some modules need something from the map, and they say so on their pages. `fog`, `screen`
and `markIdleWorkers()` from `workers` each take one of the map's first 63 locations that
the map does not use, and `cutscene` takes two. The reason each location was taken shows
with the map's requirements. `fog` uses eleven flying hero unit types as its brushes, and
`screen` needs players set up for its colours.

**With a mod.** While the editor draws from a mod's data set, the examples' unit names are
the mod's: `units.Terran_Mason` rather than `units.TerranSCV` (see [With a
mod](trigscript-language.md#with-a-mod)). The modules name the units they make by the
game's own ids: `fog`'s eleven heroes, and `screen`'s Overlords, Pylons and Map Revealers.
So they build the same with any data set, and in a mod each of those ids is whatever unit
the mod keeps there. `workers` and `spells` look for the game's own SCV, Probe, Drone and
Medic in the same way, so they ignore a worker or a healer that a mod adds under another
id. Like any program, they are written for the game's own data.

Every example on these pages compiles as it is written, against a map with the locations
`Beacon`, `Spawn` and `Base`. A line that ends with a comment such as `// 50` prints that
when the example runs.

## Math

`trigscript/math` is for things that move: a value that follows another, a glide from one
place to another that slows at the end, the distance and the angle between two points.

```ts
import { Vec, distance, approach, wrap, lerp, easeOutQuad } from "trigscript/math";

program(() => {
  print(`${distance(0, 0, 30, 40)}`);                          // 50
  print(`${approach(10, 50, 15)} ${approach(45, 50, 15)}`);    // 25 50
  print(`${wrap(-1, 10)} ${wrap(12, 10)}`);                    // 9 2
  print(`${lerp(fixed(0), fixed(100), easeOutQuad(fixed(0.5)))}`);   // 75
  const v = new Vec(fixed(3), fixed(4));
  print(`${v.length()} ${v.add(new Vec(fixed(1), fixed(1))).x}`);    // 5 4
});
```

A location that drifts towards a Marine, eight pixels a frame:

```ts
import { approach } from "trigscript/math";

program(async () => {
  let x = 0;
  let y = 0;
  while (true) {
    const m = first({ owner: P1, type: units.TerranMarine });
    if (m) {
      x = approach(x, m.x, 8);
      y = approach(y, m.y, 8);
      centerLocation(locations.Beacon, x, y);
    }
    await nextFrame();
  }
});
```

Fractions are the language's `fixed` numbers, about four decimal places from about −32 768
to 32 767 ([Numbers with a fraction](trigscript-language.md#numbers-with-a-fraction)).
Angles are radians, 0 to the right and π / 2 down, since y grows down the map. The
functions that can work in whole numbers (`approach`, `wrap`, `sign`, `distanceSq`,
`manhattan`) do so, and cost less.

| Name | What it gives |
| --- | --- |
| `PI`, `TAU` | π, and a whole turn (2π). |
| `lerp(a, b, t)` | From `a` to `b` by `t`: `a` at 0, `b` at 1. |
| `inverseLerp(a, b, v)` | Where `v` is between `a` and `b`, as `lerp`'s `t`. |
| `remap(v, a1, b1, a2, b2)` | `v` from the range `a1` … `b1` into `a2` … `b2`. |
| `clamp01(t)` | `t` kept inside 0 … 1. |
| `approach(current, target, step)` | From `current` towards `target` by at most `step`, never past it. |
| `wrap(n, size)` | `n` into 0 … `size` − 1, going round: `wrap(-1, 10)` is 9. |
| `sign(n)` | −1, 0 or 1. |
| `distance(x1, y1, x2, y2)` | The distance as the crow flies. |
| `distanceSq(x1, y1, x2, y2)` | The distance squared, whole and cheaper: compare it with a range squared. |
| `manhattan(x1, y1, x2, y2)` | The distance along the axes, which is what the game's own "nearest" goes by. |
| `angleTo(x1, y1, x2, y2)` | The angle from one point to the other, −π to π. |
| `radians(degrees)`, `degrees(radians)` | One unit of angle as the other. |
| `easeInQuad`, `easeOutQuad`, `easeInOutQuad`, `easeInCubic`, `easeOutCubic`, `easeOutBack`, `smoothstep` | Easing curves: `t` from 0 to 1 in, how far along the motion is out. `easeOutBack` goes a little past the end and comes back. |
| `new Vec(x, y)` | A point, or a direction with a length. `add`, `sub`, `scale`, `dot`, `length`, `normalized`, `angle`, `rotate`, `distanceTo` and `lerp` each give a new `Vec`; `Vec.fromAngle(angle, length)` makes one from an angle. |

## Random

`trigscript/random` is chance in the words a map maker uses: one time in four, a number
from 1 to 3, one of a list.

```ts
import { chance, range, pick, weighted } from "trigscript/random";

const BOSSES = [units.ZergUltralisk, units.ZergDefiler, units.ZergQueen];

program(async () => {
  let wave = 1;
  while (wave <= 10) {
    createUnit(P8, units.ZergZergling, range(4, 8), locations.Spawn);
    if (chance(25)) createUnit(P8, pick(BOSSES), 1, locations.Spawn);
    const tier = weighted([70, 25, 5]);              // 0 most of the time, 2 rarely
    setResources(P1, "add", 50 * (tier + 1), "ore");
    wave += 1;
    await sleep(seconds(30));
  }
});
```

The functions draw on the game's own random numbers, which every player's game draws
alike, so a game of several players never goes out of step. `Random` is a generator of
your own, seeded: the same seed gives the same numbers in every game. Use it for a level
made from a seed, or for a code a player types to get the same map again.

```ts
import { Random } from "trigscript/random";

program(() => {
  const rng = new Random(1234);
  const lanes = [0, 1, 2, 3];
  rng.shuffle(lanes);
  print(`Lanes in order: ${lanes.join(", ")}, first gap at ${rng.range(5, 20)}`);
});
```

| Name | What it gives |
| --- | --- |
| `chance(percent)` | True `percent` times in a hundred. |
| `range(min, max)` | A whole number from `min` to `max`, both included. |
| `dice(count, sides)` | The total of `count` dice of `sides` sides: `dice(3, 6)` is 3 to 18. |
| `pick(items)` | One item of a list, each equally likely. |
| `weighted(weights)` | The index of one of the weights, each as likely as its share: `[70, 25, 5]` gives 0 most of the time. |
| `shuffle(items)` | Puts an array of the program in a random order, in place. |
| `new Random(seed)` | A seeded generator with `next()`, `int(n)`, `range(min, max)`, `chance(percent)`, `pick(items)` and `shuffle(items)`. |

## Timers

`trigscript/timers` handles time without a loop of your own: something every ten seconds,
something once after three, a cooldown, a round's clock.

```ts
import { every, after, Cooldown, Countdown } from "trigscript/timers";

program(async () => {
  const round = new Countdown(seconds(90));
  const waves = every(seconds(10), (n) => createUnit(P8, units.ZergZergling, n, locations.Spawn));
  after(seconds(3), () => print("Go!", { to: AllPlayers, position: "center" }));
  const stim = new Cooldown(seconds(5));
  while (!round.done()) {
    if (keyPressed(P1, "T") && stim.use()) {
      for (const u of unitsOf(P1, { type: units.TerranMarine })) u.stim = 37;
    }
    await nextFrame();
  }
  waves.cancel();
  victory();
});
```

A time is `seconds(10)`, `minutes(1)`, or a number of frames, 24 a second at Fastest.
`left()` gives frames. `every` and `after` run their function in a
[task](trigscript-language.md#tasks) beside the program, so the program goes on at once;
the task they give back stops with `cancel()`. Their function may be `async` and wait; one
that is not runs to its end within the frame. An `every` or `after` that is reached again
and again, in a loop, can have sixteen tasks running at once. One more does not start, and
the game says so in red. `Cooldown`, `Countdown` and `Stopwatch` only read the game's
frame counter, so there is nothing to stop.

**Work spread over frames.** A loop runs all its rounds within one frame. `over` and
`spread` hand out a few rounds a frame instead, so that a thousand bullets or a whole
map's cells cost what fifty do:

```ts
import { over } from "trigscript/timers";

program(async () => {
  const bullets: { x: number; dx: number }[] = [];
  for (let i = 0; i < 200; i++) bullets.push({ x: 0, dx: (i % 5) + 1 });
  while (true) {
    for await (const b of over(bullets, { per: 50 })) b.x += b.dx;   // fifty a frame: four frames a pass
    await nextFrame();
  }
});
```

| Name | What it is |
| --- | --- |
| `SECOND` | 24: frames in a second at Fastest. |
| `now()` | Frames since the game began. |
| `every(period, fn, times?)` | Run `fn` every `period`, forever or `times` times; `fn` is handed how many times it has run. Gives a task. |
| `after(delay, fn)` | Run `fn` once, `delay` from now. Gives a task; `cancel()` before then and it never runs. |
| `over(list, { per })` | The elements of `list`, `per` of them a frame, for `for await`. |
| `spread(count, { per })` | 0 … `count` − 1, `per` of them a frame. |
| `new Cooldown(period)` | `use()` is true when it is ready and starts it again; `ready()`, `left()` and `reset()`. |
| `new Countdown(length)` | `left()`, `done()`, `restart(length)` and `add(time)`. |
| `new Stopwatch()` | `elapsed()` since it was made, and `reset()`. |

## Signals

A `Signal` is an event of your own. One part of a map says that something happened, such
as a wave cleared, without knowing who listens: the shop, the score and the music each add
a handler, and the wave code only emits.

```ts
import { Signal } from "trigscript/signals";

program(() => {
  const waveCleared = new Signal<number>();
  waveCleared.on((wave) => { setResources(P1, "add", 100 * wave, "ore"); });
  waveCleared.once(() => print("First wave down!"));            // First wave down!
  const id = waveCleared.on((wave) => print(`Wave ${wave} cleared`));   // Wave 1 cleared
  waveCleared.emit(1);
  waveCleared.off(id);
  waveCleared.emit(2);
});
```

A signal carries one value of the type it is made with: a number, a boolean, a text or a
unit (`new Signal<Unit>()`). Its handlers are [functions kept as
values](trigscript-language.md#functions-as-values), and they run one after another within
the frame, in the order they were added. A handler taken off, or a `once` that has run,
leaves its place to the next handler added. A handler that runs an action is written with
braces, `(wave) => { setResources(…); }`, since a kept function cannot give back an
action. Make the signal inside the program that uses it.

| Name | What it does |
| --- | --- |
| `new Signal<T>()` | A signal carrying a `T`. |
| `on(handler)` | Add a handler for every `emit`. Gives its number, for `off`. |
| `once(handler)` | Add a handler for the next `emit` only. |
| `off(id)` | Take a handler off. |
| `emit(value)` | Run every handler with `value`. |
| `count()`, `clear()` | How many handlers it has; take them all off. |

## UI

`trigscript/ui` builds a player's text area out of pieces: a panel with a title, a meter,
a menu chosen with the keyboard, a dialog typed out a character at a time. It is written
in [lines of JSX](trigscript-language.md#lines-of-jsx), so a script that uses it is a
`.tsx` file.

```tsx
import { Meter, Panel, MenuList, DialogBox, choose, say, clock } from "trigscript/ui";

const ITEMS = ["Marine (50)", "Medic (75)", "Leave"];

program(async () => {
  const shop = { selected: 0, open: false };
  const talk = { speaker: "", text: "", open: false };
  ui.lines(P1, () => (
    <>
      <Panel title={`Defence ${clock(memory.game.frame)}`}>
        <Meter label="Marines" value={countUnits(P1, units.TerranMarine)} max={20} />
      </Panel>
      {shop.open && <MenuList items={ITEMS} selected={shop.selected} />}
      <DialogBox box={talk} />
    </>
  ));
  await say(P1, talk, "Raynor", "Hold the bridge until dawn. Press B to buy.");
  while (true) {
    if (keyPressed(P1, "B")) {
      const pick = await choose(P1, ITEMS.length, shop);
      if (pick == 0 && minerals(P1) >= 50) {
        setResources(P1, "subtract", 50, "ore");
        createUnit(P1, units.TerranMarine, 1, locations.Base);
      }
      if (pick == 1 && minerals(P1) >= 75) {
        setResources(P1, "subtract", 75, "ore");
        createUnit(P1, units.TerranMedic, 1, locations.Base);
      }
    }
    await nextFrame();
  }
});
```

Give a player one `ui.lines` and put every piece in it, as the example does. The pieces
show records of yours (`shop`, `talk`), and `choose` and `say` change those records, so
the view follows. A view is drawn again only when something it reads changes, and
otherwise once a second, unchanged, so a menu, a dialog and a meter cost nothing while
nothing changes.

`choose` moves the selection with W and S (or Up and Down) and picks with Space. It does
not use Enter, which opens the chat in a game of several players. The text area has eleven
lines. A colour code takes no width, and after grey on a line every later colour code is
ignored, so put grey last.

| Name | What it is |
| --- | --- |
| `<Panel title color?>` | A title, `-- Wave 3 --`, over the lines inside it. |
| `<Meter label value max width?>` | A labelled bar, green above half, yellow above a quarter, red below. |
| `<MenuList items selected color?>` | A menu's lines, the selected one marked. |
| `choose(player, count, menu)` | Open the menu, let the player choose, and give the index chosen. |
| `<DialogBox box>` | A dialog's lines while it is open: the speaker, the words, and (Space). |
| `say(player, box, speaker, text)` | Open the dialog, type the words in, and close it when the player presses Space. |
| `typewriter(into, text, every?)` | Put `text` into `into.text` a character every `every` frames. |
| `log(lines, text, keep?)`, `<LogLines lines color?>` | A log that keeps its last `keep` lines, and its lines. |
| `clock(frames)` | `"1:05"`: frames as minutes and seconds. |
| `thousands(n)` | `"12,345"`. |

## Cutscenes

`trigscript/cutscene` acts out a scene: the camera looks, pans, follows a unit and shakes,
units walk to their marks, and a portrait speaks a line. A player can skip it.

```ts
import { Camera, walk, line, play, SECOND } from "trigscript/cutscene";

async function intro(raider: Unit) {
  const cam = new Camera(raider.x, raider.y);
  await line(units.JimRaynorMarine, "Something's moving out there.", 3 * SECOND);
  const there = start(walk(raider, 1200, 640));      // the walk goes on while the camera follows
  await cam.follow(raider, 2 * SECOND);
  await there;
  await cam.pan(1600, 400, 2 * SECOND);
  await cam.shake(12);
}

program(async () => {
  const raider = first(unitsAt(locations.Base, { owner: P1, type: units.TerranMarine }));
  if (!raider) return;
  const skipped = await play(P1, start(intro(raider)));   // Escape skips the rest of it
  if (skipped) print("Skipped.");
});
```

Everything here is something a trigger can do, done a frame at a time. The camera is
Center View on a location the module keeps for itself, moved to where the camera should
look. A walk is a Move order to another location. A line is the speaker's portrait talking
and the words in the middle of the screen. Places are pixels (32 a tile) from the map's
top left. Times are frames: `3 * SECOND` is three seconds, and `seconds(3)` is an error
here. The camera is that of the player the program runs as.

A skipped scene stops where it was. When `play` gives true, move things to where the scene
would have left them.

| Name | What it does |
| --- | --- |
| `new Camera(x, y)` | A camera, looking at (x, y) at once. |
| `cam.look(x, y)` | Look at a point now. |
| `cam.pan(x, y, time, ease?)` | Glide there over `time` frames; `ease` is `"linear"`, `"in"`, `"out"`, `"inOut"` (the default) or `"back"`. |
| `cam.follow(unit, time)` | Keep a unit in the middle of the screen for `time` frames, or until it is gone. |
| `cam.shake(time, size?)` | Shake for `time` frames, `size` pixels each way (8). |
| `walk(unit, x, y, near?, limit?)` | Send a unit to a point and wait until it is within `near` pixels (48), gone, or `limit` frames (30 seconds) have passed. Gives whether it got there. |
| `charge(unit, x, y, near?, limit?)` | The same with an Attack order: it fights what it meets. |
| `walkAll(group, x, y, near?, limit?)` | A group together, each within `near` pixels (64). Gives how many got there. |
| `line(speaker, text, time?)` | The speaker's portrait talks and the words show for `time` frames (3 seconds). |
| `play(player, scene, key?)` | Play a scene started as a task, until it ends or the player presses `key`: `"Escape"` (the default), `"Space"` or `"Enter"`. Gives whether it was skipped. |

## Fog

`trigscript/fog` draws pictures in the fog of war. The fog is a canvas that starts every
frame dark: what a program lights this frame is what shows this frame. Watch it on the
minimap, where a tile is a pixel. The [Bad Apple!!](trigscript.md#bad-apple) showcase is a
video played this way.

```ts
import { fog } from "trigscript/fog";

const heart = fog.picture([".##.##.", "#######", ".#####.", "..###.."]);

program(async () => {
  fog.reveal(P1);                    // the whole map lit once: from now on, dark is fog and not black
  while (true) {
    const m = first({ owner: P1, type: units.TerranMarine });
    if (m) fog.light(P1, m.x >> 5, m.y >> 5, 3 + ((memory.game.frame >> 3) % 6));   // a disc that pulses round the Marine
    fog.light(P1, 60, 40, heart);    // a picture, its top left on tile (60, 40)
    await nextFrame();
  }
});
```

**How it draws.** A brush is a flying unit made on a tile and taken away in the same
frame; the tiles its sight revealed stay lit through that frame. Its size is the unit's
sight range, so there are eleven brushes, sizes 1 (3 tiles across) to 11 (23 across), each
a flying hero that ordinary maps do not place: Kukulza's Mutalisk and Guardian,
Yggdrasill, the Magellan, Gantrithor, the Hyperion, the Norad II, Tom Kazansky, Danimoth,
Mojo and Artanis. If a map places one of these units itself, its sight will look wrong.
The game makes about 800 brushes a frame at most. Tiles count from the map's top left, (0,
0).

There is no dark brush, since the game's sight only ever reveals. To draw dark shapes,
light around them: a picture with `{ ink: "dark" }`. Dark ink is also the sharper one: a
lit part is at least a brush wide, while a dark line one tile wide stays one tile wide.

**What it looks like.** With Classic graphics (Options ▸ Graphics), a tile is one pixel of
the minimap, sharp; Remastered graphics blurs it a few tiles wide. The tiles under the
picture decide how far apart lit and fog look. On Remastered's minimap, plain snow of the
Ice tileset is the brightest board.

| Name | What it does |
| --- | --- |
| `fog.reveal(player)` | Light the whole map once, so dark shows as fog (grey) rather than as never seen (black). Takes a frame. |
| `fog.light(player, x, y, size)` | A disc of `size` 1 to 11, centred on tile (x, y), this frame. |
| `fog.light(player, x, y, picture)` | A picture, its top left on tile (x, y). |
| `fog.light(player, x, y, video, frame)` | Frame `frame` of a video the script imports. |
| `fog.picture(rows, { ink? })` | A picture from rows of text, `#` the ink, made when the script is built. Takes an image's `halftone()` too. |
| `fog.rect(player, x, y, width, height)` | A lit rectangle whose five arguments may all change every frame: a wall, a bar of a chart. |
| `fog.columns(player, x, y, layout, heights, faces?)` | Columns side by side, centred on the middle row, each as tall as the program says: the walls of a raycaster. `layout` is `{ count, height }`, and can also have `width` (3 tiles) and `ink` (`"light"`). `heights` has a height in tiles for each column. `faces` has the number of the wall each column shows, and each wall is then drawn as an outline. |
| `fog.play(player, video, x?, y?)` | Play a video, a frame of it every frame; resolves at its end. |
| `fog.show(n)` | Keep this frame's picture for `n` frames and wait them out: a picture drawn every other frame at half the cost. |
| `fog.SHAPES` | Each brush's shape, as rows of text. |

The module adds a program of its own, which clears the board every frame, and it takes one
of the map's free locations. Pictures and videos come from files the script imports
([Files the script imports](trigscript-language.md#files-the-script-imports)).

## Screen

`trigscript/screen` is a grid of pixels shown on the map as units, so the minimap shows
the picture: a game of Snake or Tetris played on the minimap, a score in big digits.

```ts
import { Screen, sprite } from "trigscript/screen";

const SHIP = sprite([".1.", "111", "1.1"]);

program(async () => {
  const screen = new Screen(4, 4, 24, 16);   // 24 × 16 pixels, its top left on tile (4, 4)
  screen.reveal(P1);
  let x = 10;
  let score = 0;
  while (true) {
    if (keyHeld(P1, "Left")) x = Math.max(x - 1, 0);
    if (keyHeld(P1, "Right")) x = Math.min(x + 1, 21);
    screen.clear();
    screen.rect(0, 15, 24, 1, 5);            // the ground, in colour 5
    screen.blit(SHIP, x, 12);
    screen.number(score, 1, 1, 2);           // digits 3 × 5 pixels, in colour 2
    screen.present();
    score += 1;
    await nextFrame();
  }
});
```

A pixel is 0 (empty) or a colour from 1 to 7. Drawing changes the grid, and `present()`
shows it: each pixel is a unit on the map, two tiles across, owned by the player whose
colour it is. Only the pixels that changed since the last `present()` are made or taken
away, so a still picture costs nothing to show. Draw only through the methods: a pixel
written into the grid directly is never shown.

**What the map needs.**

- The players who own the pixels are, for colours 1 to 7, Players 3, 4, 5, 1, 6, 7 and 8.
  Give each the colour the screen should show (cyan, yellow, purple, green, red, blue,
  orange), and make none of them a computer, since a computer moves its own units.
- StarCraft: Remastered will not start a game without a computer, so make Player 2 a
  computer. It owns no pixel.
- A pixel is an Overlord unless the screen is made with `"solid"`. An Overlord flies, so
  the screen can be over any ground, Space included. The minimap draws each Overlord as a
  dot with a gap round it.
- A `"solid"` pixel is a Pylon, which the minimap draws as its whole two-tile footprint,
  so pixels side by side join into one block. A Pylon needs buildable ground with none of
  the map's own units in the way.
- A player sees the pixels only where they have vision, so call `screen.reveal(player)`
  once, before the first `present()`.

| Name | What it does |
| --- | --- |
| `new Screen(x, y, width, height, look?)` | A screen of `width` × `height` pixels (2 048 at most), its top left on tile (x, y). `look` is `"dots"` (the default) or `"solid"`. |
| `clear(color?)`, `set(x, y, color)`, `get(x, y)` | Fill it, set one pixel, read one. |
| `rect(x, y, width, height, color)`, `line(x0, y0, x1, y1, color)` | A filled rectangle; a line, both ends drawn. |
| `sprite(rows)`, `blit(sprite, x, y)` | A picture from rows of text (`"1"` … `"7"`, anything else see-through), and drawing it. |
| `number(n, x, y, color)` | A whole number's digits, 3 × 5 pixels each. |
| `reveal(player)` | Let a player see the screen. |
| `present()` | Show what was drawn. |
| `<ScreenView screen width height />` | The same grid in a player's text area, one square per pixel, for a `ui.lines` view. |

## Music

`trigscript/music` plays music written as patterns: a note's name per step, held with `-`,
rests with `.`. Everything is made when the script is built. Each note an instrument plays
becomes a sound once, and a song becomes a table of which sound starts on which frame.

```ts
import { music } from "trigscript/music";

const lead = music.presets.chip();
const bass = music.presets.bass();
const drums = music.drums();

const song = music.song({ bpm: 120 },
  music.track(lead, "C5 - E5 - G5 - - . | A5 - G5 - E5 - - ."),
  music.track(bass, "C3 - - - - - - - | F3 - - - - - - -"),
  music.track(drums, "kh h sh h kh h sh h | kh h sh h kh kh sh h"),
);

program(async () => {
  start(music.loop(song));                // the song again and again, beside the program
  playWav(lead.note("C6", 0.1), 0);       // an instrument's note on its own, as a sound effect
});
```

**Patterns.** A step is a word, a quarter of a beat unless the song says otherwise. A
note's name starts a note (`C4`, `F#5`, `Bb2`); notes joined by `+` sound together
(`C4+E4+G4`); `-` holds what sounds a step longer; `.` is a rest; `|` is only for the eye.
`@` after a step's notes says how loud (`C4@0.5`). A drum kit's step is its sounds'
letters: `kh` is the kick and the hat together.

**Instruments.** `music.synth` makes notes from waves, `music.fmSynth` by FM, and
`music.strings` plucks them; `music.sampler` plays a recording of one note at every pitch,
from a sound file the script imports. `music.presets` has instruments to start from:
`supersaw`, `pad`, `bass`, `acid`, `lead`, `chip`, `keys`, `bell` and `pluck`.
`music.drums()` is a kit the script synthesises itself, a letter a drum: k kick, s snare,
c clap, h closed hat, o open hat, t tom, r rim and x crash. `music.kit` makes one from
clips of your own.

**Longer songs** are written in sections. Parts are named once, and each section says what
they play in it; a pattern shorter than its section plays again until the section is full.
Chords are written by name, with a template that says how their notes are played:

```ts
import { music } from "trigscript/music";

const parts = {
  keys: music.part(music.presets.keys()),
  bass: music.part(music.presets.bass()),
  drums: music.part(music.drums()),
};
const verse = music.section(4, {
  keys: music.chords("Am F C G", "1+2+3 - . 1+2+3 . . 1+2+3 -", { octave: 4 }),
  bass: music.chords("Am F C G", "1 - . 1 . 1 3 -", { octave: 2 }),
  drums: music.beat({ k: [0, 3, 4], s: [2, 6], h: [0, 1, 2, 3, 4, 5, 6, 7] }, 8),
}, { name: "verse" });
const song = music.arrange({ bpm: 120, steps: 2 }, parts, verse, verse.with({ keys: null }));

program(async () => {
  await music.play(song);
  print("The song is over.");
});
```

**Music that follows the game.** `music.stems` cuts a song of sections into a sound for
each bar of each layer, and `music.conduct` plays them as a `Band` says: which section and
which layers. It can also play a stinger, a short sound that starts on the next beat:
`stingers: { boom: music.impact() }` beside `layers` names one, and
`band.sting(cut.stinger("boom"))` plays it.

```ts
import { music, Band } from "trigscript/music";

const parts = { keys: music.part(music.presets.keys()), drums: music.part(music.drums()) };
const calm = music.section(2, { keys: music.chords("Am F", "1+2+3 - - -", { octave: 4 }) }, { name: "calm" });
const fight = music.section(2, {
  keys: music.chords("Am F", "1+2+3 . 1+2+3 .", { octave: 4 }),
  drums: music.beat({ k: [0, 4], s: [2, 6], h: [0, 1, 2, 3, 4, 5, 6, 7] }, 8),
}, { name: "fight" });
const cut = music.stems(music.arrange({ bpm: 120, steps: 2 }, parts, calm, fight), {
  layers: { drums: ["drums"], keys: ["keys"] },
});

program(async () => {
  const band = new Band();
  band.loop = true;                                 // a section plays again until told otherwise
  start(music.conduct(cut, band));
  await until(bring(P8, units.AnyUnit, locations.Base, ">=", 1));
  band.go(cut.section("fight"));                    // from the next bar
});
```

**What the game does with it.** A bar lasts a whole number of frames (42 ms each at
Fastest), so the tempo is the nearest that fits, and `song.bpm` says which. A sound starts
within 21 ms of its frame. The game plays 32 sounds at once, and a song that would need
more is refused. Notes that overlap add up with no limiter, so keep volumes down.
`music.render(song)` mixes a song into one sound when the script is built instead: every
note exactly in time and only one sound playing, but nothing can change while it plays. A
program plays to its own player; a per-player program plays to each.

**Played music.** `music.perform` plays music as a person plays it rather than on a grid:
each part written as a score has it, with its own note lengths, dynamics and the sustain
pedal, at a tempo that can move. A note is its name and octave, then its length after `/`
(`E5/16` a sixteenth, `A4/8.` a dotted eighth, `16t` a triplet's). A note with no length
takes the last one given. `pp` to `ff` set how hard the notes that follow are struck, and
`<` and `>` move evenly to the next marking. `r` is a rest. `ped` puts the pedal down and
`*` lifts it. `|` is a bar line, and a bar that is too long or too short is refused. A
list of texts is one bar per text. `tempo` is a list of `[bar, bpm]` points the tempo
moves between, and `humanize` adds a player's unevenness, the same on every build.

```ts
import { music } from "trigscript/music";

const take = music.perform({ meter: "3/8", bpm: 132, pickup: "1/8", tempo: [[1, 132], [2, 112]] }, {
  right: { instrument: music.presets.keys(), notes: ["pp E5/16 D#5", "E5 D#5 E5 B4 D5 C5", "A4/8 r/16 C4 E4 A4"] },
  left: { instrument: music.presets.keys(), notes: ["r/8", "r/4.", "A2/16 E3 A3 r/16 r/8"] },
});
const piece = music.render(take, { reverb: { decay: 0.85 }, loudness: -16 });

program(async () => {
  playWav(piece, 0);
});
```

What `perform` gives back also says when each note is struck, how hard, by which part and
on which frame (`take.notes`), and where each bar begins (`take.bars`): everything a
picture that follows the music needs. `music.excerpt(take, from, to)` is a span of bars as
a performance of its own, to render a long piece a section at a time.
`music.render(take, { parts: [...] })` mixes only some parts, so the melody can be mixed
on its own and the rest ducked under it with `Clip.duck`.

**Recordings as instruments.** `music.sampled` plays an instrument made of recordings.
Each note is played from the recording made nearest its key, and of those, from the one
made at the note's strength, so a soft note is a soft recording and not a loud one turned
down. A note that is let go dies away, and the instrument's release sound plays. In a
performance the sustain pedal holds notes and makes its own sound, and with `resonance`
the strings ring while the pedal is down. In a pattern, `@` picks the strength. The
recordings come from a `.samples` file the script imports
(`import piano from "./piano.samples"`), made from an SFZ instrument by
`scripts/make-samples.mts` in the [TrigScript
repository](https://github.com/scm-js/plugin-trigscript), or from clips the script already
has with `samples()`, one zone per clip, at the key it was recorded at:

```ts
import { music } from "trigscript/music";

// Three clips of a bell, recorded at C3, C4 and C5: each note is played by the nearest.
const bell = (key: string) => music.presets.bell().note(key, 2);
const bells = music.sampled(samples([
  { clip: bell("C3"), key: "C3" },
  { clip: bell("C4"), key: "C4" },
  { clip: bell("C5"), key: "C5" },
]));
const tune = music.song({ bpm: 100 }, music.track(bells, "C4 - E4 - G4 - C5@0.5 - - -"));

program(async () => {
  await music.play(tune);
});
```

A whole sampled piano is far too large for a map: the Salamander Grand Piano used by the
[Für Elise](trigscript.md#für-elise) showcase is 140 MB of recordings. Only the notes the
script plays reach the map, mixed into the sounds it makes.

| Name | What it is |
| --- | --- |
| `synth(options)`, `fmSynth(options)`, `strings(options)`, `sampler(clip, root?)` | Instruments. `root` is the note the recording is of, `"C4"` when left out. `instrument.note(name, seconds)` is one note as a sound. |
| `sampled(samples, options?)`, `samples(zones)` | An instrument of recordings, from a `.samples` file or from clips. Options: `volume`, `release`, `releases`, `resonance`, `ring`, `transpose`, `velocity`. |
| `hits(clips)` | An instrument of one-shots, a clip a key, for percussion and effects in a performance. |
| `presets.supersaw()` … `presets.pluck()` | Instruments to start from, each taking the options of what it is made with: also `trance`, `arp`, `stab`, `pulse`, `sub` and `braam`. |
| `drums(options?)`, `kit(hits)` | Drum kits: one synthesised by the script, or one from a clip per letter. |
| `track(instrument, pattern, options?)`, `song(options, ...tracks)` | A pattern for an instrument, and tracks played together. Options: `pan`, `volume`, `fx`, `reverb`; `bpm`, `steps`, `beats`, `swing`. |
| `part(instrument, options?)`, `section(bars, parts, options?)`, `arrange(options, parts, ...sections)` | A song in sections. `section.with({ … })` is a section with some parts changed, `null` resting one. |
| `chord(symbol, octave?)`, `chords(progression, template, options?)`, `over(notes, template)` | Chords by name, and a template that plays them. |
| `beat(hits, steps?)` | A drum bar from the steps each letter plays on. |
| `transpose(p, semitones)`, `stretch(p, by)`, `repeat(p, n)` | Patterns changed. |
| `midi(notes, parts, options?)` | A song from a MIDI file the script imports. `parts` gives an instrument for each track, by the track's name or its number from 0: `{ Piano: music.presets.keys() }`. A track not named is left out. |
| `perform(options, parts)`, `excerpt(performance, from, to?)` | Music played as written in a score, and a span of its bars. |
| `riser(seconds)`, `sweep(seconds, options?)`, `impact()`, `pump(beat)` | A rise into a drop, a filtered noise sweep up or down, a boom to land on, and a pumping effect for a part's `fx`. `beat` is the seconds a beat lasts. `bars(bpm, n?)` gives the seconds `n` bars last, so a beat at 120 is `music.bars(120) / 4`. |
| `render(song, options?)` | A song or a performance mixed into one sound when the script is built. Options: `reverb`, `master`, `limit`, `loudness`, `parts`. |
| `play(song)`, `loop(song)` | Play a song note by note, once or again and again. |
| `stems(song, options)`, `new Band()`, `conduct(stems, band)` | Music that follows the game: `band.go`, `queue`, `mute`, `unmute`, `sting`, `stop`. |

## Workers

`trigscript/workers` has two functions. `autoMining()` makes new workers start gathering
by themselves. `markIdleWorkers()` puts a light above every worker that has nothing to do.
You can use either one alone, or both:

```ts
import { autoMining, markIdleWorkers } from "trigscript/workers";

autoMining();
markIdleWorkers();
```

Put the calls at the top of a script, outside `program()`. Each stays on for the whole
game. Calling one inside `program()` or a listener is an error, and calling it a second
time does nothing.

Both work for human players only, and only with the SCV, Probe and Drone. Workers that a
mod adds are left alone.

| Name | What it does |
| --- | --- |
| `autoMining()` | New workers gather from the minerals or gas they are rallied to. |
| `markIdleWorkers()` | A light shows above every idle worker. |

### Auto-mining

A worker rallied to a mineral field normally walks to it and stands there. With
`autoMining()` it starts mining as soon as it comes out. What a new worker does depends on
where its building is rallied:

- To a mineral field: it mines that field.
- To the player's own Refinery, Extractor or Assimilator: it gathers gas.
- To one of these that is still being built: it walks there, waits, and starts gathering
  when the building is finished.
- Anywhere else, it walks to the rally point as usual. That includes a bare geyser,
  another player's gas building, and a field that has been mined out.

Players keep control of their workers. A worker that is given another order follows it.

**Waiting for a gas building.** Players can also right-click workers onto their own gas
building while it is being built, and those workers wait in the same way. This works for
the Probe that has just placed an Assimilator, too. A worker that is given another order,
or is stopped on the way, no longer waits. An Assimilator is finished once it has warped
in.

`autoMining()` does nothing with workers made by Create Unit. When a mineral field or gas
building is already busy, a worker does what it would do after a right-click.

Your own program can give the same order with `u.gather(target)` ([What a unit can be
told](trigscript-language.md#what-a-unit-can-be-told)). `gather` does not check whose gas
building it is or whether it is finished. `autoMining()` checks both.

### Idle workers

`markIdleWorkers()` puts a small orange light above every idle SCV, Probe and Drone. The
light goes out when the worker gets something to do, and comes back when it is idle again.

![An idle SCV has an orange light above it. When it is sent to a mineral field, the light goes out](images/trigscript-idle-workers.webp)

A worker is idle when it stands still with no order: it has just been made, has finished
what it was doing, or was told to stop. A worker on Hold Position is not idle, and neither
is one inside a transport.

- Everyone who can see the worker sees its light, including opponents.
- The light does not reveal any of the map.
- Do not use it in a map that draws with [`trigscript/fog`](#fog). The lights can leave
  bright spots in the picture.

## Spells

`trigscript/spells` lets a Medic cast Restoration on its own. A unit hit by Lockdown or
Plague near an idle Medic is restored without the player clicking anything. To cast a
spell from your own script, use [`u.cast()`](trigscript-language.md#casting-spells).

```ts
import { autoRestore } from "trigscript/spells";

autoRestore();   // at the top of the script: on for the whole game
```

A human player's Medic that stands idle, or is healing on its own after standing idle,
casts Restoration on a unit within the spell's range that has Lockdown, Irradiate, Plague,
Ensnare, Maelstrom, Acid Spores or Optical Flare. The unit must belong to the Medic's
owner, or to a player the owner has set as an ally. Buildings are not restored.

- **It is a real cast.** The owner must have researched Restoration, and the Medic must
  have the spell's energy, plus `keepEnergy` more when that is given. The cast looks like
  a player's and costs the same.
- **One Medic to a unit.** The nearest Medic goes to the nearest afflicted unit. A Medic
  never walks to reach one: if the unit moves out of range before the cast starts, the
  Medic stops.
- **The player's orders come first.** A Medic that is moving, attack-moving, holding,
  patrolling or casting because the player told it to is never used. Nor is one that could
  not cast for the player: a Medic in stasis, under Maelstrom, or loaded in a transport or
  a Bunker.
- **Left alone:** a unit with only Parasite, a unit in stasis or invincible, and a
  hallucination (Restoration would kill it). A Medic does not restore itself; another
  Medic does. Computer players' Medics are left to the computer, which casts Restoration
  itself.

**Tied to a switch, keeping some energy.** With `switch`, auto-restore runs only while
that switch of the map is set, so a campaign map can give it to the player partway
through. The name is one `switches.` lists: the map's own name for the switch, or
`"Switch 1"` for one it has not named. A name the map does not have is an error when the
script is built. With `keepEnergy`, a Medic casts only while it would have that much
energy left afterwards:

```ts
import { autoRestore } from "trigscript/spells";

autoRestore({ switch: "Switch 1", keepEnergy: 25 });
```

**Where the call goes.** `autoRestore()` makes a program, so the call goes at the top of a
script, outside `program()`. Called inside `program()` or a listener, it is an error. Once
is enough: a second call, in the same file or another, adds nothing, and its options are
not used.

| Name | What it does |
| --- | --- |
| `autoRestore(options?)` | Turn auto-restore on. Options: `switch` (a switch's name; it runs only while that switch is set) and `keepEnergy` (energy a Medic keeps after casting, 0 when left out). At the top of a script only. |

## Libraries from other plugins

A plugin can provide a library of its own: TrigScript modules a script imports by the
library's name, as it imports the standard library by `trigscript/…`.
`import { spawnWave } from "waves/spawn"` is the module `spawn` of the library `waves`,
and `import { spawnWave } from "waves"` is its `index`. While the plugin is on, the editor
completes the library's names, and hovering one shows the library's own source and
comments.

```ts
import { announce, spawnWave } from "waves";

program(() => {
  for (let wave = 1; wave <= 5; wave++) {
    announce(`Wave ${wave}`);
    spawnWave(P2, units.ZergZergling, wave, locations.Spawn);
    sleep(seconds(20));
  }
});
```

**The map keeps its own copy.** When the script is applied, which saving does, each
library the script imports is copied into the map beside the script's files, and from then
on the map builds with that copy. So a map opened where the plugin is not installed still
builds, and so does a map shared with someone who has another version of the plugin. A
library the script stops importing leaves the map at the next apply.

**The map's copy is updated only when you say so.** When the installed plugin has a
different version of a library from the map's copy, the editor says so and offers
*Update*, which replaces the copy. *Keep the map's copy* leaves it as it is.

A library is TrigScript, like the script's own files, and runs with the same rights: a
library in someone else's map is no different from that map's own script. A module joins
the build only when something imports it.

**Making a library** for your own maps means writing a plugin that provides the modules.
The [TrigScript plugin's
README](https://github.com/scm-js/plugin-trigscript#providing-a-library) explains how, and
[Plugins](plugins.md) covers writing a plugin.
