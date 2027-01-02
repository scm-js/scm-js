# The TrigScript language

This is the language of a TrigScript program: what the code inside `program(() => { … })`
can say, and what it does in the game. Start with the [TrigScript guide](trigscript.md) if
you have not written a script yet. It has the quick start, `trigger()`, the workspace and
testing. Come here when a program needs something the guide only mentions, or when you
know TypeScript and want to know where a program is different.

A script has two halves. Outside `program()`, the script *is* TypeScript: it runs when the
script is applied, with all of the language and its standard library, and what it records
is ordinary triggers. Inside `program()`, every line has to become something the game can
do while the map is played. Most of TypeScript comes through unchanged. These pages say
what each part does, and what to write instead of the few parts that are not there.

| Page | What is on it |
| --- | --- |
| [TrigScript beside TypeScript](#trigscript-beside-typescript) | The whole comparison in one table |
| [The script and the program](#the-script-and-the-program) | What is worked out when the script is applied, and what runs in the game |
| [Variables and numbers](#variables-and-numbers) | Numbers, booleans, records, `undefined`; `u8`, `u16`, `u32`; fractions and `Math` |
| [Arrays](#arrays) | Fixed and growing arrays; arrays of records, units, texts and arrays; the methods; patterns and spread |
| [Tables, maps and sets](#tables-maps-and-sets) | Lists of records the script made, tables keyed by an id of the game, `Map` and `Set` |
| [Control flow](#control-flow) | Loops within the frame, unrolled loops, labels, `switch` |
| [Functions](#functions) | Inlined and called functions, functions that call themselves, `game()`, functions as values and closures |
| [Classes](#classes) | Fields, methods, `extends`, and how an instance is kept |
| [Errors](#errors) | `try`, `catch`, `finally`, `throw` and classes of error |
| [Waiting and tasks](#waiting-and-tasks) | `sleep`, `async` and `await`, tasks, `Promise.all` and `race`, generators, `rose()` and `once()` |
| [Owners and per-player programs](#owners-and-per-player-programs) | One program for every player, `CurrentPlayer` in comparisons and lists, and variables that programs share |
| [Reading the game](#reading-the-game) | Every condition's quantity as a number; facts about the players |
| [Units](#units) | Loops over units, picks, the unit `createUnit` makes, a unit's fields and what it can be told |
| [Events](#events) | `on.created`, `on.died`, `on.killed`, `on.attacked`, `on.morphed`, `on.order` |
| [The game's tables and memory](#the-games-tables-and-memory) | `stats()` for costs, weapons, upgrades and colours; `memory`; any other value by its address; what changes with a mod |
| [Combat](#combat) | Hearing each hit with `on.attacked`; damage in a player's name; weapons of your own; the damage table |
| [Keys, the mouse and chat](#keys-the-mouse-and-chat) | Presses, clicks, the cursor, typed lines; `local` and `sync()` |
| [Text](#text) | Texts with values, `string` variables and their methods, lines of JSX |
| [Sounds and imported files](#sounds-and-imported-files) | Clips made when the script is built; videos, pictures, sounds and MIDI the script imports |
| [Libraries](#libraries) | The standard library's eleven modules, and libraries other plugins provide |
| [What a program does not have](#what-a-program-does-not-have) | What is refused, and what to write instead |

Every example on these pages compiles as it is written. A line that ends with a comment
such as `// 80` prints that when the example runs. Examples that name locations assume the
map has them: `Beacon`, `Spawn`, `Base`, `Pen`, `Gate`, `Exit` and `Cursor`.

## TrigScript beside TypeScript

The table is about the inside of a program. **Same** means it is written and behaves as in
TypeScript. Where it differs, the table says how. Anything that is missing is an error as
you type.

| TypeScript | In a program | What is different |
| --- | --- | --- |
| Types: annotations, `interface`, `type`, unions of literals, tuples, generics, `as`, `!`, `satisfies` | Same | Erased, as in TypeScript. Some also decide things: `u8`, `u16` and `u32` are widths, `fixed` is a number with a fraction, and `Map<UnitType, V>` is kept differently from `Map<number, V>`. |
| `let`, `const`, `var` | Same | A list, a `Map`, a record or an instance needs its first value where it is declared (`let xs: number[] = []`). A `const` whose value the script already knows is worked out when the script is applied and costs the map nothing. A `var` is seen only inside its block, as a `let` is. |
| `number` | Different | A whole number of 32 bits, signed, that wraps at its ends as `x \| 0` does. It holds a fraction once one is stored into it. No `NaN`, `Infinity` or `bigint`. `/` of whole numbers is whole division, and dividing by 0 gives 0. |
| `boolean` | Same | Assigned with `=` only: no `\|\|=` or `&&=`. |
| `string` | Mostly | `length`, `s[i]` and `slice` count characters, where JavaScript counts UTF-16 units; they differ only past U+FFFF. A made text holds 1 023 bytes. `replace` and `split` take a text, not a regular expression. |
| `null`, `undefined` | Mostly | A unit, an instance or a record may be none (`if (u)`, `u?.kill()`). A number, a boolean or a text may be `undefined`, as what `find` gives when nothing fits, and `??`, `=== undefined` and `!` read it. Where the script does not ask, a missing one counts as 0, `false` or an empty text. |
| Operators | Same | `==` and `===` are one thing, since nothing is converted. A shift by 32 or more gives 0 (−1 for `>>` of a number below zero), where JavaScript takes the shift modulo 32. `**` needs a power known when the script is built. Missing: `delete` and `in`. |
| `if`, `while`, `do`, `for`, `for…of`, `switch`, `break`, `continue`, labels | Same | A loop runs all its rounds within one frame, so one that never ends must `sleep()` on every path. A `for` over bounds the script knows is written out round by round. No `for…in`. |
| Functions: parameters, defaults, optional and rest parameters, recursion, generics | Same | The compiler writes a function out where it is used or calls it; the meaning is the same. One that calls itself cannot wait, and has a depth limit. |
| Arrow functions, closures, functions as values | Mostly | A function can be kept in a variable, an array, a field or a `Map`, and returned. An `async` function or a generator is not kept as a value. |
| Object literals | Records | A variable per field: nested, passed by reference, spread, taken apart by patterns. No methods or getters on a literal; a class has them. |
| Destructuring and spread | Same | `f(...xs)` needs a length the script knows, as TypeScript itself does. |
| Arrays | Mostly | Fixed or growing, of numbers, booleans, texts, units, records, instances, functions and arrays, with nearly all their methods. Missing: `flat`, `flatMap` and `reduceRight`. Arrays of texts have fewer. An index past the end reads 0 where the script does not ask whether there is one. An array that changes has one name: `const b = a` is an error, and `a.slice()` is a copy. |
| Classes: fields, constructors, methods, `get` / `set`, `static`, `private` / `#x`, `readonly`, `extends`, `super`, `abstract`, `implements`, `instanceof`, type parameters | Same | Declared in the program or at the top of any file. No static blocks. |
| `Map`, `Set` | Mostly | Keys are numbers, units, ids of the game, or a few texts the script knows. Values are numbers, booleans, functions or instances. |
| `enum`, `const enum`, `namespace` | Same | Their members are constants known when the script is built. |
| `try` / `catch` / `finally` / `throw` | Mostly | `throw` takes an `Error` or a class that extends one. An error nothing catches is shown in the game in red, and the program stops. |
| `async` / `await`, promises, generators | Mostly | `await` of `sleep()`, `until()`, an async call, a task, `Promise.all`, `race` and `any`; `function*` and `for await`. A race's losers stop where they are. No `setTimeout`: the timers library has `after` and `every`. |
| Modules | Same | `import` between the script's files, from `"trigscript"`, from the standard library and from other plugins' libraries, and of videos, pictures, sounds and MIDI the script imported. Nothing from npm. |
| The standard library | Some | Most of `Math`, `String(n)`, `parseInt`, `Array.from`. `print()` for `console.log`, `random(n)` for `Math.random()`. No `JSON`, `Date` or `RegExp`. |
| — | Added | What TypeScript has no word for: `sleep`, `rose` and `once`; reads of the game; units and loops over them; events; `stats()` and `memory`; keys, the mouse and chat; per-player programs. |

## The script and the program

A program sits inside a script, and the two run at different times. The script runs once,
in the editor, when it is applied. The program runs in the game. **Any part of a program
that uses none of the program's variables is worked out when the script is applied**: a
constant, a helper called with known values, a condition, an action. The editor underlines
those parts with dots, so you can see the line between the two halves as you type, and
hovering a variable says which half it belongs to.

```ts
const spawnAt = locations.Spawn;
function burst(n: number) {
  return [createUnit(P2, units.ZergZergling, n, spawnAt), displayText(`Wave of ${n}`)];
}

program(() => {
  let wave = 0;
  while (wave < 10) {
    burst(4);
    wave += 1;
    sleep(seconds(20));
  }
});
```

`burst` is ordinary TypeScript. It runs when the script is applied and returns two
actions, and the program runs those actions in the game. A helper that throws while the
script is applied is reported at the line that called it.

**A `const` is worked out as early as it can be.** `const limit = waves.length` is worked
out when the script is applied. `const next = wave + 1` needs a variable of the program,
so it becomes a program variable too, one that TypeScript will not let you assign again. A
constant inside a branch that is never built, such as `if (false) …`, is never worked out
at all.

**A list, a `Map` or an object made outside a program is made when the script is built.**
A program can read it but not change it: with `const seen: number[] = []` at the top of
the file, `seen.push(4)` in a program is an error. Make the list inside the program, or
share it with [`shared()`](#variables-that-programs-share).

**A helper that reads the game** can be written outside too. It is asked each time the
program calls it. A helper can also give a condition of the game, which is then tested
where the call stands:

```ts
const alive = () => countUnits(P1, units.Men) > 0;
const held = () => bring(P1, units.AnyUnit, locations.Beacon, ">=", 1);

program(async () => {
  await until(() => held());
  print("The beacon is held");
  while (alive()) await nextFrame();
  defeat();
});
```

### Variables in actions

These parts of an action can come from a variable of the program:

- the player and the location, in every action that has one;
- the unit type;
- the count of `createUnit`, `killUnitAt`, `removeUnitAt` and `giveUnits`;
- the amount of `setResources`, `setDeaths`, `setScore` and `setCountdownTimer`;
- the text of `displayText` and `print`, the objectives, a leaderboard's label, a
  transmission and a unit type's name.

Here each wave comes out of one of three places at random, and the player who kills a
Zergling gets five ore for it:

```ts
const doors = [locations.Spawn, locations.Gate, locations.Pen];

program(async () => {
  on.killed({ owner: P8 }, (u, killer) => { setResources(killer, "add", 5, "ore"); });
  while (true) {
    const door = doors[random(doors.length)];
    createUnit(P8, units.ZergZergling, 4, door);
    await sleep(seconds(20));
  }
});
```

The rest of an action, such as its switch or its sound, is fixed when the script is
applied. So is the amount in a condition. To compare with a variable, read the quantity
and compare it yourself: `minerals(P1) >= price` ([Reading the game](#reading-the-game)).

If a variable holds a number that is no player or no location, the game skips the action.
Simulate reports the line.

**These still need a player or a location that is fixed when the script is applied:**

- conditions and reads: `bring(p, …)`, `minerals(p)`, `isHuman(p)`, `keyPressed(p, "A")`;
- `name(p)`, and the `to` of `print`;
- `centerLocation`, and a unit's `order`, `give` and `locate`.

To use one of them with a player who is in a variable, go through the players with a
`for…of`. Inside the loop, `p` is a fixed player:

```ts
program(() => {
  let leader = P1;
  if (kills(P2, units.AnyUnit) > kills(P1, units.AnyUnit)) leader = P2;
  for (const p of [P1, P2]) {
    if (p == leader && minerals(p) >= 500) print("The leader has 500 ore");
  }
});
```

The player an [event](#events) hands over, such as the killer in `on.killed`, counts as a
fixed player: `minerals(killer)` works there.

## Variables and numbers

### Variables and records

Variables hold numbers, booleans, texts, units and players.
`let p = { lives: 3, gold: 0, alive: true }` is a **record**: a variable per field
(`p.lives -= 1`, `if (p.alive)`), nested records included. A declared type
(`let p: { n: u8 } = { n: 0 }`, an `interface`, a `type`) is honoured. A record handed to
a function reaches it by reference, and `p = { lives: 3, gold: 0, alive: true }` sets
every field at once. Giving one record to another, `t.cur = a`, copies its fields, so it
is an error to change one of the two and then read the other. Write `t.cur = { ...a }` for
a copy, or go on with one name. To keep what was in `t.cur` before it gets another record,
copy it first: `const old = { ...t.cur }`. Variables live in the game's memory while the
map is played. They use no death counters or switches, and add no triggers to the list.

A number, a text, a boolean, a unit or a player may be declared without a value and given
one later: `let n: number;`. A list, a `Map`, a record or an instance needs its first
value where it is declared, `let xs: number[] = []`. A record may start as none:
`let quest: Quest | null = null`.

A player in a variable can be changed, compared and used in an action ([Variables in
actions](#variables-in-actions)).

```ts
program(() => {
  const hp = [30, 80, 55];
  const strong = hp.find((h) => h > 50);        // a number, or undefined
  if (strong !== undefined) print(`${strong}`); // 80
  let leader = P1;
  if (hp[0] < 50) leader = P2;
  if (leader == P2) print("Player 2 leads");    // Player 2 leads
});
```

### Values that may be missing

A value is `undefined` where TypeScript says so: what `find` gives when nothing fits, a
key a table does not have, an optional field or parameter left out. `??`, `=== undefined`,
`?.` and `!` read it, also after it was kept in a variable, handed to a function or kept
across a wait:

```ts
interface Item { name: string; price: number; note?: string }

const ITEMS: Item[] = [
  { name: "Medkit", price: 50, note: "heals 20" },
  { name: "Mine", price: 75 },
];
const BONUS = [5, 10];

program(() => {
  let i = 1;
  const item = ITEMS[i];
  print(`${item.name}: ${item.note ?? "no note"}`);   // Mine: no note
  i = 4;
  const bonus = BONUS[i];                       // there is no fifth bonus
  if (bonus === undefined) print("No bonus");   // No bonus
  print(`${bonus ?? 1}`);                       // 1
});
```

**A missing value the script never asks about counts as 0, `false` or an empty text.**
`BONUS[i] < 1` is true for the bonus that is not there, where JavaScript says false. Ask
with `??` or `=== undefined` wherever a place or a key may be missing.

### Whole numbers

A `number` is whole unless a fraction is stored into it. A whole `number` is TypeScript's
as far as 32 bits go: signed, from −2 147 483 648 to 2 147 483 647. `a - b` is below zero
when `b` is larger, `Math.abs`, `Math.min`, `Math.max` and `clamp(x, lo, hi)` mean what
they say, and a number below zero is printed with its minus sign. The one difference is at
the ends: a `number` wraps there, as `x | 0` does, where TypeScript's would go on.

Three more types hold a number that is never below zero:

| Type | Holds | At its ends |
| --- | --- | --- |
| `number` | −2 147 483 648 … 2 147 483 647 | wraps, as `x \| 0` |
| `u32` | 0 … 4 294 967 295 | wraps, as `x >>> 0` |
| `u16` | 0 … 65 535 | stops: below zero is 0, above is 65 535 |
| `u8` | 0 … 255 | stops: below zero is 0, above is 255 |

A `u8` such as `let lives: u8 = 3` stops at its ends once, after the whole sum is worked
out, never partway through it. That is what lives and cooldowns need. A `u32` is for bit
masks, hashes and counts past two thousand million. Everything read from the game
(`minerals()`, `deaths()`, `u.hp`) is a `number`. A constant that does not fit its
variable's type is an error: `let mask = 0xffffffff` needs `let mask: u32`.

**A `number` and a `u32` do not mix in arithmetic** without saying which is meant. `h + n`
is an error that names the two ways out, `u32(n)` and `i32(h)`, which read the same 32
bits the other way and cost nothing. A constant that fits both counts as either, so
`h * 31 + 7` needs nothing. A comparison between the two is exact.

**Where the game takes nothing below zero** (a `u8` or `u16`, a unit's hit points, an
action's amount or count, `random(n)`'s bound, a place on the map), a number below zero
goes in as 0. `u.hp -= 1000` kills, and `createUnit(p, unit, n, at)` with `n` at −3 makes
none.

**Arithmetic.** `+ − * / %` between variables and constants, the compound assignments,
`++` and `--`, and the bitwise `& | ^ ~ << >> >>>` over the 32 bits. `>>` keeps the sign
of a `number` and `>>>` never does, as in JavaScript. `/` of two whole numbers rounds
towards zero (`-7 / 2` is −3), and `%` takes the sign of what is divided (`-7 % 2` is −1).
Dividing by a variable that is 0 in the game gives 0; dividing by a constant 0 is an
error. `a ** 2` and `Math.pow(a, 3)` take a power known when the script is built, and
`Math.sign(n)` and `Math.log2(n)` (rounded down) work on whole numbers.

**Rounding a division.** `Math.ceil(a / b)` and `Math.round(a / b)` give the exact answer:
`Math.ceil(7 / 3)` is 3. `Math.floor` and `Math.trunc` change nothing, since the division
is whole already, so `Math.floor(-7 / 2)` is −3 where JavaScript gives −4.

**Multiply before you divide.** A division has lost its fraction before anything else is
done with it, so `hp / max * 100` is 0 for 30 of 80. The editor marks such a line *whole
division*. Write `hp * 100 / max`, or `fixed(hp) / max * 100` to keep the fraction.

```ts
program(() => {
  let hp = 30;
  const max = 80;
  print(`${hp * 100 / max}%`);                  // 37%
  print(`${fixed(hp) / max * 100}%`);           // 37.5%
  print(`${Math.ceil(hp / 7)} full rows`);      // 5 full rows
});
```

### Numbers with a fraction

**A number holds a fraction once one is stored into it**: `let speed = 1.5`, `x += 0.25`,
`const d = Math.cos(a)`. It is then a `fixed` number, with about four decimal places, from
about −32 768 to 32 767. `fixed(n)` makes a whole number one, and a parameter or variable
typed `fixed` is one from the start. `u8`, `u16` and `u32` stay whole, and a fraction
stored into one is an error.

- Whole numbers still divide as whole numbers: `7 / 2` is 3, and `7 / fixed(2)` is 3.5.
- Where only a whole number goes (an index, a count, a place, a unit's field), a fixed
  number is an error that names `Math.floor`, `Math.round` and `Math.trunc`. `x | 0` is
  `Math.trunc(x)`.
- `Math.sqrt`, `Math.hypot`, `Math.sin`, `Math.cos`, `Math.tan`, `Math.atan` and
  `Math.atan2` give fixed numbers. Angles are radians, as in JavaScript. The build adds
  the tables `sin`, `cos` and `atan2` read to the map.
- A fixed number in a text is printed as a decimal of up to four places.
- `Math.floor`, `Math.ceil`, `Math.round` and `Math.trunc` of a whole number times or
  divided by a constant are exact and have no limit of 32 767:
  `gold = Math.floor(gold * 1.1)` makes 55 000 of 50 000. The constant can have up to four
  decimals and is taken as written, so `Math.ceil(100 * 0.07)` is 7, where JavaScript
  gives 8. Without the rounding, `gold * 1.1` is a fixed number, and past 32 767 it is
  wrong. Nothing warns about that.
- A rate such as 0.7 is not exact in a variable. With `let rate = 0.7`,
  `Math.floor(10 * rate)` is 6, and the editor marks the line "can be one off". Keep such
  a rate in percent: with `let percent = 70`, `Math.floor(10 * percent / 100)` is 7.

```ts
program(() => {
  let speed = 1.5;                              // a fraction stored into it: a fixed number
  speed += 0.25;
  const across = Math.hypot(30, 40);
  const half = 7 / fixed(2);                    // 7 / 2 alone is 3, as whole numbers divide
  print(`${speed} ${across} ${half} ${Math.floor(speed * 10)}`);   // 1.75 50 3.5 17
});
```

`trigscript/math` adds `lerp`, easing curves, `distance`, `angleTo` and `Vec`, a point of
two fixed numbers ([Math](trigscript-library.md#math)).

## Arrays

Arrays hold numbers, booleans, texts, units, records, instances of a class, functions or
other arrays. `let hp = [10, 20, 30]`, `let xs = [a, a * 2, 0]`,
`let lives: u8[] = new Array(12).fill(3)`. An index is a constant or a variable
(`hp[i] += 7`). `.length`, `for (const x of xs)` with `break` and `continue`, `fill`,
`includes`, `indexOf` and `lastIndexOf` (−1 when there is none), `at(i)` (from the end
when `i` is below zero) and `join(", ")` all run within the frame. `includes`, `indexOf`
and `lastIndexOf` take one value, and work on a list the script made as well:
`const TEAM = [P1, P2];` and then `TEAM.includes(u.owner)`. Cells keep their type: a
`u8[]` stops at both ends. An array handed to a function is the same array.

Two things are not JavaScript's:

- **An index past the end reads 0 and stores nothing.** A constant index past the end is
  an error. A variable index past the end goes unnoticed in the game, but Simulate reports
  where it happened. Where a place may be missing, ask: `xs[i] ?? 0`, or
  `xs[i] === undefined`.
- **An array that changes has one name.** `const b = a` is an error if the program changes
  `a` or `b`, or if the values in `a` come from the running game. Write
  `const b = a.slice()` for a copy.

In a per-player program, each player has their own copy of an array; `shared([0, 0, 0])`
is one for everybody.

### Arrays that grow

**An array that something pushes to grows**, with no size to declare.
`const queue: number[] = []`, `queue.push(x)`, `queue.pop()`, `queue.length = 0`,
`shift()`, `unshift(v)` and `splice(i, n, …)` all work. `pop()` and `shift()` of an empty
array give `undefined`, so `queue.pop() ?? 0` and
`const next = queue.shift(); if (next !== undefined) …` work as in TypeScript. An empty
array needs its type written out: `let xs: number[] = []`.

```ts
program(() => {
  const hp = [10, 20, 30];                  // three cells, for good
  const queue: number[] = [];               // starts empty and grows as it is pushed to
  let total = 0;
  for (const h of hp) total += h;
  for (let i = 0; i < hp.length; i++) if (hp[i] > 15) queue.push(i);
  while (queue.length) {                    // until it is empty
    const i = queue.pop()!;
    hp[i] -= 5;
    print(`cell ${i} is now ${hp[i]} of ${total}`);
  }
});
```

```ts
program(() => {
  const queue = [5, 6, 7];
  queue.unshift(4);
  const head = queue.shift() ?? 0;
  queue.splice(1, 1, 60, 61);
  print(`${head} ${queue.join(",")} ${queue.at(-1) ?? 0} ${queue.lastIndexOf(61)}`);   // 4 5,60,61,7 7 2
});
```

**An array in a `let` can be given whole**: `deck = []`, `deck = [4, 5]`,
`foes = foes.filter((f) => f.hp > 0)`, `foes = [...foes, { hp: 3 }]`. It is an error while
a loop around the line goes through the array. An array of texts is changed in place
instead: `names.length = 0` empties it.

The cells of every growing array come from one pool that the map's programs share: 16 384
cells, unless the workspace's **Settings** view (Ctrl+,) says otherwise. An array that
fills its block is moved to one twice the size, and a block given back serves the next
array that wants that size. An array declared again, in a loop or in a function called
again, first gives back the block it held, so a scratch array made every round holds one
block at a time. A single array can reach between a quarter and a half of the pool. When
the pool has no block left, nothing more is pushed and the game says so once, in red.
Simulate counts blocks as the game does, so it runs out at the same push.

### Arrays of records, units and texts

**An array of records** is an array per field, all growing together:
`let waves = [{ count: 4, delay: 2 }]`, `waves[i].count += 1`,
`waves.push({ count: 6, delay: 1 })`. A record with a name (`const w = waves[i]`, the
variable of a `for…of`, a record handed to a function) is the array's own, as an object in
a TypeScript array is a reference: `w.delay = 9` writes the array. A field is a number, a
boolean, a unit, a text, an array of numbers, booleans or units, or a record of the same:
`squads[i].seen.push(4)`, `squads[i].name += "!"`. A field may be left out of some
records, `note?: string`, and is `undefined` there. The hint at the end of the line says
how many cells a row comes to.

`find`, `at`, `pop` and `shift` give the record, or `undefined` when there is none. The
name goes on being the same record when the array changes around it, and after it was
taken out:

```ts
program(() => {
  let foes = [{ id: 1, hp: 5 }, { id: 2, hp: 9 }, { id: 3, hp: 2 }];
  const boss = foes[1];
  foes.shift();                                 // the boss is the first of the list now
  boss.hp -= 4;
  print(`foe ${foes[0].id} has ${foes[0].hp}`); // foe 2 has 5
  for (const f of foes.filter((x) => x.hp < 5)) f.hp += 10;    // the foes themselves
  foes = foes.filter((f) => f.hp > 10);
  const last = foes.pop();
  if (last) print(`foe ${last.id} has ${last.hp}`);            // foe 3 has 12
});
```

- Use one name for a record that `shift` or `pop` takes out. After `const f = foes[0];`
  and `const gone = foes.shift();`, both names may be the same record, and it is an error
  to change a field through one and then use the other. `foes.shift();` on its own line
  gives no second name, and `f` goes on being the record.
- `foes.push(f)` takes in a record that was made or taken out under that name, if the name
  is not used again. Otherwise, and for a record that is still in another list, put a copy
  in: `foes.push({ ...f })`.
- A `let` can name one record and then another: `let best = foes[0];` and later
  `best = f;`.
- `filter`, `slice`, `toSorted` and `[...foes]` give a new array of the same records, as
  in JavaScript: a change to one of them reaches `foes`. For copies, use
  `foes.map((f) => ({ ...f }))`. To add one list of records to another, go through it with
  a `for…of` and `push({ ...f })`; `concat` does not do it for lists that grow.
- A record with an array in it takes that array along when it leaves its list, so
  `const s = squads.shift()` is an error for one. Read what you need of `squads[0]` first,
  and then write `squads.shift();` on its own line.
- Give a record a name before you hand it to a [task](#tasks):
  `const boss = foes[1]; start(burn(boss));`. The task then keeps that record, even if the
  list changes while the task waits. Without the name, `start(burn(foes[1]))` is an error
  if the list may change.
- A name is not enough in a loop, nor in a function or an event's handler if the list may
  change. There, make the records instances of a [class](#classes), or keep the record's
  `id` and look it up again after each wait: `foes.find((f) => f.id === id)`.

**An array of units** keeps the units themselves: `const squad: Unit[] = []`,
`squad.push(u)`, `squad[i].hp = 10`, `squad.pop()?.kill()`. Unlike a loop over the game's
units, it may be kept across a `sleep()`. A unit in it that has died since reads 0, takes
no order, and is false in an `if`. `squad.includes(u)` and `squad.indexOf(u)` look for
one.

**An array of texts** is `const names: string[] = []`, with `push`, `pop`, `shift`,
`unshift`, `splice`, `at`, `names[i]` read, written and added to, `length`, `for…of`,
`forEach`, `map`, `filter`, `includes`, `indexOf`, `lastIndexOf`, `sort`, `reverse` and
`join`. It has no `find`, `some`, `every`, `reduce`, `slice` or `concat`: go through the
array with a `for…of`.

```ts
program(() => {
  const log: string[] = [];
  let wave = 3;
  log.push(`wave ${wave} began`);
  log.push("boss down");
  print(log.join(" / "));                   // wave 3 began / boss down
});
```

### The methods that take a function

`forEach`, `some`, `every`, `find`, `findLast`, `findIndex`, `findLastIndex`, `reduce`,
`map`, `filter`, `sort` and `reverse` work on every kind of array but one of texts, which
has fewer ([above](#arrays-of-records-units-and-texts)), and chains of them do too. The
function is written as in TypeScript and is handed the item, its place and the array. An
arrow written there is copied into the loop the method becomes, so it costs nothing to
write one, and it sees the program's variables.

```ts
program(() => {
  const scores = [12, 7, 30, 7];
  let bonus = 5;
  const raised = scores.map((s) => s + bonus);
  const best = raised.reduce((m, s) => Math.max(m, s), 0);
  const below = raised.filter((s) => s < best);
  below.sort((a, b) => b - a);
  print(`best ${best}, ${below.length} below it, the next is ${below[0]}`);   // best 35, 3 below it, the next is 17
});
```

- `map` makes an array of numbers, booleans, texts, or records written out in its
  function: `foes.map((f) => ({ id: f.id, low: f.hp < 10 }))`. Over the game's units it
  makes numbers or booleans.
- `filter` makes an array that grows, of whatever it ran over. What it gives of records,
  units and instances is the ones in the array. If the program also takes records out of
  the array, puts some in front or sorts it, a filtered array kept in a name holds copies,
  and changing a record through it is an error. Use the filter where the loop is:
  `for (const f of foes.filter((x) => x.hp < 5)) f.hp += 10`.
- Neither can stand in a loop's condition, which is worked out again every round: make the
  array before the loop.
- `find` gives a unit or `null` from an array of units. From an array of numbers or
  records it gives the number or the record, or `undefined` when nothing fits:
  `WAVES.find((w) => w.n == k)?.hp ?? 0`.
- `reduce` needs its starting value.
- `sort` needs a compare function: without one, JavaScript sorts numbers as text, 10
  before 9. It sorts in place, within the frame, and keeps equal items in order. Dozens of
  items cost nothing. Hundreds every frame will be felt, and the line's hint says *sorts
  in the frame*.
- A function handed to a method cannot `sleep()`: the method is one loop within the frame.
  A `for…of` over the same array can sleep between its rounds.

The game's units take these methods too: `unitsOf(P1).forEach((u) => u.heal(10))`, `some`,
`every`, `reduce`, `map`, `find` and `filter`. `filter` is how to keep some of them, as an
array that can be sorted and kept across a `sleep()`:

```ts
program(() => {
  const squad = unitsOf(P1, { type: units.TerranMarine }).filter((u) => u.hp < 20);
  squad.sort((a, b) => a.hp - b.hp);
  for (const u of squad) { u.heal(10); sleep(frames(4)); }    // the weakest first, one every four frames
});
```

A list the script made takes them as well. With a variable of the program in the function,
`prices.map((p) => p + bonus)` is an array of the program. With nothing of the program in
it, `[1, 2, 3].map((x) => x * 2)` is the script's own arithmetic, done when the script is
built.

### Patterns and spread

Destructuring and spread are TypeScript's: `const { x, y } = mouse(P1)`,
`const [first, , third = 0, ...tail] = xs`, `for (const { count, delay } of waves)`, and
in a function's parameters. A name in a pattern holds a copy of a number, so changing `x`
does not change `p.x`. A record or an array inside what is taken apart stays itself.
Assigned, a pattern is a swap: `[a, b] = [b, a]`, `[hp[i], hp[j]] = [hp[j], hp[i]]`, for
records as well. `[...xs, v]` and `{ ...p, y: 9 }` copy into a new array or record. A
record or an array inside the copied record needs a copy of its own if the program changes
it: `{ ...p, pos: { ...p.pos } }`. `function sum(...ns: number[])` takes the rest of a
call's arguments as an array.

A default in a list pattern, such as `third = 0`, needs an array whose length the script
knows. For one that grows, write `xs[2] ?? 0`. `...tail` takes numbers or booleans.

```ts
program(() => {
  const waves = [{ count: 4, delay: 2 }, { count: 6, delay: 1 }];
  let a = 1;
  let b = 2;
  [a, b] = [b, a];
  for (const { count, delay } of waves) print(`${count} every ${delay}`);
  const xs = [a, b, 3];
  const [head, ...rest] = xs;
  waves.push({ ...waves[0], count: 9 });
  print(`${head}, then ${rest.length} more; ${waves.length} waves`);   // 2, then 2 more; 3 waves
});
```

### Arrays inside arrays

`let grid = [[0, 0, 0], [0, 0, 0]]`,
`new Array(8).fill(0).map(() => new Array(8).fill(0))` or
`Array.from({ length: h }, () => …)` make a grid: `grid[y][x] += 1`, `grid[y].length`,
`for (const row of grid)`. A row is an array like any other, and `const row = grid[y]` is
the grid's own cells, as in TypeScript. The cells are numbers or booleans. For a list of
units per team, use records with an array in them: `teams[i].squad.push(u)`. An array
inside a record works the same way: `p.path[i]`, `p.seen.push(v)`.

The compiler chooses how to keep it, and the line's hint says which:

- **Every row the same length, and no row growing**, is one flat array, no slower to read
  than a plain one. A row past its own end reads 0 and never reaches into the next row.
  The outer array may still grow by whole rows.
- **Rows of different lengths, or a row something pushes to** (`buckets[i].push(v)`), are
  rows that grow, each a block of the pool. A row that is removed gives its block back.
  Such arrays nest two levels deep. A grid whose rows all have one length can be deeper.

Two things are not JavaScript's:

- **`const row = grid[y]` names a place in the grid.** Once another row may be there,
  after `grid.pop()`, `grid.sort(…)` or `grid[y] = …`, using `row` is an error. To read
  the row that was there, copy it first: `const row = [...grid[y]]`. To change the one
  that is there by then, write `grid[y]` again. `grid.push(…)` moves no row, and `row`
  stays good.
- **A row can be in one place only.** `grid[1] = grid[0]`, `other.push(grid[0])` and
  `grid.filter(…)` make copies of the row, where JavaScript has the row itself in both
  places. Changing one of the two and then reading the other is an error. If a copy is
  what you want, write `[...grid[0]]`. To change some of the rows, go through the grid
  itself: `for (const r of grid) if (r[0] > 2) r[1] += 1`.

`find` does not give a row. Use `const i = grid.findIndex(…)` and then `grid[i]`.

### Copies

`xs.slice(1)`, `xs.concat(ys, 7)`, `xs.toSorted(f)`, `xs.toReversed()` and
`Array.from(xs)` give a new array that grows. `[...m.keys()]` and `[...set]` give a
`Map`'s or a `Set`'s as one. `f(...xs)` spreads an array into a call when the script knows
how many there are: a list it has, or a tuple
(`let box: [number, number, number] = [1, 1, 1]`).

## Tables, maps and sets

### Lists the script made

**A list the script made is a table a program can look things up in.** With
`const price = [50, 100, 150]` above the program, `price[level]` inside it reads the price
for a level that changes during the game. The list is in the map once, however often it is
read, and the program cannot write to it.

A list of records keeps everything about a wave, a hero or an item in one place:

```ts
interface Wave {
  name: string;
  unit: UnitType;
  count: number;
  from: Location[];
  shields?: number;
}

const { Spawn, Gate } = locations;
const waves: Wave[] = [
  { name: "Zerglings", unit: units.ZergZergling, count: 6, from: [Spawn, Gate] },
  { name: "Zealots", unit: units.ProtossZealot, count: 3, from: [Spawn], shields: 20 },
];

function announce(w: Wave) {
  displayText(`${w.name}: ${w.count} at each of ${w.from.length} places`);
}

program(() => {
  let i = 0;
  while (i < waves.length) {
    const w = waves[i];
    announce(w);
    for (const at of w.from) createUnit(P8, w.unit, w.count, at);
    if (w.shields !== undefined) {
      for (const u of unitsOf(P8)) u.shields = w.shields;
    }
    i += 1;
    sleep(seconds(30));
  }
});
```

`waves[i]` is a whole row. It can be kept in a `const`, handed to a function or taken
apart with a pattern. `waves.find((w) => w.count == n)` looks a row up, and gives
`undefined` when there is none.

A field can hold:

- a number, a boolean or a text;
- a unit type, a player or a location;
- another record;
- a list of any of these except texts and records. The lists need not be the same length.

A field may be missing from some rows, as `shields` is above. Read it with a default
(`w.shields ?? 60`) or test it first. A program cannot look up a field that holds a
function, or a list of texts, of records or of lists. The error names the field, and the
other fields still work.

Reading past the end of a list gives 0, or an empty text, and Simulate reports the line.
Ask with `?? d` or `=== undefined` where the place may not be there ([Values that may be
missing](#values-that-may-be-missing)).

`for (const [i, w] of waves.entries())` goes through a list with each row's place. It
works on the program's own arrays and on shared lists too.

**A table keyed by a word** goes by what the variable holds at that moment:

```ts
const START_GOLD = { easy: 500, normal: 300, hard: 100 };

program(async () => {
  let mode: "easy" | "normal" | "hard" = "normal";
  on.chat("-hard", () => { mode = "hard"; });
  await sleep(seconds(10));
  setResources(P1, "set", START_GOLD[mode], "ore");
});
```

### Tables keyed by an id of the game

A table keyed by a unit type, a player, a location, a switch, a weapon, an upgrade or a
technology has a cell for every id, so looking up a key is one read:

```ts
const bounty: Record<UnitType, number> = { [units.ZergZergling]: 5, [units.ZergHydralisk]: 15 };

program(() => {
  const score: Record<Player, number> = { [P1]: 0 };
  const lost = new Map<UnitType, number>();
  const seen = new Set<UnitType>();
  for (const u of unitsOf(P2)) {
    if (u.hp < 10) {
      score[u.owner] += bounty[u.type];
      lost.set(u.type, (lost.get(u.type) ?? 0) + 1);
      seen.add(u.type);
      u.kill();
    }
  }
});
```

A `Record` is read and written by its keys and reads 0 where nothing was stored. A `Map`
has `get` (`?? d` for a key never set), `set`, `has`, `delete`, `clear` and `size`; a
`Set` has `add`, `has`, `delete`, `clear` and `size`. In a table made outside the program,
a missing key can have a default: `bounty[u.type] ?? 1`, or `prices.get(u.type) ?? 1` for
a `Map`. A variable that keeps `prices.get(u.type)` can be asked in the same way later.
`for (const [key, value] of lost)`, `lost.keys()` and `lost.values()` go through the keys
that are there, in the order of the ids. A table made inside the program can be written
while the map is played. One made outside it belongs to the script, and a program only
reads it. A `Map` keyed by a few texts the script knows,
`new Map<"red" | "blue", number>()`, is kept the same way.

A key has one value: in a table the script made, a number, a boolean, a text or an id. It
cannot be a record or a list. For several values per key, make a list of records and look
the key up with `find`:

```ts
const BOUNTIES = [
  { unit: units.ZergZergling, ore: 5, name: "Zergling" },
  { unit: units.ZergHydralisk, ore: 15, name: "Hydralisk" },
];

on.killed({ owner: P8 }, (u, killer) => {
  const b = BOUNTIES.find((x) => x.unit === u.type);
  if (!b) return;
  setResources(killer, "add", b.ore, "ore");
  print(`${b.name}: ${b.ore} ore`, { to: killer });
});
```

### A `Map` and a `Set` over any number

For keys that are not ids of the game (a tile packed into one number, a score), use
`new Map<number, number>()`, `new Map<number, boolean>()` or `new Set<number>()`, empty or
with what they start with: `new Map([[1, 10], [k, 20]])`.

```ts
program(() => {
  const owner = new Map<number, number>();            // a tile, as x + y * 256, to who holds it
  const claimed = new Set<number>();
  for (const u of unitsOf(P1, { type: units.TerranMarine })) {
    const tile = (u.x >> 5) + (u.y >> 5) * 256;
    if (!claimed.has(tile)) { claimed.add(tile); owner.set(tile, 1); }
  }
  for (const [tile, who] of owner) if (who == 1) print(`tile ${tile % 256}, ${tile >> 8}`);
});
```

They go through their keys **in the order the keys went in**, as JavaScript's do: a key
set again stays where it was, and one deleted and set again goes to the end. Finding a key
takes a few steps, where a table keyed by ids of the game is one read, so when the keys
are ids of the game, say so (`Map<UnitType, number>`). The table lives in the pool the
growing arrays share: it starts at eight slots and doubles as it fills. Values are
numbers, booleans, functions or instances of a class. To map a key to a text or a record,
store the index of a row in an array of records.

### Keyed by units

`new Map<Unit, number>()` and `new Set<Unit>()` work the same way: a cooldown per unit, or
the units already dealt with. A unit made where a dead one was is *not* the dead one's
key. A unit that died stays an entry until it is deleted. In a loop over the table it
reads as no unit, which is the moment to delete it.

## Control flow

`if`/`else`, `while`, `do`, `for`, `switch`, `break`, `continue`, labels and `c ? a : b`
all work. `switch` over a number or a text tests its cases in order and falls through
without `break`, as in TypeScript. `case undefined` takes a missing value. `&&`, `||` and
`!` stop as soon as the answer is known. A number is a test too, true when it is not 0:
`while (queue.length)`, `while (n--)`, `damage || 1`. `random()` is a coin toss and
`random(n)` a whole number from 0 to n − 1. The game's own randomness seeds them, so two
games differ.

**A condition of the game goes wherever a boolean does**, in an `if`, in `until(() => …)`,
in a variable, a text or a function's result:
`if (bring(P1, units.AnyUnit, locations.Beacon, ">=", 1) && !alarm)`. In a variable, how
it is declared decides when the game is asked:

- `const there = bring(…)` is asked again each time you use `there`.
- `let there = bring(…)` keeps what was true at that moment, and so does
  `const there: boolean = bring(…)`. For a variable that is later set to `true` or
  `false`, write the type: `let there: boolean = bring(…)`.

**A loop runs to the end within the frame.** `while (i < 10) { …; i++; }` does all ten
rounds at once. So a loop that never ends and never sleeps would never give the frame
back, and the game would freeze. The editor refuses a loop that it can see never ends, and
says where to put a `sleep(frames(1))`. It also refuses
`while (true) { if (kills(P1, units.ZergZergling) >= 10) break; }`, because no unit can
die before the frame is over. It does not find every such loop:
`while (true) { n -= 1; if (n > 5) break; }` is accepted, because the loop changes `n`,
and freezes the game if `n` starts at 3.

A `for` whose start, bound and step are known when the script is applied, such as
`for (let i = 0; i < 3; i++)`, is **written out round by round**, with `i` a plain value
in each copy, so `createUnit(P2, unit, i + 1, at)` is an ordinary action. The line's hint
says *unrolled ×3*. A `for` over a variable bound is a loop in the game. One written out
more than 256 times is an error that says how to write it as a `while` instead. Loops
written out inside one another multiply, and a program that comes to more than 100 000
statements that way is an error too.

A `for…of` over a list known when the script is applied is written out once per entry, so
a wave table is ordinary data:

```ts
const waves = [{ unit: units.ZergZergling, n: 6 }, { unit: units.ZergHydralisk, n: 4 }];
program(() => {
  for (const w of waves) {
    createUnit(P2, w.unit, w.n, locations.Spawn);
    sleep(seconds(20));
  }
  victory();
});
```

A label lets `break` and `continue` reach past the loop they are in:

```ts
program(() => {
  const hp = [40, 0, 25, 0, 60, 10];
  let row = 0;
  let found = -1;
  rows: while (row < 2) {
    let col = 0;
    while (col < 3) {
      if (hp[row * 3 + col] > 50) { found = row * 3 + col; break rows; }
      col += 1;
    }
    row += 1;
  }
  print(`${found}`);                            // 4
});
```

## Functions

Arguments work as in TypeScript: a function gets a copy of a number, a boolean or a text,
and the record, array or instance itself, so a change it makes in one is there for the
caller too. A function may return a number, a boolean, a text, a unit, a record, a tuple,
an array or an instance ([Classes](#classes)). When it has nothing to give it may return
`undefined`, or `null` for a unit or an instance. One that returns an array, a tuple or a
record it writes out has to return one every time; `return foes.find(…)` may give
`undefined`. Parameters take defaults (`step = 1`) and may be optional (`extra?: number`),
and a record can be written out as an argument: `hit({ target: u, amount: n })`. Arguments
are worked out from left to right. Local variables start afresh at every call, and a
function declared inside another sees the outer one's parameters and locals.

```ts
function split(n: number) {
  return { big: n > 4, half: n >> 1 };
}
function around(n: number) {
  return [n - 1, n + 1] as const;
}
function advance(n: number, extra?: number) {
  return extra !== undefined ? n + extra : n + 1;
}

program(() => {
  let n = 7;
  const { big, half } = split(n);
  const [lo, hi] = around(n);
  print(`${big} ${half} ${lo}-${hi} ${advance(n)} ${advance(n, 10)}`);   // true 3 6-8 8 17
});
```

### Written out or called

A function used once is **written out** where the call stands. A function used more than
once is **called** when it can be: one copy of its body in the map, which keeps the map
smaller. The meaning is the same either way, and the hint at the end of the function's
line says which it got: *called ×3*, or *inlined ×3* with the reason when you hover it.
Three things keep a function written out:

- **It waits.** The program has to wake up inside it, which only a written-out body can
  do.
- **It is given a known player or location that goes into an action or a condition.** With
  `function pay(p: Player, n: number) { setResources(p, "add", n, "ore"); }`, the call
  `pay(P2, 4)` is written out, which runs faster in the game. `pay(u.owner, 4)` is called.
  If the player goes into a condition or a read, as in `minerals(p) >= 100`, the function
  can only be given a known player.
- **It uses `rose()` or `once()`**, which remember what they saw at each place they are
  written.

An array reaches a function as itself, and which array is settled when the script is
built. So a function that takes an array is one copy for each array it is passed:
`total(hp)` and `total(shields)` are two copies. The hint counts them: *called ×5, 2
copies*.

### A function that calls itself

A function may call itself, directly or through another: `fib(n - 1) + fib(n - 2)`, a
flood fill over a grid, two functions that call each other. Each run has its own
parameters and locals, as in TypeScript. Three things are different from a JavaScript
engine:

- **It cannot wait.** No `sleep()` or `await` inside it; the error says so.
- **It has a depth limit**: 1 024 calls deep, unless the workspace's **Settings** view
  says otherwise (16 to 65 536, kept in the map). A call past the limit is a `RangeError`
  that a `catch` can take. Uncaught, it stops the program, and the game says where: *stack
  overflow in fill, line 12*. Simulate stops at the same call.
- **It costs what it keeps.** Around each call, the function's variables are saved and
  restored. That is nothing for a flood fill a thousand deep, and a visible pause for tens
  of thousands of calls in one frame. The fewer variables, the cheaper the call.

```ts
program(() => {
  const grid = [
    [0, 0, 1, 0],
    [0, 1, 1, 0],
    [0, 0, 0, 0],
  ];
  function fill(x: number, y: number): number {
    if (x < 0 || y < 0 || y >= grid.length || x >= grid[0].length) return 0;
    if (grid[y][x] != 0) return 0;
    grid[y][x] = 2;
    return 1 + fill(x + 1, y) + fill(x - 1, y) + fill(x, y + 1) + fill(x, y - 1);
  }
  let x = 0;
  print(`${fill(x, 0)} cells filled`);      // 9 cells filled
});
```

Inside such a function, a loop over units cannot hold a call to the function itself.
Collect what the loop finds into an array, and make the calls from a loop over that.

### Functions in other files

A function declared at the top of any of the script's files runs in the game when a
program calls it with values of the program. `game()` marks one that only the game runs:

```ts
// shop.ts
export const award = game((p: Player, n: number) => { setResources(p, "add", n, "ore"); });
export const canAfford = game((have: number, price: number) => have >= price);

// main.ts
import { award, canAfford } from "./shop";
program(() => {
  let gold: u8 = 10;
  if (canAfford(gold, 5)) { gold -= 5; award(P2, 3); }
});
```

A `game()` function follows a program's rules, and what it does is shown at its own file
and line. It sees its parameters and what any file sees, not the calling program's
variables. Calling one outside a program is an error.

Without `game()`, a function called with values known when the script is built, such as
`price(3)`, runs then, and the value it gives stands where the call is. A function that
makes actions and does not return them runs in the program instead, whatever it is called
with: `pay(P2, 4)` below gives Player 2 four ore each time the program reaches it.

```ts
// shop.ts
export function price(level: number) { return level * 50; }
export function pay(p: Player, n: number) { setResources(p, "add", n, "ore"); }

// main.ts
import { price, pay } from "./shop";
program(() => {
  pay(P2, 4);
  print(`${price(3)}`);   // 150
});
```

Import such a function by its name. Through a namespace import
(`import * as shop from "./shop"`, then `shop.pay(P2, 4)`) it is an error that says so.

### Functions as values

**A function can be kept** in a variable, an array, a field or a `Map`, and returned by
another function. A call through what holds it calls whichever function is there when the
line runs. A closure keeps what it captured, as in JavaScript: `counter()` below gives a
function with a count of its own.

```ts
function heal(hp: number) { return hp + 10; }
function hurt(hp: number) { return hp - 10; }
function counter() {
  let n = 0;
  return () => { n += 1; return n; };
}

program(() => {
  const effects = [heal, hurt, (hp: number) => hp * 2];
  const next = counter();
  let hp = 40;
  let i = 0;
  while (i < effects.length) { hp = effects[i](hp); i = next(); }
  print(`${hp}`);                               // 80
});
```

A function handed to a method or a parameter costs nothing extra: it is copied in where it
is called. A kept one is a number in the map, and a call through it picks among the
functions that could be there, one test each. An `async` function or a generator is not
kept as a value: call it where it is written, or `start()` it.

## Classes

Classes are TypeScript's, declared inside the program or at the top of any of the script's
files. A method is a function that is handed the instance, so everything on
[Functions](#functions) holds for methods too.

```ts
program(() => {
  class Wave {
    static made = 0;
    left: number;
    constructor(public unit: UnitType, public count: number) { this.left = count; Wave.made++; }
    spawn(at: Location) { if (this.left > 0) { createUnit(P2, this.unit, 1, at); this.left--; } }
    get done() { return this.left == 0; }
  }
  class Boss extends Wave {
    constructor(unit: UnitType) { super(unit, 1); }
    spawn(at: Location) { super.spawn(at); displayText("The boss is here"); }
  }
  const waves = [new Wave(units.ZergZergling, 12), new Wave(units.ZergHydralisk, 6)];
  const boss = new Boss(units.ZergUltralisk);
  while (!waves.every((w) => w.done)) {
    for (const w of waves) w.spawn(locations.Gate);
    sleep(seconds(1));
  }
  boss.spawn(locations.Gate);
});
```

Fields with their first values, constructors and `constructor(public x: number)`, methods,
`get` and `set`, `static`, `readonly`, `private`, `protected` and `#x`, `extends` with
`super`, `abstract`, `implements` and type parameters all work. A field holds what a
record's does, and also another instance (`pos = new Vec(0, 0)`). `this.members = []`
starts an array over.

### How an instance is kept

The compiler keeps an instance one of two ways:

- **As its fields' variables**, when the build knows which instance each name holds.
  Nothing of the class is left in the map: the right method is found by what the instance
  is, `x instanceof Boss` is answered by the compiler, and the branch that is false is not
  built. This costs nothing beyond the fields.
- **By reference**, when the program needs it: an array or a variable that may hold
  several classes, or none (`let target: Enemy | null`); a variable given another
  instance; an instance in a `Map`. These instances are rows of one table of 1 023 rows. A
  field read through none is 0, and a write through none does nothing, where JavaScript
  would throw. A row that nothing holds any more is freed at the next wait, and by a long
  loop as it goes round. A loop inside a function that is called frees its rows only at
  the next wait, so more than 1 023 instances made there in one frame are too many. The
  game then says so once, in red.

```ts
class Enemy {
  constructor(public hp: number) {}
  worth() { return 1; }
}
class Boss extends Enemy {
  worth() { return 10; }
}

program(() => {
  const foes: Enemy[] = [new Enemy(5), new Boss(50), new Enemy(5)];
  let target: Enemy | null = null;
  let score = 0;
  for (const f of foes) {
    score += f.worth();
    if (!target || f.hp > target.hp) target = f;
  }
  print(`${score} ${target?.hp ?? 0}`);         // 12 50
});
```

Two instances can be compared, `a === b`, and looked up in an array: `foes.indexOf(f)`,
`foes.includes(f)`. For records, compare a field such as an id.

Two limits:

- **A function that gives back one instance or another** needs a `return` for each:
  `if (a.hp > b.hp) return a; return b;`. `return a.hp > b.hp ? a : b` is refused. For one
  that may give none, keep the answer in a variable (`let best: Foe | null = null`) and
  return that.
- **No static blocks.** Give a static field its value where it is declared.

## Errors

`try`, `catch`, `finally` and `throw` work as in TypeScript. `throw` takes a
`new Error(…)`, a `RangeError`, a `TypeError`, a class that extends one of them, or what a
`catch` took (`throw e`). A class of error has a `message`, a `name` and fields of its
own, and `e instanceof OutOfGold` tells the classes apart.

```ts
class OutOfGold extends Error {
  constructor(public need: number) { super(`need ${need} more`); }
}

program(() => {
  let gold = 30;
  function buy(cost: number) {
    if (cost > gold) throw new OutOfGold(cost - gold);
    gold -= cost;
  }
  try {
    buy(20);
    buy(50);
  } catch (e) {
    if (e instanceof OutOfGold) print(`${e.message} (${e.need})`);   // need 40 more (40)
    else throw e;
  } finally {
    print(`${gold} left`);                      // 10 left
  }
});
```

- An error goes up through the functions to the nearest `catch`. `finally` runs however
  the `try` is left: a `return`, a `break`, or an error on its way out.
- **An error nothing catches is shown in the game in red**, with its line ("TrigScript:
  uncaught OutOfGold: need 20 more, line 12."), and Simulate lists it at the `throw`. The
  program or task stops there. A handler of an [event](#events) gives up that one turn and
  goes on listening.
- A `try` may span `sleep` and `await`. An error in one branch of `Promise.all` or
  `Promise.race` leaves the statement, and the other branches stop where they are.
- A caught error cannot be kept in a variable, an array or a field. Copy what you need out
  of it in the `catch`, or put it in a field of your own class.
- An index past an array's end is not an error, and neither is a `push()` when the [memory
  the arrays share](#arrays-that-grow) is full: the game passes over them, and Simulate
  and the tests say where.

## Waiting and tasks

### `sleep`

**A program runs every frame, from where it left off.** Its body runs until it reaches a
`sleep()`, an `await` or its end, all within one frame, and carries on from there later.
`sleep(seconds(15))` gives the frame back and resumes that much later, while other
programs and the map's triggers go on. `frames(n)` is the game's own clock, `seconds(n)`
is twenty-four frames (one second at Fastest), and `minutes(n)` sixty of those.

The game's own `wait()` is for the actions of a `trigger()`. In a program it is an error,
which says what to write: `sleep(seconds(0.5))` for `wait(500)`.

### `async` and `await`

In a program written `program(async () => …)`, `await sleep(…)` is the same pause, and
`await nextFrame()` waits one frame. An `async` function may wait anywhere in its body,
and `await f()` goes on when it returns, with its result: a number, a boolean, a text, a
record, a tuple or an instance. `await until(() => n >= 3)` checks at once, then once a
frame, and goes on in the frame the answer is true; `until(bring(…))` takes a condition of
the game as it is.

### Tasks

**A task runs beside the program.** `const t = start(f())` starts an async call and goes
on at once. The program can wait for the task later with `await t`, ask `t.running`, or
stop it with `t.cancel()`. `await t` gives no value: for a result, use `await f()` or
`Promise.all`. A task may outlive the program that started it and may start tasks of its
own.

Up to sixteen tasks of one `start()` run at once, or as many as `max` says:
`start(wave(n), { max: 4 })`. While that many are running, another is not started, and the
game says so in red.

`Promise.all([…])` waits for every branch, `Promise.race([…])` for the first, and
`Promise.any` is a race. **A race's losers stop where they are**, where JavaScript lets
them run on. `.then((v) => …)` passes on what a promise gives, so
`sleep(frames(3)).then(() => 0)` in a race is a time limit with a value.

```ts
async function wave(n: number) {
  createUnit(P2, units.ZergZergling, n * 4, locations.Spawn);
  await sleep(frames(n * 5));
  return n;
}

program(async () => {
  let ticks = 0;
  const clock = start(async () => {
    while (true) { await sleep(frames(1)); ticks += 1; }
  });
  const first = await Promise.race([wave(1), wave(3)]);
  print(`wave ${first} ended first`);           // wave 1 ended first
  await until(() => ticks >= 10);
  clock.cancel();
  print(`${ticks} ticks, running: ${clock.running}`);   // 10 ticks, running: false
});
```

A task that ends on an error throws it where it is awaited. One that fails while nothing
awaits it is shown in red, and the program goes on. Put anything that keeps its own time
in a task or in another program. A `sleep` or an `await` cannot stand inside a loop over
units, a `for…of` over a text, or a function that calls itself.

### Generators

A `for…of` over a `function*` runs its body once for each value the function yields; the
body is written out at each `yield`. `yield*` yields all the values of another generator,
and a `break` in the loop ends the generator too. A class can be walked with
`*[Symbol.iterator]()`. An `async function*` is walked by `for await` and may wait between
its values.

```ts
function* lanes(n: number) {
  let i = 0;
  while (i < n) { yield i * 32; i += 1; }
}

program(() => {
  let total = 0;
  for (const x of lanes(4)) total += x;
  print(`${total}`);                            // 192
});
```

### `rose()` and `once()`

`rose(condition)` is true on the frame the condition becomes true, and not again until the
condition has been false in between. `once(condition)` is true the first time only.

```ts
program(() => {
  while (true) {
    if (rose(countUnits(P1, units.AnyUnit, locations.Beacon) > 0)) print("You are on the beacon");
    if (once(kills(P1, units.ZergZergling) >= 50)) print("Fifty kills");
    sleep(frames(1));
  }
});
```

The first text is shown each time Player 1 comes to the beacon, the second once in the
game.

A `rose()` or `once()` has one memory for the place where it is written. In a loop that is
[written out](#control-flow) round by round, or one over a [generator](#generators), each
round has its own, so `once()` can be true once in each. For once in all, use a variable
made before the loop. In a loop over units, or in the handler of an event, all the units
share it: with two bosses, only the first to fall below 100 hit points sets off
`once(u.hp < 100)`. To do something once for each unit, keep the units it was done for in
a `Set`:

```ts
program(() => {
  const warned = new Set<Unit>();
  while (true) {
    for (const u of unitsOf(P8, { type: units.ZergUltralisk })) {
      if (u.hp < 100 && !warned.has(u)) {
        warned.add(u);
        print("An Ultralisk is nearly dead");
      }
    }
    sleep(frames(1));
  }
});
```

In an [event's](#events) handler that is given a player, such as
`on.attacked((u, amount, by) => …)`, `once(u.hp < 100)` is true once, whichever player
`by` is. If the condition itself asks about `by`, as `once(score[by] >= 10)` does, it is
true once for each player.

Sometimes the editor cannot tell whether the answer is the same for every player. Then it
is once for each player too, and the line is marked "for each player". For something that
must happen only once in the game, use a [shared](#variables-that-programs-share)
variable: write `let angry = shared(false)` at the top of the file, and
`if (!angry && u.hp < 100) { angry = true; … }` in the handler.

In a [task](#tasks) or an `async` handler, use a variable declared inside it in place of
`once()`. A `once()` there may have been used up by an earlier task. A `rose()` there
stays false if the condition was already true for an earlier task. The editor marks both.

## Owners and per-player programs

**A program runs for its owner**, as a trigger would: as that player, and only while that
player is in the game. `CurrentPlayer` means that player.

**A program with no `{ owner: … }` is the map's own.** It runs as Player 1 for as long as
anyone is in the game, whether or not Player 1 is, so a map played from another slot still
runs it. Text it shows goes to Player 1 unless `to` says otherwise: on a map where Player
1 may be absent, name who sees it, as `print("Go", { to: AllPlayers })`. `{ owner: P1 }`
is not the same thing: that program stops when Player 1 is not in the game.

An owner of `AllPlayers`, a force (`players.Force1`) or a list of players (`[P1, P2, P3]`)
makes a **per-player program**. It runs every frame for each human or computer player
among them who is in the game. `CurrentPlayer` is that player, and every variable, array
and task is per player, each with its own copy. That is how lives, scores and cooldowns
are written once:

```ts
program(() => {
  let lives: u8 = 3;
  while (true) {
    if (rose(deaths(CurrentPlayer, units.TerranMarine, ">=", 1))) {
      lives -= 1;
      setDeaths(CurrentPlayer, units.TerranMarine, "set", 0);
      if (lives == 0) defeat();
    }
    sleep(frames(1));
  }
}, { owner: AllPlayers });
```

A script may have several programs, each with its own variables. `{ name: "waves" }` names
one, so the Explorer shows it and a [test](trigscript.md#tests) can find it.

### `CurrentPlayer` in comparisons and lists

A program can compare a player with `CurrentPlayer`, and use `CurrentPlayer` as the place
in a list. Here each player's lives are in one list, which any other program can read:

```ts
let lives = shared([3, 3]);

program(async () => {
  on.killed({ owner: CurrentPlayer, type: units.JimRaynorMarine }, () => {
    lives[CurrentPlayer] -= 1;
    print(`${name(CurrentPlayer)} has ${lives[CurrentPlayer]} lives left`, { to: AllPlayers });
    if (lives[CurrentPlayer] == 0) defeat();
  });
  on.killed({ owner: P8 }, (u, by) => {
    if (by == CurrentPlayer) setResources(CurrentPlayer, "add", 5, "ore");
  });
}, { owner: [P1, P2] });
```

- `by == CurrentPlayer` is true when `by` is the player the program is running for. The
  owner of a unit that is gone is nobody, and never equal to `CurrentPlayer`.
- `CurrentPlayer` can be kept in a variable or handed to a function, and is still the
  player the program is running for: with `const isHost = (p: Player) => p == P1`,
  `isHost(CurrentPlayer)` is true for Player 1.
- `TEAM.includes(CurrentPlayer)`, `TEAM.indexOf(CurrentPlayer)` and
  `switch (CurrentPlayer)` look for that player.
- `lives[CurrentPlayer]` is that player's own place in the list, with Player 1's first.
  Give the list a place for every player the program runs for. If a list of numbers that
  nothing changes is too short, write `START[CurrentPlayer] ?? 0` for the players it
  leaves out. Other lists that are too short are an error, except one whose length
  changes, with `push()`, `pop()` or `list = […]`: there the missing place reads 0.
- A `Record<Player, number>` works the same way, and so does `BONUS.get(CurrentPlayer)` of
  a `Map` made outside the program.
- Player 1 is kept as the number 0, and so is a place with no player in it. Where a
  program cannot tell the two apart, for example in the keys of a `Map` of players that a
  loop goes through, a comparison with `CurrentPlayer` is false for Player 1 even where it
  should be true. The editor marks the line "false for Player 1" and says what to write
  instead.

A map with a host, and a bonus for each player:

```ts
const HOST = P1;
const BONUS = new Map<Player, number>([[P1, 50], [P2, 75]]);

program(() => {
  if (CurrentPlayer === HOST) print("You are the host");
  setResources(CurrentPlayer, "add", BONUS.get(CurrentPlayer) ?? 0, "ore");
}, { owner: [P1, P2] });
```

Compare `CurrentPlayer`, or use it as a place in a list, only inside a program. Outside
one that is an error, since only the game knows which player it is. A `trigger()` can give
ore to `CurrentPlayer`, but it cannot look up `START[CurrentPlayer]`. Where each player
needs a different number, make a trigger for each:

```ts
const START = [50, 75];

for (const p of [P1, P2]) {
  trigger(p, [always()], [setResources(p, "add", START[p], "ore")]);
}
```

**As a number, `CurrentPlayer` is 13**, whichever player the program is running for. Do
not calculate with it or put it in a text: `CurrentPlayer + 1` is 14, and
`${CurrentPlayer}` shows 13. The editor warns about both. For the player's name, write
`${name(CurrentPlayer)}`. For the player's number, keep the numbers in a list:

```ts
const NUMBERS = [1, 2];

program(() => {
  print(`You are Player ${NUMBERS[CurrentPlayer]}`);
}, { owner: [P1, P2] });
```

A `Map<number, …>` made in a program takes `CurrentPlayer` as the key 13, the same for
every player, and the editor warns about it. A `Map<Player, …>` or a `Set<Player>` made in
a program does not take `CurrentPlayer` at all. In a per-player program use a plain
variable, which is already one per player.

### Variables that programs share

A variable declared inside a program belongs to that program, and in a per-player program
to one player. To share one, declare it with `shared()`. At the top of a file, outside
every program, it is shared by all of them.

In this map one program sends the waves, and another holds them back while Player 1 has a
unit on the beacon:

```ts
let wave = shared(0);
let held = shared(false);

program(() => {
  while (wave < 10) {
    if (!held) {
      wave += 1;
      createUnit(P8, units.ZergZergling, wave * 2, locations.Spawn);
    }
    sleep(seconds(20));
  }
});

program(() => {
  while (true) {
    held = countUnits(P1, units.AnyUnit, locations.Beacon) > 0;
    sleep(frames(1));
  }
});
```

Inside a per-player program, `shared()` makes a variable that all of its players share.
Here two players win together once they have killed fifty Zerglings between them:

```ts
program(() => {
  let total = shared(0);
  let before = 0;
  while (total < 50) {
    const now = kills(CurrentPlayer, units.ZergZergling);
    total += now - before;
    before = now;
    sleep(frames(1));
  }
  victory();
}, { owner: [P1, P2] });
```

`before` is each player's own, and `total` is one number for both.

A shared variable holds a number, a boolean, a player, or a list of one of these. If a
number starts whole and gets a fraction later, write its type:
`let speed: fixed = shared(1)`. A shared list keeps its length, so write out every place
at the start, as in `shared([0, 0, 0])` or `shared(new Array(12).fill(0))`. `push` is an
error.

It gets its first value once, when the game starts, and that value has to be one the
script knows. A `shared()` inside a loop is not set back on the next round, nor on another
player's turn.

Each frame, the programs run in the order they are written in the script, and a per-player
program runs its players in slot order. A program that runs later sees a change in the
same frame. One that has already run sees it on the next frame.

A plain `let` at the top of a file, without `shared()`, is a value of the script. A
program can read it, and gets an error if it tries to change it.

`let turn = shared(P1)` shares a player. `turn == CurrentPlayer` is then true for the
player whose turn it is.

In a script of several files, export the variable and import it where it is read.
TypeScript does not let a file assign to something it imported, so change it through a
function in the file that declares it:

```ts
// state.ts
export let score = shared(0);
export function addScore(n: number) { score += n; }

// main.ts
import { score, addScore } from "./state";
program(() => {
  addScore(5);
  print(`${score}`);   // 5
});
```

## Reading the game

**Every quantity a condition compares is also a value.** Leave the comparison and the
amount out of the call, and it is a read, a number like any other:

```ts
program(() => {
  let price = 50;
  // a condition:
  if (deaths(P1, units.TerranMarine, ">=", 10)) print("ten lost");
  let lost = deaths(P1, units.TerranMarine);             // a read
  if (minerals(CurrentPlayer) > price * 2) price += lost; // compared with a variable
  setResources(P2, "set", minerals(P1) / 2, "ore");      // as an action's amount
  let here = bring(P2, units.ZergZergling, locations.Pen);
  print(`${here} in the pen`);
});
```

That works for `deaths`, `kill`, `bring`, `command`, `accumulate`, `score`, `opponents`,
`countdownTimer` and `elapsedTime`. The common ones have plainer names: `minerals(p)`,
`gas(p)`, `resources(p, "oreAndGas")`, `countUnits(p, unit, location?)`, `kills(p, unit)`,
`countdown()` and `elapsed()`.

- A read means what its condition means: a force's minerals are the force's total, and
  `units.Men` counts what Bring counts.
- A read is taken when its line runs. `let ore = minerals(P1)` keeps the number, and
  `minerals(P1)` written twice reads twice.
- What to read (the player, the unit, the location) is fixed when the script is applied.
  For a player in a variable, see [Variables in actions](#variables-in-actions).
- `countUnits()`, `bring()` and the actions at a location take every unit that touches the
  location, one at its edge too. `unitsAt()` and a filter with `at` take the units whose
  centre is inside. A unit that is just walking in is counted by `bring()` a little before
  `unitsAt()` has it.
- `kills(p, units.Men)`, `units.Buildings`, `units.Factories` and `units.AnyUnit` count
  kills in fights and those a script gives a player with
  [`{ by }`](#damage-and-kills-in-a-players-name). `deaths()` of these counts the units
  lost the same way: a Kill Unit action and `setDeaths()` do not change it. Larvae, eggs
  and spells are neither men nor buildings.
- `countdown()` and `elapsed()` count the game's own seconds, sixteen frames each, so at
  Fastest they run about one and a half times as fast as `sleep(seconds())`: after
  fourteen seconds of sleeping, `elapsed()` reads 21.

**About the players:** `race(p)` compared with `races.Zerg`, `.Terran` or `.Protoss`;
`slot(p)` compared with `slots.Human`, `.Computer`, `.Empty`, `.Rescuable` or `.Neutral`;
`isHuman(p)`; `hasLeft(p)`, true once the player has left the game, and for a human slot
nobody took at the start (a computer never leaves, and a slot the map does not use is
false); and `supply(p, "used" | "max" | "provided", race?)`, as the top bar shows it.

## Units

**The units on the map are objects.** A `Unit` is one of the game's units as it is right
now. The entries of `units.` are `UnitType`s, and `u.type` is one.

```ts
program(() => {
  for (const u of unitsAt(locations.Pen, { owner: P2 })) u.hp = u.maxHp / 2;

  const target = nearest(units.TerranMarine, locations.Beacon, { owner: P1 });
  if (target) target.order("move", locations.Exit);
});
```

- `unitsAt(location, filter?)`, `unitsOf(player, filter?)` and `allUnits(filter?)` are
  what a `for…of` runs over.
- `first(filter?)`, `nearest(type, location, filter?)` and `randomUnit(filter?)` give one
  unit, or `null`. TypeScript requires an `if (target)` check before the unit is used, or
  `target?.kill()`.
- A filter is `{ type, owner, at }`. The owner and the location can come from variables:
  `unitsOf(leader)`, `first({ owner: p, at: doors[i] })`. The type is fixed when the
  script is applied. `units.Men`, `units.Buildings` and `units.Factories` work as a type,
  and `CurrentPlayer` as an owner.
- Units come oldest first. A unit made in the place of one that died can come where the
  dead one did. A dying unit is passed over, so `first()` after a `kill()` is the next
  one.
- A Goliath or a Siege Tank is one unit, although the game keeps its turret as a second
  one. Only a filter that names the turret's type (`units.GoliathTurret`,
  `units.SiegeTankTurretTankMode`) finds the turret.
- Where there is no unit, `u?.hp` is `undefined`: `u?.owner == P1` is false, and
  `${u?.hp}` prints `undefined`. Write `${u?.hp ?? 0}` for a number.

### The unit `createUnit` makes

`createUnit` with a count of 1 gives back the unit it made:

```ts
program(async () => {
  const boss = createUnit(P8, units.ZergUltralisk, 1, locations.Spawn);
  if (!boss) return;
  boss.speedUpgrade = true;
  boss.order("attack", locations.Base);
  await until(() => boss.hp == 0);
  displayText("The Ultralisk is dead.");
});
```

It gives `null` when the game had no room for the unit and showed "Unit unplaceable". The
editor asks you to check for that before you use the unit, as with `first()`.

For several units, make them one at a time and keep them in an array:

```ts
program(() => {
  const squad: Unit[] = [];
  for (let i = 0; i < 4; i++) {
    const u = createUnit(P1, units.TerranMarine, 1, locations.Base);
    if (u) squad.push(u);
  }
  print(`${squad.length} Marines`);          // 4 Marines
});
```

- The count has to be written as `1`. With another number, or a variable, `createUnit`
  makes the units and gives nothing back.
- A count in a variable that comes to 0 does nothing. A 0 written in the script is the
  game's own: `createUnit` makes one unit, and `killUnitAt()`, `removeUnitAt()` and
  `giveUnits()` take them all.
- The player has to be a single one. For `AllPlayers` or a force, loop over the players.
- `createUnitWithProperties` works the same way.
- Outside a program, in a `trigger()`, `createUnit` is still an action.

The simulator always has room. To test what a script does when there is none, call
`sim.noRoom(locations.Spawn)` in the [test](trigscript.md#tests).

### A unit's fields

These can be **read and written**: `hp`, `shields` and `energy` in whole points; `kills`;
`cooldown` (both weapons and spells at once); `resources` (a mineral field's); `buildTime`
(frames left of its making); `rank`; the timers `matrix`, `stim`, `ensnare`, `plague`,
`lockdown`, `maelstrom`, `irradiate` and `stasis`; and `invincible`, `hallucinated` and
`speedUpgrade`. `u.hp = 0` kills. `shields` and `maxShields` are 0 for a unit whose type
has no shields.

The timers go down by one every 8 frames, so 3 is a second at Fastest, and they hold up to
255: `u.ensnare = 30` slows a unit for ten seconds. Writing `matrix` gives the unit a
defensive matrix of 250 points for that long, and 0 takes it away. In the simulator the
timers stay as they were written.

These can **only be read**:

| Field | What it is |
| --- | --- |
| `maxHp`, `maxShields` | The most its type has |
| `owner`, `type` | The player who has it, and its unit type |
| `x`, `y` | Where it is, in pixels, 32 to a tile |
| `speed` | How fast it is moving now, in 256ths of a pixel a frame: 0 standing still, 1024 a Marine's walk |
| `cloaked`, `burrowed`, `opticalFlare` | Whether it is cloaked, burrowed or blinded |
| `inTransport` | Whether it is in a transport or a Bunker |
| `underAttack` | The game's "under attack" alert (see below) |
| `orderId` | What it is doing: `u.orderId == orders.Move` |
| `hasTarget` | Whether its order is aimed at a unit |
| `orderTarget` | The unit its order is aimed at, such as the one it follows, attacks or mines, or `null`. For a Siege Tank or a Goliath that fires while it drives, the unit its guns aim at |
| `orderTargetX`, `orderTargetY` | Where its order is aimed, in pixels |
| `moveTarget` | The unit its movement was last aimed at, kept after the order ends until its next command, or `null` |
| `orderState` | How far it has got with its order, from 0 as the order starts. What each number means is the order's own |
| `queuedOrders` | How many orders wait behind the one it is doing, such as those a shift-click adds |
| `acidSpores` | How many Acid Spores it has, 0 to 9 |
| `morphingInto` | The type an Egg or another morphing unit will become |

Writing any of these is an error in the editor. Writing a position or a cloak in
Remastered has no effect; `order()` and `moveUnit()` move a unit.

`underAttack` is the game's own "under attack" alert. It is true for a while after a unit
of the player at this computer was hurt within 11 tiles of this one. Each computer keeps
the alert for its own player, so the answer is not the same on every computer. Use it to
show something, never to change the game. To act on a hit, use
[`on.attacked`](#hearing-a-hit).

`orderTarget` is gone once the order ends. `moveTarget` stays until the unit's next
command, so it still names the unit a worker was sent to after the worker has arrived and
stands there:

```ts
on.order((u, order) => {
  const sentTo = u.moveTarget;
  if (order == orders.Guard && sentTo) {
    if (sentTo.type == units.TerranRefinery) print("An SCV waits at a Refinery");
  }
});
```

`morphingInto` is set as soon as a unit starts to morph. It works for an Egg, a Lurker
Egg, a Cocoon, and a building that becomes another, such as a Hatchery becoming a Lair:

```ts
on.morphed(units.ZergEgg, (egg) => {
  if (egg.morphingInto == units.ZergMutalisk) print("A Mutalisk is on its way");
});
```

For every other unit, `morphingInto` is `units.None`. That includes a Barracks while it
trains a Marine. `units.None` is only for comparing: `createUnit` does not accept it.

`a.distanceTo(b)` is how far apart two units are, in pixels, as the game measures a
weapon's or a spell's range: from the edge of one to the edge of the other, 0 when they
touch. It is also 0 when either unit is gone.

A building finished early by writing `buildTime` keeps the hit points it had reached, and
a Terran building under a third burns, so heal it after.

### What a unit can be told

- `order("move" | "patrol" | "attack", location)`, the game's own Order, reaching this
  unit alone;
- `gather(target)`, which sends an SCV, Probe or Drone to mine a mineral field, or to
  gather from a Refinery, Extractor or Assimilator. Any other unit, or any other target,
  is left as it is;
- `cast(techs.PsionicStorm, target)`, which casts a spell at a unit, a point or a location
  ([Casting spells](#casting-spells));
- `stop()`, which makes the unit give up its order where it stands;
- `give(player)`, `kill()`, `remove()`. `give` hands over that unit alone: what is inside
  a transport, a Bunker or a Carrier stays with its old player;
- `damage(n)` and `heal(n)`, or `{ percent: 50 }` of the type's maximum. Damage goes
  straight to the hit points, past shields and armor. `damage(n, { by: P1 })` and
  `kill({ by: P1 })` make it Player 1's kill ([Damage and kills in a player's
  name](#damage-and-kills-in-a-players-name));
- `locate(location)`, which centres a location on the unit so that `createUnit` and the
  other actions can happen where it stands.

`gather` does not ask whose gas building it is or whether it is finished. A unit that is
burrowed, or loaded in a transport or a Bunker, is left as it is by `gather`, `cast` and
`stop`.

Functions take and return units (`function weakest(): Unit | null`), and `a == b` says
whether two are the same unit.

### Casting spells

`cast()` takes the spell and what to cast it at: a unit, a point in pixels, or the middle
of a location.

```ts
program(() => {
  const templar = first({ owner: P1, type: units.ProtossHighTemplar });
  const enemy = first({ owner: P2, type: units.ZergHydralisk });
  if (templar && enemy) templar.cast(techs.PsionicStorm, enemy);

  const vessel = first({ owner: P1, type: units.TerranScienceVessel });
  if (vessel) vessel.cast(techs.EMPShockwave, vessel.x + 64, vessel.y);

  const arbiter = first({ owner: P1, type: units.ProtossArbiter });
  if (arbiter) arbiter.cast(techs.Recall, locations.Base);
});
```

The spell does not have to be researched. It costs its usual energy, and the caster walks
into range first. A caster without enough energy goes on with what it was doing.

| Cast at | Spells |
| --- | --- |
| A unit, a point or a location | `DarkSwarm`, `DisruptionWeb`, `EMPShockwave`, `Ensnare`, `Maelstrom`, `Plague`, `PsionicStorm`, `Recall`, `ScannerSweep`, `StasisField` |
| A unit only | `Consume`, `DefensiveMatrix`, `Feedback`, `Hallucination`, `Healing`, `Infestation`, `Irradiate`, `Lockdown`, `MindControl`, `OpticalFlare`, `Parasite`, `Restoration`, `SpawnBroodlings`, `YamatoGun` |
| A point or a location only | `SpiderMines` |

**A unit can cast another unit's spells.** Any unit that has a spell in the game, heroes
included, can cast nearly every spell in the table. A Ghost can cast Dark Swarm, for
example. The limits are:

- Infestation needs a Queen, Healing needs a Medic, and Spider Mines need a Vulture that
  has mines left.
- A Comsat Station casts only Scanner Sweep, and a Vulture lays only Spider Mines.
- A Dark Templar can cast too. Other units with no spell of their own, such as a Marine,
  do nothing.

**A loop can call `cast()` every frame.** Calling it again does not interrupt a spell the
unit has begun, or charge for it twice. Ask first whether the spell is still needed, or
the caster spends all its energy on the same unit. This keeps a Defensive Matrix on a
Marine at the gate:

```ts
program(() => {
  while (true) {
    const vessel = first({ owner: P1, type: units.TerranScienceVessel });
    const marine = first({ owner: P1, type: units.TerranMarine, at: locations.Gate });
    if (vessel && marine && marine.matrix == 0) vessel.cast(techs.DefensiveMatrix, marine);
    sleep(frames(1));
  }
});
```

- At a target the spell does not work on, such as Lockdown at a Marine, nothing is cast
  and no energy is spent, but the caster loses the order it had. Check the target's type
  first.
- If the target is cloaked or burrowed and the caster cannot see it, the caster waits
  until you call `u.stop()` on it. A Vulture waits in the same way when something stands
  where the mine should go.
- Computer players' units do not cast Stasis Field or Plague at a point or a location.
  Give them a unit.
- Siege Mode, Burrowing, Personnel Cloaking, Cloaking Field and Stim Packs have no target,
  so `cast()` refuses them. For Stim Packs, write `u.stim = 37; u.damage(10);`, which is
  about 12 seconds of the effect for the usual 10 hit points.

Simulate gives the order but casts nothing. To see what a spell does, run a [test in the
game](trigscript.md#tests-in-the-game).

### Selecting units for a player

`select(player, unit)` or `select(player, [a, b])` makes those units the player's
selection: the panel shows them, and the player's next orders go to them. The game draws
no selection circles under them. Write the units out in the list, one to twelve of them;
an array kept in a variable is an error. A unit that dies or is removed leaves the
selection, and the others stay. The player's next click or drag replaces the selection as
usual.

**Right clicks may need one click from the player first.** A right click gives an order
only if the units the player last selected by hand were their own and at least one of them
is still alive. So after a `select()` at the start of the game, or when a new hero
replaces a dead one, a right click does nothing until the player has clicked one of their
units. Tell them to, with a line such as `print("Click your hero")`.

**Call `select()` when the choice changes, not every frame.** For one frame after each
call, the game can crash or drop a unit from the selection. It happens when something the
player had selected by hand is lost or changes in that frame: a building burns down, or a
unit dies of Irradiate, is mind controlled, merges into an Archon or starts to morph. A
very quick click in that frame can do it too.

### Units kept across a wait

A variable can keep a unit across a `sleep()`. The game gives a dead unit's place to the
next unit made, so every use checks that the unit is still the one that was kept. Once it
is gone, its numbers read 0, its booleans false, and writing to it or telling it something
does nothing. `if (u)` asks whether it is still there. Ask that after a `u.kill()`, and
not `u.hp > 0`: `if (u)` is false at once, but the numbers of a killed unit can still be
read for some frames while it dies, up to 27 in the game and 8 in the simulator. After
`remove()` they are gone in the next frame.

A loop over units runs within one frame, so a `sleep()` or an `await` inside one is an
error. To deal with one unit at a time, find the next one after each sleep:

```ts
program(() => {
  let u = first({ owner: P2, at: locations.Pen });
  while (u) { u.kill(); sleep(seconds(1)); u = first({ owner: P2, at: locations.Pen }); }
});
```

Each loop and each pick looks through the game's units when its line runs, and in a
per-player program once for each player. A scan once or a few times a second costs nothing
noticeable. The editor writes *scans units* at the end of each such line. Look for it in a
loop that runs every frame, and ask whether the scan has to be there.

## Events

**`on.*` runs a function each time something happens to a unit**, from the frame it is
written on. Inside a program, the program has to be `async`, and its `sleep(…)` is then
written `await sleep(…)`. `const t = on.died(…)` gives back a [task](#tasks), and
`t.cancel()` stops listening.

An `async` function is started as a task each time, so it may wait. At most 16 of these
tasks run at once, and whatever happens while all of them are waiting is skipped. Write
`{ max: 64 }` after the function to allow 64. The most is 255, and a larger number makes
the map larger.
- `on.created(fn)`: every unit that comes onto the map, handed over on the next frame. A
  Goliath or a Siege Tank comes once, without its turret.
- `on.died(fn)`: every unit that dies or is removed. The unit itself is gone, so the
  function gets only its `type`, `owner`, `x` and `y`. The same goes for `on.killed`.
- `on.killed((u, by) => …)`: every unit killed by another player, with that player: in a
  fight, or by `damage()` or `kill()` with `{ by }`. A shot that lands after the unit that
  fired it is gone counts too. Units taken by Spawn Broodlings, or lost with their
  transport, come to `on.died` only.
- `on.attacked((u, amount, by) => …)`: a unit that lost hit points or shields to another
  player's attack, with how much and to whom ([Hearing a hit](#hearing-a-hit)).
- `on.morphed((u, was) => …)`: a unit that turns into another type and stays the same
  unit, with the type it was.
- `on.order((u, order, was) => …)`: a unit that takes up a new order, with the one it had.
  This compares every unit's order with the last frame's, so it costs a look through the
  units every frame. To hear one order only, name it after the type:
  `on.order(units.ProtossHighTemplar, orders.CastPsionicStorm, (u) => …)`.

Each takes a unit type or a filter first: `on.created(units.ZergZergling, …)`,
`on.died({ owner: P8 }, …)`, `on.killed({ owner: P8, by: P1 }, …)`. A filter takes one
unit type and one player, not a list. A listener written at the top of a file, outside any
program, listens from the start of the game. `on.key` and `on.chat` do the same for keys
and typed lines ([Keys, the mouse and chat](#keys-the-mouse-and-chat)).

`displayText()` and `victory()` in a listener are for the player the program runs as, in
`on.killed` too. To show a text to the killer, write `print(text, { to: by })`.

When the same thing happens to several units in one frame, they come in no particular
order.

```ts
program(async () => {
  let lost = 0;
  on.died({ owner: P1 }, (u) => {
    lost += 1;
    if (u.type == units.TerranMarine) print(`${lost} lost`);
  });
  on.killed((u, by) => { setResources(by, "add", 5, "ore"); });
  on.created(units.ZergZergling, (u) => { u.hp = u.maxHp / 2; });
  on.died({ owner: P8 }, async (u) => {
    await sleep(seconds(2));
    createUnit(P8, u.type, 1, locations.Spawn);
  }, { max: 64 });
});
```

To make something happen where a unit died, move a location there. `reserveLocation()`
takes one that the map does not use:

```ts
// Every Hydralisk that dies leaves two Zerglings where it stood.
const spot = reserveLocation("where a Hydralisk died");

on.died({ owner: P8, type: units.ZergHydralisk }, (u) => {
  centerLocation(spot, u.x, u.y);
  createUnit(P8, units.ZergZergling, 2, spot);
});
```

## The game's tables and memory

**`stats()` reaches the game's own tables**: what a unit type costs, what a weapon does, a
player's upgrades. A field reads as a number (or true or false) and takes `=` and `+=`.

```ts
program(() => {
  stats(units.TerranMarine).minerals = 25;
  stats(units.TerranMarine).speed = 6.5;            // pixels a frame: a fraction is fine when it is known when the script is built
  stats(units.ZergZergling).name = "Dog";
  stats(weapons.GaussRifle).damage += 2;
  stats(upgrades.TerranInfantryArmor).minerals = 50;
  stats(units.TerranGhost).permanentCloak = true;
  stats(P3).color = "teal";                         // or colors.teal
  stats(P1).upgrades[upgrades.TerranInfantryWeapons] = 3;
  stats(P1).researched[techs.Lockdown] = true;
  if (stats(units.TerranMarine).minerals > minerals(CurrentPlayer)) print("too dear");
});
```

| Of | Fields |
| --- | --- |
| A unit type | `maxHp`, `maxShields`, `armor`, `minerals`, `gas`, `buildTime` (seconds on the game's clock), `supplyUsed`, `supplyProvided`, `sight`, `groundWeapon`, `airWeapon`, `acquisitionRange` (how far an idle unit looks for something to attack, in tiles), `size` (`"small"`, `"medium"`, `"large"` or `"independent"`), `speed`, `name`, and the flags `detector`, `permanentCloak`, `cloakable`, `burrowable`, `regenerates`, `invincible`, `hero`, `organic`, `mechanical`, `robotic` |
| A weapon (`weapons.`) | `damage`, `bonus` (more damage for each level of its upgrade), `upgrade`, `cooldown` (frames between attacks), `factor` (hits an attack, 1 or 2), `range` and `minRange` (pixels), `effect`, `splash`, `damageType`, `projectile` |
| An upgrade (`upgrades.`) | `minerals`, `gas`, `time`, and `maxLevel` to read |
| A technology (`techs.`) | `minerals`, `gas`, `time`, `energy` |
| A player | `color`, `upgrades[…]`, `researched[…]`, and `allied[…]` to read (whether the player has set another as an ally; it goes one way) |

Only fields StarCraft: Remastered lets a map write are there, and hovering a field says
what it affects. Most unit-type fields apply to units made after the write, and a weapon's
to every unit using it at once. A write lasts for the rest of the game.

- `speed` and `name`, and a weapon's `effect`, `splash`, `damageType` and `projectile`,
  can be set but not read.
- `size` is set with a word and read as a number: small 1, medium 2, large 3,
  independent 0.
- A Goliath's and a Siege Tank's `groundWeapon` and `airWeapon` are those of the turret,
  which is what fires.
- `stats()` needs a type, a weapon or an upgrade that is named in the script.
  `stats(u.type)` is an error. To look up the type of a unit met in the game, use [the
  table's address](#tables-by-address).

[Combat](#combat) explains the weapon fields, and how to make a weapon of your own.

**`memory` has names for a few other values of the game**, each with a hover that says
what Remastered does with it: `memory.game.frame` (frames since the game began),
`memory.map.width` and `memory.map.height` (in tiles), and `memory.vision.countdown` (set
it to 1, and on the next frame every tile goes back into fog and each unit reveals what it
sees again).

```ts
program(() => {
  if (memory.game.frame % 24 == 0) print(`${memory.map.width} by ${memory.map.height}`);
  memory.vision.countdown = 1;
});
```

### Memory by address

StarCraft keeps many more values in its memory than `stats()` and a unit's fields reach.
If you have the address of one, from an EUD guide or a list of offsets, a program can read
and write it, as EUD triggers do.

Look for a named field first. Named fields stay out of the memory Remastered refuses, and
they use the numbers the game shows. An address is for a value that has no name, or for a
unit type the script does not know in advance.

```ts
const SPACE_TAKEN = 0x664410;     // how much room each unit type takes in a transport

program(() => {
  memory.u8[SPACE_TAKEN + units.TerranGoliath] = 1;      // it was 2
});
```

A Goliath now takes one space in a Dropship, as a Marine does. The change lasts for the
rest of the game.

Addresses are those of StarCraft 1.16.1, the ones EUD guides list. Remastered uses the
same addresses for the parts of memory it lets a map reach. If a guide gives an EPD number
instead, the address is `0x58A364 + 4 * epd`.

**Pick the size your list gives for the value.** With a larger one, a write also changes
the value beside it.

| In the script | Size | Holds | The address must be a multiple of |
| --- | --- | --- | --- |
| `memory.u8[address]` | 1 byte | 0 … 255 | 1 |
| `memory.u16[address]` | 2 bytes | 0 … 65 535 | 2 |
| `memory.u32[address]` | 4 bytes | 0 … 4 294 967 295 | 4 |

All three take `=`, `+=`, `++` and the rest, as a variable does, and go anywhere a number
goes. Two things are different from a variable:

- A number that does not fit keeps its lowest bits. 300 written to a `memory.u8` becomes
  44, where a `u8` variable would stop at 255.
- `memory.u32` is never below zero when it is compared directly. If the value can be
  negative, write `i32(memory.u32[address]) < 0`. A value above 2 147 483 647 prints as a
  negative number unless you write `u32(memory.u32[address])`.

**In a `trigger()`**, use the condition `memory(address, comparison, value)` and the
action `setMemory(address, modifier, value)`. They reach four bytes, and the address and
the value have to be known when the script is built.

### Tables by address

Much of the game's data is in tables. A table about units has one entry for each unit
type, in the order of their ids, so the address of an entry is the start of the table plus
the size of an entry times the id. Write the unit type itself where the id goes. Weapons,
upgrades and technologies have tables of their own that work the same way.

This pays a player the price of each unit they kill. `stats(u.type).minerals` is an error,
because the type is known only once something dies:

```ts
const MINERAL_COST = 0x663888;    // two bytes for each unit type

on.killed((u, by) => {
  setResources(by, "add", memory.u16[MINERAL_COST + 2 * u.type], "ore");
});
```

The price of a Zergling or a Scourge is that of the egg, which hatches two, so each one
killed pays for both.

These unit tables are a place to start. Each has an entry for all 228 of the game's unit
types. Put a unit type such as `units.ZergOverlord` or `u.type` in place of `type`:
`memory.u16[start + 2 * type]` is an entry of two bytes, and `memory.u8[start + type]` is
an entry of one byte.

| Start | Entry | What it holds |
| --- | --- | --- |
| `0x663888` | 2 bytes | Minerals the unit costs |
| `0x65FD00` | 2 bytes | Gas it costs |
| `0x663408` | 2 bytes | Score for making one |
| `0x663EB8` | 2 bytes | Score for killing one |
| `0x664410` | 1 byte | Room it takes in a transport |
| `0x660988` | 1 byte | Room it has for other units, 8 at most |

An Overlord, a Dropship and a Shuttle have room for 8 already, and the game has no place
to keep a ninth passenger. To fit more in, lower the room each passenger takes, as with
the Goliath above.

### The list of units by address

Some values are addresses themselves. The game keeps a record of 336 bytes for each unit.
The four bytes at `0x628430` are the address of the first record, and each record holds
the address of the next one. The last holds 0. Units inside a transport, a Bunker or a
refinery, and units still in training, are in a second list, which starts at `0x6283EC`.

This gives every Zergling of Player 1 thirty seconds to live, by setting the timer the
game uses for Broodlings:

```ts
const FIRST_UNIT = 0x628430;
// Where each value is in a unit's record:
const NEXT = 0x04, OWNER = 0x4C, TYPE = 0x64, TIME_LEFT = 0x110;

program(async () => {
  while (true) {
    let unit = memory.u32[FIRST_UNIT];
    while (unit != 0) {
      if (memory.u8[unit + OWNER] == P1 && memory.u16[unit + TYPE] == units.ZergZergling) {
        // 0 means no limit yet. 30 seconds of 24 frames:
        if (memory.u16[unit + TIME_LEFT] == 0) memory.u16[unit + TIME_LEFT] = 30 * 24;
      }
      unit = memory.u32[unit + NEXT];
    }
    await sleep(seconds(1));
  }
});
```

For another unit, change `units.ZergZergling` to its type. A group such as `units.Men`
matches nothing here, because a record holds the unit's exact type. A unit whose time runs
out does not count as a death, so `deaths()` does not see it.

Every round has to reach the line that reads `NEXT`. If a `continue` skips it, the loop
stays on the same record and the game freezes.

BWAPI, a library for StarCraft bots, lists the whole [unit
record](https://github.com/bwapi/bwapi/blob/main/bwapi/BWAPI/Source/BW/CUnit.h) and many
[other
addresses](https://github.com/bwapi/bwapi/blob/main/bwapi/BWAPI/Source/BW/Offsets.h) of
1.16.1.

### When an address is wrong

You can use any address, including one that ends the game, and the map still builds. When
the editor knows of a problem, it underlines the line in yellow:

| The editor says | What happens |
| --- | --- |
| *ends the game* | Remastered stops the game with "EUD ERROR". |
| *no effect* | Remastered ignores the write. |
| *not seen in Remastered* | Nobody has tried this address in Remastered. Try it before you rely on it. |
| *this computer's own* | Each player's computer has a different value there, such as the cursor or the camera. You can show it. If it changes anything in the game without going through [`sync()`](#what-only-one-computer-knows) first, the players' games stop matching and players are dropped. |
| *may split the game* | The line writes a [`local`](#what-only-one-computer-knows) value to the game's memory, with the same result. |

The first four appear only when the address is known when the script is built. There is no
such warning for an address the program works out from its variables, such as
`unit + TIME_LEFT` above, or for `memory()` and `setMemory()`. Play the finished map in
Remastered. If the game ends with "EUD ERROR", [Find an EUD
Error…](trigscript.md#troubleshooting) finds the line.

An address known when the script is built is an error if it is not a multiple of the size.
One the program works out is rounded down to a multiple.

**Simulate** knows only the values `stats()` can read, such as what a unit costs. Any
other address reads 0 until the script writes to it, and the list of units is empty. Use
[tests in the game](trigscript.md#tests-in-the-game) for scripts that read anything else.

### With a mod

When the editor draws from a data set other than the game's own (Help ▸ Game Data…), such
as a mod with units of its own, the script's names follow the set. `units.`, `weapons.`,
`upgrades.` and `techs.` list the names the set gives, and `units.` lists every unit type
it names, past the game's 228. A trigger can name any of them.

The names become identifiers the way `scmjs mod header` makes them for a bot, so a map and
a bot made for the same mod call a unit the same thing. Each run of characters other than
letters, digits and `_` becomes one `_`. A name that starts with a digit, or is a C++
keyword, gets a `_` in front. A second unit of the same name gets `_` and its id, and a
name with no letters left is `Unit_` and its id. Cosmonarchy's worker is
`units.Terran_Mason`, and `units["Terran Mason"]` works too. The game's own identifiers,
such as `units.TerranSCV`, are not there while such a set is in use, because the mod may
have another unit at that id. `AnyUnit`, `Men`, `Buildings` and `Factories` stay as they
are. A data set that keeps the game's names, one that changes only pictures or numbers,
leaves every name as it is.

A program follows the data set only as far as unit types go. Its loops over units and its
events take any type the set has, up to its count
(`allUnits({ type: units.Terran_Mason })`, `on.created(…)`), and compare it with each
unit's type as the game keeps it. The rest of a program reads and writes the game's memory
where StarCraft's own data keeps it. `units.Men`, `units.Buildings` and `units.Factories`
in a filter look the type up in the game's table of 228 types, so they are not reliable
for a mod's types past 228. `stats()` reaches the game's 228 unit types, 130 weapons, 61
upgrades and 44 technologies. `defineWeapon()` takes the weapons the set leaves unused, so
there may be room for fewer than fourteen. A unit type the program works out while the
game runs, such as `u.type`, is accepted by an action only when it is below 228. A mod
with plugins of its own can move the game's tables, so these parts work only with the
game's own data. While another set is in use, Problems says so on the first program, and
so does the build in Output. Tests run in the game always run with StarCraft's own data,
and their result says so.

## Combat

A program can act on a hit, do damage in a player's name, and give units weapons the game
does not have. The boss for two players, the last of the [examples of
programs](trigscript.md#examples-of-programs), uses hits and a weapon of its own together.

### Hearing a hit

`on.attacked((u, amount, by) => …)` runs when another player's attack takes hit points or
shields from a unit. `u` is the unit that was hit, `amount` is what it lost, in whole
points rounded up, and `by` is the player who hit it.

```ts
import { program, on, print, units, P1 } from "trigscript";
import { Cooldown, SECOND } from "trigscript/timers";

// At most one warning every ten seconds.
program(async () => {
  const quiet = new Cooldown(10 * SECOND);
  on.attacked({ owner: P1, type: units.TerranCommandCenter }, (u) => {
    if (quiet.use())
      print(`Your base is under attack: ${u.hp} hit points left`, { to: P1 });
  });
});
```

The first argument can be a unit type or a filter, as with the other [events](#events).
`owner`, `type` and `at` are about the unit that was hit, and `by` is the player who hit
it. Here a hero heals with every hit:

```ts
import { on, first, units, P1 } from "trigscript";

// The hero heals by a quarter of the damage dealt.
// Player 1 has no other fighters, so every hit by Player 1 is the hero's.
on.attacked({ by: P1 }, (u, amount) => {
  const hero = first({ owner: P1, type: units.JimRaynorMarine });
  if (hero) hero.heal(amount / 4);
});
```

**What it hears:** weapons, splash, each tick of Psionic Storm and Irradiate, and an
ally's attack as well as an enemy's. The hit that kills a unit comes too, with `u.hp` at
0, before `on.killed` and `on.died` in the same program.

**What it does not hear:**

- healing and regeneration;
- Stim Pack, a building that burns, the ticks of Plague, and EMP;
- the owner's own fire;
- what a script does to a unit, such as `u.damage(5)` or `u.hp = 10`;
- attacks by Players 9 to 12;
- a hit in the very frame the unit comes onto the map;
- a hit whose attacker is already gone, such as a Scourge's, or a Psionic Storm whose High
  Templar has died. If the unit dies of it, `on.killed` does run, with the right player;
- any hit, if a `trigger()` gives the unit its hit points back every frame. A program that
  does the same hides nothing.

**What it cannot do:**

- **It cannot share out one frame's damage.** The handler runs at most once a frame for
  each unit, and `amount` is everything the unit lost in that frame. **When several
  players hit one unit in the same frame, one of them, the last to hit, is given all of
  it.** So a count of how much damage each player did to a boss is not exact.
- **It does not know the attacking unit**, or the weapon. The game does not keep them.
  `by` is a player.
- **It cannot prevent the damage.** The hit is already done, and changing `amount` does
  not change it. The script can heal the unit afterwards, but a unit the hit killed cannot
  be saved.

To act on hits by one kind of unit, look for a unit of that player that is aimed at `u`.
This is close, not certain, as a unit may have turned to another target while its shot was
in the air:

```ts
import { on, unitsOf, units, P8 } from "trigscript";

// Frost towers: a unit hit by a Photon Cannon is slowed for about
// two seconds, and still takes the damage.
on.attacked({ owner: P8 }, (u, amount, by) => {
  for (const tower of unitsOf(by, { type: units.ProtossPhotonCannon })) {
    if (tower.orderTarget == u) {
      u.ensnare = 6;   // counts down by one every 8 frames
      break;
    }
  }
});
```

An `async` handler is started as a task for each hit, up to 16 at a time, or as many as
`{ max: 32 }` after the handler says. A hit that comes while all of them are waiting is
skipped. If the handler has a `print()` with `{ to: by }` in it, that many can wait for
each attacking player, not for all of them together. Each of them has its own copy of the
handler's code, so a long handler with a large `max` makes the map much larger. For an
effect that lasts, it is better to keep the units in a `Map` and go through them in one
loop, as in the burning example below.

A list looked up with `by` (`hits[by] += 1`) needs eight places, for Players 1 to 8.

The first `on.attacked` in a script makes the map about 120 KB larger.

### Damage and kills in a player's name

`u.damage(n)` takes hit points away. Shields, armor and the [damage
table](#damage-types-and-armor) do not count, and it is not an attack, so `on.attacked`
does not hear it. If the unit dies of it, the kill is nobody's, unless you say whose it
is: `u.damage(n, { by: P1 })`. `u.kill({ by: P1 })` does the same for a kill.

The kill then reaches `on.killed`, and the game counts it as that player's kill and as a
death of the owner's. The score does not change. The player can be in a variable. A
player's own unit is nobody's kill.

```ts
import { on, setResources, P1, P8 } from "trigscript";
import { chance } from "trigscript/random";

// One hit in five does triple damage: the hit itself, and
// twice as much again, past any shields.
on.attacked({ owner: P8, by: P1 }, (u, amount, by) => {
  if (chance(20)) u.damage(2 * amount, { by });
});
// The kill is Player 1's, so the bounty is paid for a critical hit too.
on.killed({ owner: P8 }, (u, by) => setResources(by, "add", 10, "ore"));
```

Damage over time works the same way:

```ts
import { program, on, sleep, seconds, P1, P8, type Unit } from "trigscript";

// Whatever Player 1 hits burns for four seconds, 3 points a second.
// A unit that burns to death is Player 1's kill.
program(async () => {
  const burning = new Map<Unit, number>();
  on.attacked({ owner: P8, by: P1 }, (u) => { if (u.hp > 0) burning.set(u, 4); });

  while (true) {
    await sleep(seconds(1));
    for (const [u, left] of burning) {
      u.damage(3, { by: P1 });
      if (left == 1 || u.hp == 0) burning.delete(u); else burning.set(u, left - 1);
    }
  }
});
```

### Weapons of your own

`defineWeapon()` at the top of a file makes a new weapon. It starts as a copy of `from`,
which is a weapon or a unit type that has one, and the other fields change the copy:

```ts
import { program, stats, defineWeapon, units, weapons } from "trigscript";

// A Missile Turret that shells the ground: full damage within 20 pixels,
// half within 40, a quarter within 60.
const mortar = defineWeapon({
  from: weapons.LongboltMissile, damage: 30, cooldown: 40,
  splash: [20, 40, 60],
  damageType: "explosive", projectile: weapons.ArcliteShockCannon,
});

program(() => {
  stats(units.TerranMissileTurret).groundWeapon = mortar;   // air: still its own
});
```

- The fields are the weapon fields of [`stats()`](#the-games-tables-and-memory).
  `cooldown` is in frames, up to 255. `range` is in pixels, 32 to a tile, and the editor
  warns about a number that looks like tiles. `projectile` gives the weapon another
  weapon's shot: how it looks and flies, not what it does. The Mutalisk's Glave Wurm also
  bounces to two more units, for a third and a ninth of the damage.
- Give the weapon to a unit type inside a program, with `groundWeapon`, `airWeapon` or
  both. Units already on the map switch too.
- **A weapon belongs to a unit type**, not to one unit or one player. Every Missile Turret
  on the map now has the mortar, whoever owns it. For two kinds of tower, use two unit
  types.
- **A map has room for 14 weapons of its own.** One more is an error.
- Only a type that attacks can use a weapon. A Supply Depot never fires, and a Spore
  Colony and a Scourge attack air units only, even with a `groundWeapon`. The editor warns
  about these too.
- A Marine, a Mutalisk, a Dragoon and an Arbiter use their `groundWeapon` against air
  units too, so change that one. The editor warns when you change only their `airWeapon`.
- A Vulture, a Firebat and a Siege Tank cannot attack air units, and an `airWeapon` does
  not change that.
- A copy of `weapons.MindControl` or `weapons.Feedback` needs an `effect`, such as
  `effect: "normal"`. Without one it is an error, because their own effect ends the game
  when a unit's weapon does it.
- A program can change the weapon later: `stats(mortar).damage += 5`.
- A Photon Cannon, a Sunken Colony and a Spore Colony cannot turn. Give them a weapon made
  with `defineWeapon()`, not one of the game's weapons that has to be aimed, and do not
  give the same one to a unit that turns. The editor warns about both.

The weapons of the usual towers have these names:

| Tower | Its weapon |
| --- | --- |
| Photon Cannon | `weapons.STSPhotonCannon` against ground, `weapons.STAPhotonCannon` against air |
| Sunken Colony | `weapons.SubterraneanTentacle` |
| Spore Colony | `weapons.SeekerSpores` |
| Missile Turret | `weapons.LongboltMissile` |

### What a hit does

`effect` says what a weapon's hit does:

| `effect` | Damage | Who is hit | Does `on.attacked` hear it? |
| --- | --- | --- | --- |
| `"normal"` | Yes | The target | Yes |
| `"splash"` | Yes | The target and the units around it. Only the owner's own units are spared: allies are hurt | Yes, for each unit |
| `"splashAll"` | Yes | The target and all units around it, the owner's own too | Yes, for each unit that is not the owner's |
| `"ensnare"` | None | The target and the units near it, the owner's own too. They are slowed for 25 seconds | No |
| `"lockdown"` | None | The target. It is stopped for 44 seconds | No |
| `"plague"` | None from the hit. Hit points then go down over time, but it never kills | The target and the units near it, the owner's own too | Not the damage over time. A second hit on the same unit may be heard, with a point or two |

- `splash: [20, 40, 60]` is how far the splash reaches, in pixels: full damage up to the
  first number, half up to the second, a quarter up to the third.
- In `defineWeapon()`, `splash` alone means the effect `"splash"`. In a program, set both:
  `stats(w).effect = "splash"` and `stats(w).splash = [20, 40, 60]`.
- `"ensnare"` and `"plague"` have a reach of their own, and `"lockdown"` hits one unit.
  `splash` changes nothing for these three.
- `"ensnare"`, `"lockdown"` and `"plague"` replace the damage. The editor warns if you set
  `damage` beside one of them. For a weapon that hurts and slows, keep `"normal"` and
  write `u.ensnare` in `on.attacked`, as the frost towers above do.
- A melee attack has no shot, so `effect`, `splash` and `projectile` do nothing for it.
  Use `on.attacked` instead.

### Long range

A weapon with a longer `range` is not enough. An idle unit only attacks what is within its
type's `acquisitionRange`, which is in tiles, so set both:

```ts
const longshot = defineWeapon({ from: units.TerranGhost, range: 9 * 32 });

program(() => {
  stats(units.TerranGhost).groundWeapon = longshot;
  stats(units.TerranGhost).acquisitionRange = 9;
});
```

The player also has to see the target. `sight` is how far the type sees, in tiles, up to
11. A Ghost sees 9 tiles, which is enough here. A Marine sees 7, so a Marine with this
weapon needs `stats(units.TerranMarine).sight = 9` too. The editor warns when one of the
two is too short for the range.

### Upgrades

`bonus` is added to the damage once for each level of the weapon's `upgrade`. A weapon is
the same for every player, but the level of an upgrade is each player's own. That is how
one player's towers get stronger than another's:

```ts
import { program, on, stats, defineWeapon, setResources, print, minerals,
  units, weapons, upgrades } from "trigscript";

// Tower upgrades bought in chat. Each player has their own level:
// only the buyer's towers hit harder.
const LEVEL = upgrades.TerranShipWeapons;   // an upgrade this map does not use otherwise
const bolt = defineWeapon({
  from: weapons.STSPhotonCannon, damage: 12, bonus: 5, upgrade: LEVEL,
});

program(async () => {
  stats(units.ProtossPhotonCannon).groundWeapon = bolt;
  stats(units.ProtossPhotonCannon).airWeapon = bolt;

  on.chat("-up", (p) => {
    if (minerals(p) < 50) {
      print("An upgrade costs 50 minerals", { to: p });
      return;
    }
    setResources(p, "subtract", 50, "ore");
    stats(p).upgrades[LEVEL] += 1;
    const damage = 12 + 5 * stats(p).upgrades[LEVEL];
    print(`Your Cannons now do ${damage} damage`, { to: p });
  });
});
```

[Chat](#chat) works only in a multiplayer game. To try this, host one; you can be alone in
it.

### Damage types and armor

A weapon has a `damageType`, and a unit type has a `size`. `damageTable` says how many
percent of the damage gets through for each pair. The game starts with these:

| | `small` | `medium` | `large` |
| --- | --- | --- | --- |
| `normal` | 100 | 100 | 100 |
| `explosive` | 50 | 75 | 100 |
| `concussive` | 100 | 50 | 25 |
| `ignoreArmor` | 100 | 100 | 100 |

A program can read and change every number, from 0 to 10 000. There is one table for the
whole game.

```ts
import { program, damageTable, stats, weapons } from "trigscript";

// Rock, paper, scissors: percent of the damage that gets through.
program(() => {
  damageTable.normal.small = 200;
  damageTable.normal.medium = 100;
  damageTable.normal.large = 50;

  damageTable.concussive.small = 50;
  damageTable.concussive.medium = 200;
  damageTable.concussive.large = 100;

  damageTable.explosive.small = 100;
  damageTable.explosive.medium = 50;
  damageTable.explosive.large = 200;

  // Marines are now good against large units.
  stats(weapons.GaussRifle).damageType = "explosive";
});
```

- **The numbers are percent.** Half as much again is 150, not 1.5. The editor warns about
  a number that looks like a factor, such as 1.5 or 2.
- **Shields take a hit in full**, whatever the damage type. Armor and the table count only
  for what reaches the hit points.
- **Armor comes off first**, then the percentage is taken. `ignoreArmor` skips the armor.
  It is also the type of Psionic Storm and Irradiate, so changing it changes them.
- **0 percent is not immunity.** A hit that reaches the hit points costs at least half a
  point.
- `stats(units.TerranMarine).size = "large"` moves a unit type to another column. A type
  set to `"independent"` has a column of its own, `damageTable.normal.independent` and so
  on, which starts at 0. No unit of the game uses it.

## Keys, the mouse and chat

**`keyPressed`, `keyHeld`, `clicked`, `mouse` and `chatted` read what the players do.** A
press, a click and a typed line are true on the one frame they arrive, so a program looks
for them in a loop that runs every frame, or listens with `on.key` and `on.chat`:

```ts
program(() => {
  while (true) {
    if (keyPressed(CurrentPlayer, "F8")) createUnit(CurrentPlayer, units.TerranMarine, 1, locations.Base);

    if (clicked(CurrentPlayer, "right")) {
      const at = mouse(CurrentPlayer);                       // map pixels, kept as they are now
      centerLocation(locations.Cursor, at.x, at.y);
      createUnit(CurrentPlayer, units.TerranMarine, 1, locations.Cursor);
    }

    const m = chatted(CurrentPlayer, "-spawn {n} {what:unit}");
    if (m) createUnit(CurrentPlayer, m.what, m.n, locations.Base);

    underMouse(CurrentPlayer, { owner: CurrentPlayer })?.heal(10);
    sleep(frames(1));
  }
}, { owner: AllPlayers });
```

The player is one of `P1` … `P8` or `CurrentPlayer`. In a per-player program,
`CurrentPlayer` reads each player's own keys, mouse and lines. Input reaches every
player's computer at the same time, a few frames after it happens. That delay is the trip
between computers, and it is the same in a game played alone.

### Keys and buttons

- `keyPressed(player, key)` is true once per press, on the frame the press arrives, and
  not while the player is typing a message. `keyHeld(player, key)` is true on every frame
  the key is down.
- Keys are the letters and digits, `"F1"`, `"F7"` … `"F12"`, `"Space"`, `"Enter"`,
  `"Escape"`, `"Tab"`, `"Shift"`, `"Ctrl"`, `"Alt"`, the arrows (`"Left"` …),
  `"Backspace"`, `"Delete"`, `"Insert"`, `"Home"`, `"End"`, `"PageUp"`, `"PageDown"` and
  `"Numpad0"` … `"Numpad9"`. The game reserves F2 to F6 and reports no presses of them, so
  asking for one is an error. A key still does whatever the game normally does with it.
- `clicked(player, "left" | "right" | "middle")` is the same as `keyPressed` for a mouse
  button.
- `on.key("F7", (p) => …)` runs a function each time a player presses the key. For one
  player's presses, add `{ from: P1 }` at the end: `on.key("F7", (p) => …, { from: P1 })`.
  `on.chat` takes it too.

### The mouse and locations

- `mouse(player)` is where the player's cursor is on the map, `x` and `y` in pixels (32 to
  a tile). `const at = mouse(p)` keeps the place.
- `centerLocation(location, x, y)` moves a location there with its size kept, or
  `centerLocation(location, x, y, width, height)`, so that `createUnit` and the other
  actions can happen under the cursor.
- `bounds(location)` is where a location is now: `left`, `top`, `right` and `bottom` in
  pixels, read in the game, so a location that was moved is read where it went. It is
  written one edge at a time:
  `const b = bounds(locations.Pen); b.left += 32; b.right += 32;` slides it a tile to the
  right.
- `underMouse(player, filter?)` is the unit nearest the cursor and no farther than
  `within` pixels from it (48 unless the filter says otherwise), or `null`.

### Chat

`chatted(player, pattern)` is `null`, or what the pattern read out of the line the player
sent. `on.chat("-give {n}", (p, { n }) => …)` runs each time a player sends a line that
fits.

- The pattern's own words are matched exactly, and the whole line has to fit.
- `{n}` reads a whole number, up to 1 048 575.
- `{what:unit}` reads a unit type by its name (`Terran Marine` or `TerranMarine`, or the
  map's custom name). It takes the rest of the line, so it comes last.
- `{kind:ore|gas}` reads one of the listed words, as its place in the list (0, 1, …).
- Unit names and listed words match whatever their capitals. The pattern's own words do
  not: `-SPAWN` does not fit `-spawn`.
- A pattern reads up to three values.
- The values are typed from the pattern: after `m.` the editor offers `n` and `what`, and
  `m.what` is a `UnitType` an action takes at once.

Start a pattern with a word of its own, such as `-spawn`, so ordinary talk is never taken
for it. A single-player game has no chat, so try typed lines in a multiplayer game;
hosting one alone is enough.

### What input takes from the map

Only a program that reads input takes anything from the map for it, and none of it is a
death counter, a switch or a string. It takes:

- one unit-properties slot;
- one unit type the map does not use (the Valkyrie, unless the map uses it);
- the location the build already keeps for orders;
- hidden units of Player 12 at the map's top-left corner, six for each human player and
  six more when the mouse is read.

Outside a program these functions are an error. Simulate presses no keys, so input reads
as nothing there. A [test](trigscript.md#tests) can press them.

### What only one computer knows

`local` holds what only this computer knows: `local.player` (the player at this computer),
`local.camera.x` and `.y` (where its screen is on the map), `local.mouse.x` and `.y` (the
cursor on the screen), `local.selected` and `local.selectionCount`. Three more read the
mouse buttons, the command card and the screen's width:

- `local.mouse.buttons`, which mouse buttons are down now, as bits: 2 the left, 8 the
  right, so `(local.mouse.buttons & 8) != 0` is the right button held.
  `clicked(p, "right")` tells every computer of the same press a few frames later; this
  shows it on the frame it happens, while `local.mouse.x` and `.y` are still where the
  button went down.
- `local.card.buttonSet`, the number of the set of buttons the command card shows. The
  game numbers its sets: a selection of one unit type, alone or several of it, shows that
  type's own set (a Marine's is 0, a Medic's 34); units of several types show 244; 229 is
  the Cancel card a targeting cursor brings up.
- `local.screen.width`, how wide the game would be drawn in Remastered graphics on this
  display, in the game's pixels: 853 at 16:9, 640 at 4:3. It reads the same while Classic
  graphics are on, which always draw 640 wide, so it does not say which graphics are on.

A local value may choose what is shown on this computer. It may not change the game: every
computer would change it differently and the games would fall out of sync, so the editor
refuses it. `await sync(player, value)` sends that player's value to every computer and
gives it back a few frames later, the same everywhere. The value is a whole number from 0
to 1 048 574, and one call sends up to four, read on the same frame:
`const [x, y] = await sync(P1, local.mouse.x, local.mouse.y);`.
`select(P1, local.selected!)` makes this computer's selection the player's selection on
every computer.

```ts
program(async () => {
  let x = 0;
  while (true) {
    if (keyHeld(P1, "D")) x += 4;
    if (local.player == P1) print(`screen at ${local.camera.x}`);
    const cam = await sync(P1, local.camera.x);
    if (cam > x) x = cam;
    await nextFrame();
  }
});
```

## Text

### Texts with values

`displayText` and `print` take a template literal, or texts joined with `+`, with the
program's numbers in it, `name(p)` and `color(p)`:

```ts
program(() => {
  let wave = 3;
  displayText(`${color(P2)}${name(P2)}\x01 has ${minerals(P2)} ore — wave ${wave + 1}`);
  print(`Wave ${wave}`, { to: AllPlayers, position: "center" });
});
```

`name(p)` is the player's name and `color(p)` the colour code of their colour, both filled
in by the game; the ordinary colour codes work as ever. `displayText` shows the text to
the current player. `print(text, { to, position })` shows it to someone else (a player,
`AllPlayers` or a force), or, with `position: "center"`, on the line in the middle of the
screen where the game's own messages appear. That line holds 217 bytes (a letter is 1, a
Korean character 3). A longer text written in the script is an error, and a made one is
cut there, at the end of a character. In the chat area an empty text shows no line at all.
For an empty line, write `print(" ")`. A boolean or a condition of the game in a text is
`true` or `false`, as it is when the text is shown. A player in a text is a number that
counts from 0, so Player 1 is 0: write `${p + 1}`, or `${name(p)}` for a player the script
names. A program's texts never take a string of the map you edit: the build gives them
strings of their own.

### A text is a value

`string` is a type of a program as `number` is. A variable holds one, a function takes and
returns one, a record has one as a field, and there is no length to declare.

```ts
program(() => {
  let wave = 3, left = 12, shown = "";
  let title = wave > 10 ? "Late game" : "Early game";   // texts written in the script
  let line = `Wave ${wave}: ${left} left`;                // a text made in the game
  line += "!";
  if (line != shown) { print(line); shown = line; }
  setMissionObjectives(`${title} - ${line}`);
});
```

The editor keeps a text one of two ways and says which at the end of its line. A variable
that only ever receives texts written in the script (`"Boss"`, `titles[level]` out of a
list the script has) holds the number of a string, and costs what a number does. A text
that is *made* (a template with values in it, `a + b`, a method's result) keeps its
characters in the pool the growing arrays share, and holds up to 1 023 bytes. Past that it
is cut off, and the game says so once in red.

Texts take `+`, `+=`, templates, the comparisons, `if (s)` (not empty), `switch (s)`,
`length`, `s[i]`, `at()`, `charAt()`, `charCodeAt()`, `codePointAt()`, `slice()`,
`substring()`, `indexOf()`, `lastIndexOf()`, `includes()`, `startsWith()`, `endsWith()`,
`padStart()`, `padEnd()`, `repeat()`, `concat()`, `trim()`, `trimStart()`, `trimEnd()`,
`toUpperCase()` and `toLowerCase()` (A to Z only), `replace()` and `replaceAll()` of a
text, `split()` at a text, `parseInt()`, `isNaN()`, `String(n)`, `n.toString()` and
`for (const ch of s)`.

```ts
program(() => {
  let wave = 3;
  const line = ` Wave ${wave}: zerglings, hydras `;
  const parts = line.trim().split(": ");
  print(parts[1].toUpperCase().replaceAll(", ", " + "));       // ZERGLINGS + HYDRAS
  print(`${parseInt("12 ore") + wave} ${line.includes("hydra")} ${"A".charCodeAt(0)}`);   // 15 true 65
});
```

### Characters

A character counts as one, as JavaScript counts it, so `"저글링".length` is 3 and `"저글링"[1]`
is `글`. The one difference is a character past U+FFFF, such as an emoji: a program counts
one where JavaScript counts two, and the game draws a dark square in its place. `s[i]` and
`slice()` walk the text from its start, so over a long text, `for (const ch of s)` is
quicker. That loop runs within the frame and cannot sleep. A loop over the places can,
which is how a text is typed out one character at a time:

```ts
program(() => {
  let wave = 3;
  let line = `Wave ${wave} is here`;
  let typed = "";
  for (let i = 0; i < line.length; i++) { typed += line[i]; print(typed); sleep(frames(2)); }
});
```

The game's font is proportional and a colour code has no width, so `padStart` does not
line columns up.

### Texts outside the chat area

The objectives, a leaderboard's label, a transmission's line and a unit type's name
(`stats(units.TerranMarine).name = …`) take a made text, up to 255 bytes, cut at the end
of a character. The game shows the text as it was when the action ran, so when the text
changes, run the action again. In a per-player program, each player sees their own. Any
other action's text, such as `setNextScenario` or a sound's path, has to be written in the
script.

### Lines of JSX

In a `.tsx` file, `<line>…</line>` is a line of text that may hold the program's values,
`<bar value={hp} max={100} width={10} />` is a bar of squares, and `<cell color={c} />` is
a square of one of the game's text colours, such as `textColors.red`.
`<line color="yellow">` colours a line, and `<span color="red">…</span>` a part of one.
`print` takes a line, and `ui.lines(player, () => …)` keeps the lines in a player's text
area and draws them again when the values in them change. The
[`trigscript/ui`](trigscript-library.md#ui) library builds panels, meters, menus and
dialogs from them.

```tsx
program(async () => {
  let hp = 0;
  ui.lines(P1, () => (
    <line>
      Base <bar value={hp} max={100} width={10} /> {hp}
    </line>
  ));
  while (hp < 100) {
    hp += 25;
    await sleep(seconds(1));
  }
  print(<line>Wave {hp / 25}</line>);
});
```

## Sounds and imported files

### Sounds

`playWav(sound, 0)` plays a sound: one of the game's own files by its path, one of the
map's sounds by its name (`sounds.Name`, from the Sound Editor's list), or a clip the
script makes when it is built. `tone()`, `noise()`, `pluck()`, `fm()` and `silence()` make
clips; `.fade()`, `.filter()`, `.delay()`, `.reverb()` and `.limit()` change them;
`mixdown()` lays clips over one another, and `together()` turns down clips the game will
play at once. `.lufs` says how loud a clip is as a whole, in LUFS, the measure streaming
services use, and `.loudness(lufs)` makes it that loud. A clip shorter than 0.4 seconds
has no LUFS, and `.loudness()` leaves it as it is: use `.gain(0.5)`, which makes it half
as loud. `.duck(key)` turns a clip down while another sounds, to make room for a melody in
what plays under it.

```ts
const beep = tone("A5", 0.1, { wave: "square", volume: 0.3 });
const zap = tone("A3", 0.4, { wave: "saw" }).filter("lowpass", [[0, 300], [0.4, 3000]]).reverb({ decay: 0.3 });

program(() => {
  playWav(beep, 0);
  if (random()) playWav(zap, 0);
  playWav("sound\\glue\\mousedown2.wav", 0);
});
```

The build puts each clip the script plays into the map once, and a `trigger()` and a
transmission can take one too. Which clip plays may follow a variable of the program. The
game plays 32 sounds at once and adds copies up with no limiter, so keep a clip's peak
under 1 where copies overlap. Music played note by note is `trigscript/music`
([Music](trigscript-library.md#music)).

### Files the script imports

**Import Video…** in the Explorer turns a file into one the script can import. It takes a
picture, a sound or a MIDI file as well as a video, and keeps the result in the map with
the script:

- a video becomes a `.video` file (`import film from "./film.video"`): its frames, one
  tile per pixel, each pixel ink or not, for `fog.play` or `fog.light`;
- a picture becomes an `.image` file: its pixels at the size chosen, which `scale`,
  `crop`, `threshold`, `tones` and `halftone` turn into rows for `fog.picture`;
- a sound file becomes a `.sound` file: a clip for `playWav` and the music library;
- a MIDI file becomes a `.notes` file: each track's notes, which `music.midi` plays.

A `.samples` file, a sampled instrument for `music.sampled`, is not made by the editor. It
is made from an SFZ instrument by a tool in the [TrigScript
repository](https://github.com/scm-js/plugin-trigscript) (`scripts/make-samples.mts`). A
whole piano's recordings are far larger than a map can hold; `samples()` makes a smaller
instrument from `.sound` files the script already has
([Music](trigscript-library.md#music)).

All of it is worked out when the script is built, and what reaches the game is what the
script makes of it. `cover(picture, shapes)` gives the brushes of your own shapes that
draw a picture's ink, for a renderer of your own; `fog.picture` is the same with the
game's sight ranges. The [Bad Apple!!](trigscript.md#bad-apple) showcase uses a video this
way.

## Libraries

### The standard library

TrigScript comes with eleven modules written for programs, imported as
`"trigscript/<name>"`. The [TrigScript library](trigscript-library.md) guide has a page
for each, with an example and everything it holds.

| Module | What it is for |
| --- | --- |
| [`trigscript/math`](trigscript-library.md#math) | Easing, distances, angles, and `Vec` |
| [`trigscript/random`](trigscript-library.md#random) | `chance`, `range`, `pick`, `weighted`, `shuffle`, and a seeded `Random` |
| [`trigscript/timers`](trigscript-library.md#timers) | `every`, `after`, `Cooldown`, `Countdown`, `Stopwatch`, and loops spread over frames |
| [`trigscript/signals`](trigscript-library.md#signals) | `Signal`, events of your own |
| [`trigscript/ui`](trigscript-library.md#ui) | Meters, panels, menus and dialogs in the text area |
| [`trigscript/cutscene`](trigscript-library.md#cutscenes) | A camera, units walking to their marks, portraits speaking |
| [`trigscript/fog`](trigscript-library.md#fog) | Pictures and videos drawn in the fog of war |
| [`trigscript/screen`](trigscript-library.md#screen) | A grid of pixels on the map and the minimap |
| [`trigscript/music`](trigscript-library.md#music) | Instruments, patterns and songs |
| [`trigscript/workers`](trigscript-library.md#workers) | New workers rallied to minerals or gas start gathering, and idle workers get a light |
| [`trigscript/spells`](trigscript-library.md#spells) | Medics that cast Restoration on their own. For other spells, see [Casting spells](#casting-spells) |

`fog`, `screen` and `markIdleWorkers()` each take one of the map's first 63 locations that
the map does not use, and `cutscene` takes two, with `reserveLocation(why)`. A script of
your own can call it too: the location is chosen when the script is built, and the reason
shows with the map's requirements.

### Libraries from other plugins

A plugin can provide a library of its own, which a script imports by the library's name:
`import { spawnWave } from "waves"`. The map keeps a copy of each library it imports, so
it still builds where the plugin is missing or at another version. See [Libraries from
other plugins](trigscript-library.md#libraries-from-other-plugins).

## What a program does not have

Outside `program()` the script is all of TypeScript, since it runs in the editor. Inside
one, these cannot become something the game does. Most are refused with a message as you
type:

| Not there | Write instead |
| --- | --- |
| `**` or `Math.pow` by a power that changes while the game runs | Multiply in a loop |
| A fraction in a `u8`, `u16` or `u32`, or a fixed number where only a whole one goes (an index, a count) | `Math.floor`, `Math.round` or `Math.trunc` around it |
| `\|\|=` and `&&=` | `flag = flag \|\| other` |
| A list, a `Map`, a record or an instance with no first value (`let xs: number[];`), and `let n;` with no type | `let xs: number[] = []`, `let n: number;` |
| A second name for an array that changes (`const b = a`) | `a.slice()` for a copy, or one name |
| Changing a list, a `Map` or an object made outside the program | Make it inside, or use `shared()` |
| `wait()` | `await sleep(seconds(1))` |
| `for…in` | `for…of`, or a loop over a list the script knows |
| A player or a location from a variable in a condition or a read (`minerals(p)`) | A `for…of` over the players, with `if (p == leader)` ([Variables in actions](#variables-in-actions)) |
| A text, a record or a unit in `shared()`; `push` to a shared list | A shared number for each field of a record; for a text, its place in a list the script made; a shared list with every place written out |
| `delete` | `r.note = undefined` for an optional field, or a `Map`, which has `delete(key)` |
| `typeof x` or `"key" in x` as a test while the game runs | A variable of one type, or a number kept beside it to `switch` on; for an optional field, `r.note === undefined` |
| A function that calls itself and waits | A loop that waits: `while (n > 0) { …; await sleep(…); n--; }` |
| An `async` function or a generator kept as a value | Call it where it is written, or `start()` it |
| A function that returns a record or `null`, or one of two records | `return foes.find(…)`; the record's place in its list, −1 for none; or make the records instances of a class |
| A list of records inside a record or an instance, when the program changes it (`camp.foes`) | A list with a name of its own, `const foes = [{ hp: 3 }]`; or make the records instances of a class |
| `return c ? a : b` with two instances | `if (c) return a; return b;` |
| A variable that holds a number or a text by turns | Two variables |
| `throw` of something that is not an error; a caught error kept in a variable | `throw new Error(…)` or a class that extends it; copy what you need out of it in the `catch` |
| What `splice` takes out, as a value | Read it first: `xs.slice(start, end)` |
| `flat` and `flatMap`; `map` into units, arrays or instances of a class; `map` of the game's units into texts or records; `find`, `some` or `slice` of an array of texts | `push` in a `for…of` |
| Regular expressions, and `replace` with a function, on a made text | `replace`, `replaceAll` or `split` with a text |
| A `Map` whose values are texts or records, or whose keys are texts other than a union the script knows | The index of a row in an array of records, as the value |
| Methods or getters on an object literal | A class |
| A static block in a class | The static field's value where it is declared |
| A `for` written out more than 256 times | A `while` loop |
| `Math.random()`, `Date`, `JSON`, `setTimeout`, `bigint` | `random(n)`; `elapsed()` or `memory.game.frame`; `trigscript/timers` |
| A local value (`local.*`) that changes the game | `await sync(player, value)` first |
| The unit or the weapon that hit, in `on.attacked`; making a hit do less by changing `amount` | Look for a unit of `by` that is aimed at `u`; heal the unit afterwards ([Hearing a hit](#hearing-a-hit)) |
| `stats()` of a type or a weapon picked while the game runs (`stats(u.type)`) | An `if` for each type, with `stats(units.…)` inside |
| Writing a unit's position or cloak | `u.order()` or `moveUnit()` for the position; for the cloak, nothing ([Units](#units)) |
| Playing on the classic game (1.16.1) | `trigger()` only |
