/** Ground checks for proposed edits. Use map analyze's walking model throughout. */
import type { Scenario } from "../../src/formats/chk/scenario";
import { analyzeLayout, tileOf, walkingGrid, type LayoutFiles, type TilePoint } from "./analyze";
import { startPlaces } from "./balance";
import { t } from "./i18n";
import { TILE } from "./objects";
import { CliError } from "./ui";
import { CELLS_PER_TILE, distancesFrom, narrowestOn, pathTo, stepsToPx } from "./walk";

type Grid = ReturnType<typeof walkingGrid>;
export interface Route { from: TilePoint; to: TilePoint; minWidth?: number; corridor?: number }
export type Span = [TilePoint, TilePoint];
// Keep minitile paths for previewing the exact checks, out of the MCP JSON report.
export const geometry = Symbol("route geometry");
export interface RouteDrawing { route: Route; path: number[]; gaps: Span[]; choke?: TilePoint; failed: boolean }
/** Why a route has no walk: an end on unwalkable ground, a walk only outside its corridor, or none at all. */
export type RouteBlock = { reason: "start" | "end"; at: TilePoint } | { reason: "corridor"; corridor: number; outside: number } | { reason: "noPath" };

export function checkEndpoints(scn: Scenario, { from, to }: Route) {
  if ([from, to].some((p) => p.x < 0 || p.x >= scn.width || p.y < 0 || p.y >= scn.height)) {
    throw new CliError(t("Both route endpoints must be tiles on the map."));
  }
  if (from.x === to.x && from.y === to.y) throw new CliError(t("Choose two different tiles for the route."));
}

/** Closest passable minitile to the tile centre, never across a cliff on another tile. */
function endpoint({ ground: { w, h }, passable }: Grid, p: TilePoint): number {
  const n = CELLS_PER_TILE;
  if (p.x < 0 || p.x * n >= w || p.y < 0 || p.y * n >= h) return -1;
  let best = -1, score = Infinity;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const at = (p.y * n + y) * w + p.x * n + x;
    const distance = (x + 0.5 - n / 2) ** 2 + (y + 0.5 - n / 2) ** 2;
    if (passable[at] && distance < score) { best = at; score = distance; }
  }
  return best;
}

/** Constrain the unit centre to a capsule round the requested crossing. The
 * physical width still comes from the surrounding map, including outside the capsule. */
function corridorCells(grid: Grid, { from, to, corridor }: Route) {
  if (corridor === undefined) return grid.passable;
  const { w, h } = grid.ground, n = CELLS_PER_TILE;
  const dx = to.x - from.x, dy = to.y - from.y, length2 = dx * dx + dy * dy;
  const cells = new Uint8Array(w * h);
  const x0 = Math.max(0, Math.floor((Math.min(from.x, to.x) - corridor) * n));
  const x1 = Math.min(w, Math.ceil((Math.max(from.x, to.x) + corridor + 1) * n));
  const y0 = Math.max(0, Math.floor((Math.min(from.y, to.y) - corridor) * n));
  const y1 = Math.min(h, Math.ceil((Math.max(from.y, to.y) + corridor + 1) * n));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const a = (x + 0.5) / n - from.x - 0.5, b = (y + 0.5) / n - from.y - 0.5;
    const t = Math.max(0, Math.min(1, (a * dx + b * dy) / length2));
    if ((a - dx * t) ** 2 + (b - dy * t) ** 2 <= corridor ** 2) cells[y * w + x] = grid.passable[y * w + x];
  }
  return cells;
}

export function routeLine({ from, to }: Route) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  const point = (i: number) => ({ x: Math.round(from.x + dx * i / steps), y: Math.round(from.y + dy * i / steps) });
  return { dx, dy, steps, point };
}

/** Find the separate stretches of obstructing ground along a requested line.
 * Buildings and resources cannot be cleared with a terrain stroke. */
function obstructions(grid: Grid, { from, to }: Route, choke?: TilePoint): Span[] {
  const { dx, dy, steps, point } = routeLine({ from, to });
  const spans: Span[] = [];
  let start = -1;
  for (let i = 0; i <= steps + 1; i++) {
    const p = point(i);
    const at = (p.y * CELLS_PER_TILE + 1) * grid.ground.w + p.x * CELLS_PER_TILE + 1;
    if (i <= steps && !grid.passable[at] && !grid.ground.blocked[at]) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      spans.push([point(Math.max(0, start - 1)), point(Math.min(steps, i))]);
      start = -1;
    }
  }
  if (choke && !spans.length) {
    const i = Math.round(steps * ((choke.x - from.x) * dx + (choke.y - from.y) * dy) / (dx * dx + dy * dy));
    spans.push([point(Math.max(0, Math.min(steps - 1, i - 1))), point(Math.min(steps, Math.max(1, i + 1)))]);
  }
  return spans;
}

/** Width is measured along the shortest route, including the requested endpoints. */
export function measureRoute(grid: Grid, route: Route, trace?: number[]) {
  const { ground: { w, h }, open } = grid;
  const passable = corridorCells(grid, route);
  const area = { ...grid, passable };
  const from = endpoint(area, route.from), to = endpoint(area, route.to);
  if (from < 0 || to < 0) return null;
  const distances = distancesFrom(passable, w, h, from);
  if (distances[to] < 0) return null;
  const path = pathTo(distances, passable, w, h, to);
  if (trace) for (const cell of path) trace.push(cell);
  const choke = narrowestOn(path, open, w, h, 0)!;
  return { distance: stepsToPx(distances[to]) / TILE, width: choke.width / CELLS_PER_TILE, at: tileOf(choke.cell, w) };
}

/** Explain a failed walk. Only called for a route that has none. */
function routeBlock(grid: Grid, route: Route): RouteBlock {
  for (const [reason, at] of [["start", route.from], ["end", route.to]] as const) {
    if (endpoint(grid, at) < 0) return { reason, at };
  }
  if (route.corridor !== undefined) {
    const outside = measureRoute(grid, { ...route, corridor: undefined });
    if (outside) return { reason: "corridor", corridor: route.corridor, outside: outside.distance };
  }
  return { reason: "noPath" };
}

/** A blocked route in a few words, for the report lines. */
export function blockedText(block: RouteBlock | null | undefined): string {
  switch (block?.reason) {
    case "start": case "end": return `blocked, ${block.reason} tile ${block.at.x},${block.at.y} not walkable`;
    case "corridor": return `no walk within ${block.corridor} tiles of the line (${block.outside.toFixed(1)} outside it)`;
    default: return "blocked, no ground path";
  }
}

function blockedFailure(i: number, block: RouteBlock | null | undefined): string {
  switch (block?.reason) {
    case "start": case "end": return `Route ${i} is blocked: its ${block.reason} tile ${block.at.x},${block.at.y} has no walkable ground.`;
    case "corridor": return `Route ${i} is blocked: no walk stays within ${block.corridor} tiles of the line. The shortest walk outside it is ${block.outside.toFixed(1)} tiles.`;
    default: return `Route ${i} is blocked: no ground path joins its ends.`;
  }
}

/** Ground pockets this small are cosmetic: a split counts once a piece reaches four tiles. */
const POCKET_TILES = 4;
// Region labels of the original map, kept out of the JSON report. Only a baseline has them.
const labelsOf = new WeakMap<object, Int32Array>();

/** Diagonals cannot cross a blocked corner, so four neighbours suffice for connectivity.
 * With the original's labels, name the pieces of once-joined ground the edit cut off. */
function regions({ passable, ground: { w } }: Grid, original?: Int32Array) {
  const labels = new Int32Array(passable.length).fill(-1);
  const queue = new Int32Array(passable.length);
  const largest: { at: TilePoint; tiles: number }[] = [];
  const pieces = new Map<number, { at: TilePoint; tiles: number }[]>();
  let count = 0, end = 0;
  const visit = (at: number) => {
    if (passable[at] && labels[at] < 0) { labels[at] = count; queue[end++] = at; }
  };
  for (let start = 0; start < passable.length; start++) {
    if (!passable[start] || labels[start] >= 0) continue;
    end = 0;
    visit(start);
    let origin = -1;
    for (let i = 0; i < end; i++) {
      const at = queue[i];
      if (origin < 0 && original) origin = original[at];
      if (at % w) visit(at - 1);
      if (at % w !== w - 1) visit(at + 1);
      if (at >= w) visit(at - w);
      if (at + w < passable.length) visit(at + w);
    }
    count++;
    const tiles = end / (CELLS_PER_TILE ** 2);
    if (largest.length < 8 || tiles > largest[7].tiles) {
      largest.push({ at: tileOf(start, w), tiles });
      largest.sort((a, b) => b.tiles - a.tiles);
      if (largest.length > 8) largest.pop();
    }
    if (origin >= 0 && tiles >= POCKET_TILES) pieces.set(origin, [...pieces.get(origin) ?? [], { at: tileOf(start, w), tiles }]);
  }
  // Every piece of one original region but its largest is ground the edit cut off.
  const cutOff = [...pieces.values()].flatMap((list) => list.sort((a, b) => b.tiles - a.tiles).slice(1)).sort((a, b) => b.tiles - a.tiles);
  const result = { count, largest, cutOff };
  if (!original) labelsOf.set(result, labels);
  return result;
}

/** Both decoration reservations and the final checks trace the same walks. */
export function terrainWalks(scn: Scenario, files: LayoutFiles, routes: Route[], starts = startPlaces({ scenario: scn })) {
  const grid = walkingGrid(scn, files);
  const players = new Set(starts.map((s) => s.player));
  const layout = starts.length >= 2 && players.size === starts.length ? analyzeLayout(scn, files, grid) : null;
  const drawings: RouteDrawing[] = [];
  const blocks: (RouteBlock | null)[] = [];
  const walks = routes.map((route) => {
    const path: number[] = [];
    const walk = measureRoute(grid, route, path);
    const failed = !walk || walk.width < (route.minWidth ?? 0);
    drawings.push({ route, path, failed, choke: walk?.at, gaps: failed ? obstructions(grid, route, walk?.at) : [] });
    blocks.push(walk ? null : routeBlock(grid, route));
    return walk;
  });
  return { grid, layout, starts, drawings, walks, blocks };
}

function snapshot(scn: Scenario, files: LayoutFiles, routes: Route[], original?: { regions: object }) {
  const { grid, layout, starts, drawings, walks, blocks } = terrainWalks(scn, files, routes);
  return {
    [geometry]: drawings,
    regions: regions(grid, original && labelsOf.get(original.regions)),
    routes: walks,
    blocked: blocks,
    starts: layout?.starts.map(({ player, tile, level, natural, wayOut }) => ({ player, tile, level, natural, wayOut })) ?? [],
    pairs: layout?.pairs.map(({ a, b, ground, narrowest }) => ({ a, b, ground, narrowest })) ?? [],
    expansions: layout?.bases.filter((b) => b.mainOf === null && b.hall !== null) ?? [],
    rankSpread: layout?.rankSpread?.spread ?? null,
    warnings: layout?.verdicts.filter((v) => v.level === "warn").map((v) => v.text) ?? [],
    blockedStarts: starts.filter((p) => endpoint(grid, { x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) }) < 0).map((p) => p.player),
  };
}

/** Share one unmodified map analysis across all alternatives and repair attempts. */
export function terrainBaseline(before: Scenario, files: LayoutFiles, routes: Route[]) {
  for (const r of routes) checkEndpoints(before, r);
  return snapshot(before, files, routes);
}

/** Reports are advisory unless the caller supplied requirements. Failed plans remain previewable. */
export function checkTerrain(before: Scenario, after: Scenario, files: LayoutFiles, routes: Route[], requireConnected: boolean, baseline?: ReturnType<typeof terrainBaseline>) {
  const a = baseline ?? terrainBaseline(before, files, routes), b = snapshot(after, files, routes, a);
  const failures: string[] = [];
  if (requireConnected) {
    if (!b.pairs.length) failures.push("Need at least two starts with distinct players.");
    if (b.blockedStarts.length) failures.push(`Blocked starts ${b.blockedStarts.join(", ")}.`);
    for (const p of b.pairs) if (p.ground === null) failures.push(`No ground path between players ${p.a} and ${p.b}.`);
  }
  for (const [i, r] of routes.entries()) {
    const result = b.routes[i];
    if (!result) failures.push(blockedFailure(i + 1, b.blocked[i]));
    else if (r.minWidth !== undefined && result.width < r.minWidth) failures.push(`Route ${i + 1} narrows to ${result.width.toFixed(2)} tiles. Required width is ${r.minWidth}.`);
  }
  return { before: a, after: b, routes, requireConnected, failures, unitData: files.units !== null };
}
