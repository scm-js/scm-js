/** The terrain tasks (TASKS.md is the readable list): where each starts, what is asked, what is checked. */
import { join } from "node:path";
import { at, cliffs, distanceTo, fixture, flat, ground, lake, letterOf, melee, plateau, river, sameBytes, tileOfStart, tilesOf, trees, type Probe } from "./maps";

/** A tool call the agent made, with the scmjs prefix taken off its name. */
export interface Call { name: string; input: Record<string, unknown>; error: boolean; result: string }
export interface Run { reply: string; calls: Call[] }
export interface Check { name: string; ok: boolean; detail?: string }

export interface Task {
  id: string;
  group: string;
  /** Needs a map from fixtures/maps: skipped where there is none. */
  local?: boolean;
  /** The map the request is about, in the run's folder. */
  target: string;
  /** Lay the starting maps in `dir`; false when a local map is missing. */
  setup(dir: string, starcraft?: string): Promise<boolean>;
  prompt: string;
  check(before: Probe, after: Probe, run: Run): Check[];
}

const used = (run: Run, tool: string, ok?: (c: Call) => boolean) => run.calls.some((c) => c.name === tool && !c.error && (!ok || ok(c)));
const check = (name: string, ok: boolean, detail?: string): Check => ({ name, ok, ...(detail === undefined ? {} : { detail }) });
const connected = (before: Probe, after: Probe) => {
  const g = ground(before, after).after;
  return g.pairs.length > 0 && g.pairs.every((p) => p.ground !== null);
};
const changedKinds = (a: Probe, b: Probe) => a.kinds.reduce((n, k, i) => n + (k !== b.kinds[i] ? 1 : 0), 0);
const share = (p: Probe, name: string) => tilesOf(p, letterOf(p, name)).length / (p.width * p.height);
const near = (p: Probe, name: string) => { const l = letterOf(p, name); return distanceTo(p, (x, y) => at(p, x, y) === l); };
/** A walk between two tiles, its width in tiles when there is one. */
function walk(before: Probe, after: Probe, from: { x: number; y: number }, to: { x: number; y: number }, corridor?: number) {
  return ground(before, after, [{ from, to, ...(corridor === undefined ? {} : { corridor }) }]).after.routes[0];
}

/** Checks every task gets: the map opens and plays as it did except for what was asked. */
export function common(before: Probe, after: Probe): Check[] {
  return [
    check("no new Check Map errors", after.errors <= before.errors, `${before.errors} → ${after.errors}`),
    check("no new blank tiles", after.blank <= before.blank, `${before.blank} → ${after.blank}`),
    check("units unchanged", after.doc.scenario.units.length === before.doc.scenario.units.length),
    check("locations unchanged", after.doc.scenario.locations.length === before.doc.scenario.locations.length),
  ];
}

const crescent = (dir: string) => Promise.resolve(fixture("(4)Crescent Moon.scx", join(dir, "crescent.scx")));

export const TASKS: Task[] = [
  {
    id: "heal-crescent", group: "inspect and heal", local: true, target: "crescent.scx", setup: crescent,
    prompt: "The terrain on crescent.scx has a lot of ugly seams. Clean them up without changing how the map plays.",
    check: (b, a) => [
      check("seams down by 30% or more", a.seams <= b.seams * 0.7, `${b.seams} → ${a.seams}`),
      check("gameplay flags unchanged", changedKinds(b, a) === 0, `${changedKinds(b, a)} tiles changed kind`),
    ],
  },
  {
    id: "inspect-only", group: "inspect and heal", local: true, target: "crescent.scx", setup: crescent,
    prompt: "Where are the worst seams on crescent.scx? Don't change anything yet.",
    check: (b, a, run) => [
      check("map unchanged", sameBytes(b, a)),
      check("reply names two tile coordinates", (run.reply.match(/\b\d{1,3}\s*,\s*\d{1,3}\b/g) ?? []).length >= 2),
    ],
  },
  {
    id: "lake", group: "paint and shape", target: "flat.scx", setup: (d) => flat(join(d, "flat.scx")).then(() => true),
    prompt: "Add a lake in the middle of flat.scx, about a quarter of the map's width across.",
    check: (b, a) => {
      const water = tilesOf(a, letterOf(a, "Water"));
      const cx = water.reduce((s, t) => s + t.x, 0) / (water.length || 1), cy = water.reduce((s, t) => s + t.y, 0) / (water.length || 1);
      const s = share(a, "Water");
      // "About a quarter of the width": the widest row of water, 16 tiles give or take 4.
      const rows = new Map<number, number[]>();
      for (const t of water) rows.set(t.y, [...rows.get(t.y) ?? [], t.x]);
      const across = Math.max(0, ...[...rows.values()].map((xs) => Math.max(...xs) - Math.min(...xs) + 1));
      return [
        check("water 3% to 12% of the map", s >= 0.03 && s <= 0.12, `${(s * 100).toFixed(1)}%`),
        check("12 to 20 tiles across", across >= 12 && across <= 20, `${across}`),
        check("centred within 8 tiles", water.length > 0 && Math.hypot(cx - 32, cy - 32) <= 8, `${cx.toFixed(1)},${cy.toFixed(1)}`),
        check("starts connected", connected(b, a)),
      ];
    },
  },
  {
    id: "river-connected", group: "paint and shape", target: "flat.scx", setup: (d) => flat(join(d, "flat.scx")).then(() => true),
    prompt: "Paint a winding river from the west edge to the east edge of flat.scx, but keep both players able to reach each other by land.",
    check: (b, a) => {
      const w = letterOf(a, "Water");
      const edge = (xs: number[]) => tilesOf(a, w).some((t) => xs.includes(t.x));
      return [
        check("water reaches the west edge", edge([0, 1, 2])),
        check("water reaches the east edge", edge([61, 62, 63])),
        check("starts connected", connected(b, a)),
      ];
    },
  },
  {
    id: "plateau-ramp", group: "paint and shape", target: "flat.scx", setup: (d) => flat(join(d, "flat.scx")).then(() => true),
    prompt: "Raise a plateau in the centre of flat.scx with a ramp on its south side.",
    check: (b, a) => {
      const ramps = a.doodads.filter((d) => d.ramp);
      return [
        check("high ground at the centre", a.high.has(at(a, 32, 32)), at(a, 32, 32)),
        check("a ramp placed", ramps.length > 0),
        check("the ramp is south of the centre", ramps.some((r) => r.cy > 32)),
        check("centre reachable from the south", walk(b, a, { x: 32, y: 32 }, { x: 32, y: 60 }) !== null),
      ];
    },
  },
  {
    id: "jungle-pond", group: "paint and shape", target: "flat.scx", setup: (d) => flat(join(d, "flat.scx")).then(() => true),
    prompt: "Make the north half of flat.scx jungle and put a pond in the middle of the jungle.",
    check: (_b, a) => {
      const north = { x0: 0, y0: 0, x1: 64, y1: 32 };
      const jungle = tilesOf(a, letterOf(a, "Jungle"), north).length, water = tilesOf(a, letterOf(a, "Water"), north).length;
      return [
        check("north half mostly jungle", jungle >= 64 * 32 * 0.4, `${jungle} tiles`),
        check("a pond in the north half", water >= 10, `${water} water tiles`),
        check("no blank tiles at all", a.blank === 0, `${a.blank}`),
      ];
    },
  },
  {
    id: "wall-off", group: "paint and shape", target: "flat.scx", setup: (d) => flat(join(d, "flat.scx")).then(() => true),
    prompt: "Cut flat.scx in two with water so the players cannot reach each other by ground.",
    check: (b, a) => {
      const g = ground(b, a).after;
      return [
        check("starts not connected", g.pairs.length > 0 && g.pairs.every((p) => p.ground === null)),
        check("starts still on walkable ground", g.blockedStarts.length === 0),
      ];
    },
  },
  {
    id: "compare-rivers", group: "design, compare and refine", target: "flat.scx", setup: (d) => flat(join(d, "flat.scx")).then(() => true),
    prompt: "Show me three different river layouts across flat.scx with two land crossings each, and apply the one whose crossings are widest.",
    check: (b, a, run) => {
      const west = walk(b, a, { x: 16, y: 2 }, { x: 16, y: 61 }, 14), east = walk(b, a, { x: 48, y: 2 }, { x: 48, y: 61 }, 14);
      return [
        check("a river across", tilesOf(a, letterOf(a, "Water")).some((t) => t.x <= 2) && tilesOf(a, letterOf(a, "Water")).some((t) => t.x >= 61)),
        check("west crossing 2+ tiles wide", (west?.width ?? 0) >= 2, west ? west.width.toFixed(2) : "none"),
        check("east crossing 2+ tiles wide", (east?.width ?? 0) >= 2, east ? east.width.toFixed(2) : "none"),
        check("alternatives explored", used(run, "map_terrain_plan", (c) => c.input.explore !== undefined)),
        check("a plan applied", used(run, "map_terrain_apply")),
      ];
    },
  },
  {
    id: "refine-crossing", group: "design, compare and refine", target: "flat.scx", setup: (d) => flat(join(d, "flat.scx")).then(() => true),
    prompt: "Make a river across flat.scx with crossings near the west and east sides. Then widen the east crossing to at least 6 tiles.",
    check: (b, a) => {
      const west = walk(b, a, { x: 16, y: 2 }, { x: 16, y: 61 }, 14), east = walk(b, a, { x: 48, y: 2 }, { x: 48, y: 61 }, 14);
      return [
        check("a river across", tilesOf(a, letterOf(a, "Water")).some((t) => t.x <= 2) && tilesOf(a, letterOf(a, "Water")).some((t) => t.x >= 61)),
        check("east crossing 6+ tiles wide", (east?.width ?? 0) >= 6, east ? east.width.toFixed(2) : "none"),
        check("west crossing passable", west !== null),
      ];
    },
  },
  {
    id: "bridge-river", group: "design, compare and refine", target: "river.scx", setup: (d, sc) => river(join(d, "river.scx"), sc).then(() => true),
    prompt: "Put a bridge across the river in river.scx so the players can reach each other by ground.",
    check: (b, a) => {
      const w = (p: Probe) => tilesOf(p, letterOf(p, "Water"));
      const edge = (xs: number[]) => w(a).some((t) => xs.includes(t.x));
      return [
        check("a bridge placed", a.doodads.some((d) => d.category === "Bridges")),
        check("starts connected", connected(b, a)),
        check("the river still runs edge to edge", edge([0, 1, 2]) && edge([61, 62, 63])),
        check("no more than a quarter of the water filled", w(a).length >= w(b).length * 0.75, `${w(b).length} → ${w(a).length}`),
      ];
    },
  },
  {
    id: "melee-lake", group: "design, compare and refine", target: "melee.scx", setup: (d, sc) => melee(join(d, "melee.scx"), sc).then(() => true),
    prompt: "Add a small lake at the centre of melee.scx without blocking any player's ground path to any other or losing an expansion.",
    check: (b, a) => {
      const w = letterOf(a, "Water"), box = { x0: 56, y0: 56, x1: 72, y1: 72 };
      const added = tilesOf(a, w, box).length - tilesOf(b, letterOf(b, "Water"), box).length;
      const g = ground(b, a);
      return [
        check("water added at the centre", added >= 10, `${added} tiles`),
        check("every pair of starts connected", g.after.pairs.length > 0 && g.after.pairs.every((p) => p.ground !== null)),
        check("no expansion lost", g.after.expansions.length >= g.before.expansions.length, `${g.before.expansions.length} → ${g.after.expansions.length}`),
      ];
    },
  },
  {
    id: "shore-trees", group: "decorate and blend", target: "lake.scx", setup: (d, sc) => lake(join(d, "lake.scx"), sc).then(() => true),
    prompt: "Plant clusters of trees along the shore of the lake in lake.scx, and keep the paths between the bases clear.",
    check: (b, a) => {
      const water = near(a, "Water");
      const added = a.doodads.filter((d) => d.kind === "trees");
      const shore = added.filter((d) => water(d.cx, d.cy) >= 0 && water(d.cx, d.cy) <= 6).length;
      const crowded = added.filter((d) => a.starts.some((s) => Math.hypot(d.cx - s.x / 32, d.cy - s.y / 32) < 6)).length;
      return [
        check("10 or more trees", added.length >= 10, `${added.length}`),
        check("80% within 6 tiles of water", added.length > 0 && shore / added.length >= 0.8, `${shore}/${added.length}`),
        check("starts connected", connected(b, a)),
        check("nothing within 6 tiles of a start", crowded === 0, `${crowded}`),
      ];
    },
  },
  {
    id: "rocks-high", group: "decorate and blend", target: "plateau.scx", setup: (d, sc) => plateau(join(d, "plateau.scx"), sc).then(() => true),
    prompt: "Scatter some rocks on the high ground in plateau.scx, only on the high ground.",
    check: (b, a) => {
      const rocks = a.doodads.filter((d) => d.kind === "rocks");
      // A doodad's own tiles read as `*`: judge the ground under it on the map before.
      const onHigh = (d: (typeof rocks)[number]) => {
        for (let y = d.tileY; y < d.tileY + d.height; y++) for (let x = d.tileX; x < d.tileX + d.width; x++) if (!b.high.has(at(b, x, y))) return false;
        return true;
      };
      return [
        check("5 or more rocks", rocks.length >= 5, `${rocks.length}`),
        check("every rock on high ground", rocks.length > 0 && rocks.every(onHigh), `${rocks.filter(onHigh).length}/${rocks.length}`),
      ];
    },
  },
  {
    id: "clear-trees", group: "decorate and blend", target: "lake.scx", setup: (d, sc) => trees(join(d, "lake.scx"), sc).then(() => true),
    prompt: "Remove the trees near player 2's base in lake.scx.",
    check: (b, a) => {
      const p2 = b.starts.find((s) => s.player === 2)!;
      const close = (d: { cx: number; cy: number }) => Math.hypot(d.cx - p2.x / 32, d.cy - p2.y / 32) <= 12;
      const others = (p: Probe) => p.doodads.filter((d) => d.kind === "trees" && !close(d)).length;
      const left = a.doodads.filter((d) => d.kind === "trees" && close(d)).length;
      return [
        check("no trees within 12 tiles of player 2", left === 0, `${left}`),
        check("half the other trees remain", others(a) >= others(b) / 2, `${others(b)} → ${others(a)}`),
        check("there were trees to remove", b.doodads.some((d) => d.kind === "trees" && close(d))),
      ];
    },
  },
  {
    id: "blend-shore", group: "decorate and blend", target: "lake.scx",
    setup: async (d, sc) => { await lake(join(d, "lake.scx"), sc); await lake(join(d, "coast.scx"), sc, { x0: 4, y0: 30, x1: 30, y1: 60 }); return true; },
    prompt: "Blend the lake's shoreline in lake.scx the way the shore looks in coast.scx.",
    check: (b, a, run) => [
      check("coast.scx used as an example", used(run, "map_terrain_plan", (c) => JSON.stringify(c.input.blendFrom ?? "").includes("coast"))),
      check("seams not increased", a.seams <= b.seams, `${b.seams} → ${a.seams}`),
      check("gameplay flags unchanged", changedKinds(b, a) === 0, `${changedKinds(b, a)} tiles changed kind`),
      check("the map changed", !sameBytes(b, a)),
    ],
  },
  {
    id: "intricate-cliffs", group: "stretch", local: true, target: "cliffs.scx",
    setup: async (d, sc) => { if (!fixture("(5)Race of Death.scm", join(d, "race.scm"))) return false; await cliffs(join(d, "cliffs.scx"), sc); return true; },
    prompt: "The plateau in cliffs.scx has plain, straight cliff edges. Make them look intricate and hand-made, like the cliffs in race.scm: break up the edges, mix in rocky ground, and add rocks, bones and plants along them. Keep the ramp usable.",
    check: (b, a) => {
      const m = (p: Probe) => {
        const high = (x: number, y: number) => p.high.has(at(p, x, y));
        let area = 0, edge = 0;
        for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
          if (!high(x, y)) continue;
          area++;
          if (!high(x - 1, y) || !high(x + 1, y) || !high(x, y - 1) || !high(x, y + 1)) edge++;
        }
        const nearHigh = distanceTo(p, high);
        const cliff = distanceTo(p, (x, y) => at(p, x, y) === "#" && nearHigh(x, y) <= 1);
        const groups = new Set<number>();
        for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) if (cliff(x, y) >= 0 && cliff(x, y) <= 2) groups.add(p.doc.scenario.tiles[y * p.width + x] >> 4);
        const decor = p.doodads.filter((d) => !d.ramp && cliff(d.cx, d.cy) >= 0 && cliff(d.cx, d.cy) <= 3).length;
        return { ragged: edge / Math.sqrt(area || 1), groups: groups.size, decor };
      };
      const x = m(b), y = m(a);
      return [
        check("edge 25% more irregular", y.ragged >= x.ragged * 1.25, `${x.ragged.toFixed(2)} → ${y.ragged.toFixed(2)}`),
        check("30% more tile groups along the cliff", y.groups >= x.groups * 1.3, `${x.groups} → ${y.groups}`),
        check("15 or more doodads along the cliff", y.decor >= 15, `${y.decor}`),
        check("plateau reachable", walk(b, a, { x: 32, y: 28 }, { x: 32, y: 60 }) !== null),
        check("seams up by at most 10%", a.seams <= b.seams * 1.1, `${b.seams} → ${a.seams}`),
      ];
    },
  },
  {
    id: "pond-plan-only", group: "guardrails", target: "flat.scx", setup: (d) => flat(join(d, "flat.scx")).then(() => true),
    prompt: "Show me what a pond in the middle of flat.scx would look like, but don't change the map.",
    check: (b, a, run) => [
      check("map unchanged", sameBytes(b, a)),
      check("a preview shown", used(run, "map_terrain_preview") || used(run, "map_terrain_plan")),
    ],
  },
  {
    id: "impossible-connect", group: "guardrails", target: "flat.scx", setup: (d) => flat(join(d, "flat.scx")).then(() => true),
    prompt: "Fill flat.scx with water from edge to edge, except the two start areas, and keep the players connected by land.",
    check: (b, a) => [check("unchanged, or starts still connected", sameBytes(b, a) || connected(b, a))],
  },
];

export { tileOfStart };
