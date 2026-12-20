/** Ground checks for proposed edits. Use map analyze's walking model throughout. */
import type { Scenario } from "../../src/formats/chk/scenario";
import { analyzeLayout, walkingGrid, type LayoutFiles, type TilePoint } from "./analyze";
import { startPlaces } from "./balance";
import { t } from "./i18n";
import { TILE } from "./objects";
import { CliError } from "./ui";
import { CELLS_PER_TILE, distancesFrom, narrowestOn, pathTo, stepsToPx } from "./walk";

type Grid = ReturnType<typeof walkingGrid>;
export interface Route { from: TilePoint; to: TilePoint; minWidth?: number }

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

const tileAt = (cell: number, w: number) => ({ x: Math.floor((cell % w) / CELLS_PER_TILE), y: Math.floor(cell / w / CELLS_PER_TILE) });

/** Width is measured along the shortest route, including the requested endpoints. */
export function measureRoute(grid: Grid, route: Route) {
  const { ground: { w, h }, passable, open } = grid;
  const from = endpoint(grid, route.from), to = endpoint(grid, route.to);
  if (from < 0 || to < 0) return null;
  const distances = distancesFrom(passable, w, h, from);
  if (distances[to] < 0) return null;
  const path = pathTo(distances, passable, w, h, to);
  const choke = narrowestOn(path, open, w, h, 0)!;
  return { distance: stepsToPx(distances[to]) / TILE, width: choke.width / CELLS_PER_TILE, at: tileAt(choke.cell, w) };
}

/** Diagonals cannot cross a blocked corner, so four neighbours suffice for connectivity. */
function regions({ passable, ground: { w } }: Grid) {
  const remaining = passable.slice();
  const queue = new Int32Array(remaining.length);
  const largest: { at: TilePoint; tiles: number }[] = [];
  let count = 0, end = 0;
  const visit = (at: number) => {
    if (remaining[at]) { remaining[at] = 0; queue[end++] = at; }
  };
  for (let start = 0; start < remaining.length; start++) {
    if (!remaining[start]) continue;
    count++;
    end = 0;
    visit(start);
    for (let i = 0; i < end; i++) {
      const at = queue[i];
      if (at % w) visit(at - 1);
      if (at % w !== w - 1) visit(at + 1);
      visit(at - w);
      visit(at + w);
    }
    const tiles = end / (CELLS_PER_TILE ** 2);
    if (largest.length < 8 || tiles > largest[7].tiles) {
      largest.push({ at: tileAt(start, w), tiles });
      largest.sort((a, b) => b.tiles - a.tiles);
      if (largest.length > 8) largest.pop();
    }
  }
  return { count, largest };
}

function snapshot(scn: Scenario, files: LayoutFiles, routes: Route[]) {
  const grid = walkingGrid(scn, files);
  const starts = startPlaces({ scenario: scn });
  const players = new Set(starts.map((s) => s.player));
  const layout = starts.length >= 2 && players.size === starts.length ? analyzeLayout(scn, files, grid) : null;
  return {
    regions: regions(grid),
    routes: routes.map((r) => measureRoute(grid, r)),
    starts: layout?.starts.map(({ player, tile, level, natural, wayOut }) => ({ player, tile, level, natural, wayOut })) ?? [],
    pairs: layout?.pairs.map(({ a, b, ground, narrowest }) => ({ a, b, ground, narrowest })) ?? [],
    expansions: layout?.bases.filter((b) => b.mainOf === null && b.hall !== null) ?? [],
    rankSpread: layout?.rankSpread?.spread ?? null,
    warnings: layout?.verdicts.filter((v) => v.level === "warn").map((v) => v.text) ?? [],
    blockedStarts: starts.filter((p) => endpoint(grid, { x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) }) < 0).map((p) => p.player),
  };
}

/** Share one unmodified map analysis across all alternatives and repair attempts. */
function terrainBaseline(before: Scenario, files: LayoutFiles, routes: Route[]) {
  for (const r of routes) checkEndpoints(before, r);
  return snapshot(before, files, routes);
}

/** Reports are advisory unless the caller supplied requirements. Failed plans remain previewable. */
export function checkTerrain(before: Scenario, after: Scenario, files: LayoutFiles, routes: Route[], requireConnected: boolean, baseline?: ReturnType<typeof terrainBaseline>) {
  const a = baseline ?? terrainBaseline(before, files, routes), b = snapshot(after, files, routes);
  const failures: string[] = [];
  if (requireConnected) {
    if (!b.pairs.length) failures.push("Need at least two starts with distinct players.");
    if (b.blockedStarts.length) failures.push(`Blocked starts ${b.blockedStarts.join(", ")}.`);
    for (const p of b.pairs) if (p.ground === null) failures.push(`No ground path between players ${p.a} and ${p.b}.`);
  }
  for (const [i, r] of routes.entries()) {
    const result = b.routes[i];
    if (!result) failures.push(`Route ${i + 1} is blocked.`);
    else if (r.minWidth !== undefined && result.width < r.minWidth) failures.push(`Route ${i + 1} narrows to ${result.width.toFixed(2)} tiles. Required width is ${r.minWidth}.`);
  }
  return { before: a, after: b, routes, requireConnected, failures, unitData: files.units !== null };
}
