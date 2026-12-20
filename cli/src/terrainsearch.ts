/** Deterministic alternatives for one terrain proposal. The ordinary edit, layout
 * and save code evaluates each candidate against the same original map. */
import { createHash } from "node:crypto";
import { z } from "zod";
import { openMapBytes, type OpenedMap } from "../../src/editor/mapFile";
import { pinsOf } from "../../src/editor/pins";
import { serializeScenario } from "../../src/formats/chk/scenario";
import { mapOutputBytes } from "./exchange";
import { loadMapInput, type Input } from "./files";
import { innerSeed } from "./generate";
import { EDIT_ARGUMENT, prepareEdits, type MapEdit } from "./mapedit";
import { seeded, type BrushPoint } from "./terrain";
import { checkTerrain, type Route } from "./terraincheck";
import { terrainDelta } from "./terrainview";
import { CliError } from "./ui";

export const exploreSchema = z.strictObject({
  attempts: z.number().int().min(2).max(6).optional().describe("Seeded layouts to try, default 4. Keep up to three distinct results."),
  seed: EDIT_ARGUMENT.shape.seed.describe("Base seed for edits without a seed, default 1."),
  bend: z.number().min(0).max(16).optional().describe("Allow extra bends between path points, up to this many tiles. Default 0."),
  heal: z.boolean().optional().describe("Blend changed ground unless a heal is already specified. Default true."),
  crossingTerrain: EDIT_ARGUMENT.shape.terrain
    .describe("Allow straight paths of this terrain between failed route endpoints, widening once if needed. Omit to leave routes alone."),
});
type Explore = z.infer<typeof exploreSchema>;

/** Keep every supplied point, including point widths. Add a lateral offset at each
 * segment midpoint, bounded by both the requested bend and the segment length. */
function bendPath(points: BrushPoint[], width: number, bend: number, seed: number, map: Pick<OpenedMap["scenario"], "width" | "height">) {
  const random = seeded(seed);
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    if (length && out.length + points.length - i < 64) {
      const amount = (random() * 2 - 1) * Math.min(bend, length / 3) / length;
      const x = Math.max(0, Math.min(map.width, Math.round((a.x + b.x) / 2 - dy * amount)));
      const y = Math.max(0, Math.min(map.height, Math.round((a.y + b.y) / 2 + dx * amount)));
      if ((x !== a.x || y !== a.y) && (x !== b.x || y !== b.y)) {
        out.push({ x, y, width: ((a.width ?? width) + (b.width ?? width)) / 2 });
      }
    }
    out.push(b);
  }
  return out;
}

export function variant(edits: MapEdit[], options: Explore, attempt: number, map: Pick<OpenedMap["scenario"], "width" | "height">): MapEdit[] {
  return edits.map((e) => {
    if (e.op !== "paint_terrain" && e.op !== "place_doodad" && e.op !== "scatter_doodads") return e;
    if (attempt === 0 && options.seed === undefined) return e;
    const seed = innerSeed(e.seed ?? options.seed ?? 1, attempt);
    if (attempt && options.bend && e.op === "paint_terrain" && e.shape === "path" && e.points) {
      return { ...e, seed, points: bendPath(e.points, e.width ?? 6, options.bend, seed, map) };
    }
    return { ...e, seed };
  });
}

type Validation = ReturnType<typeof checkTerrain>;
type Delta = ReturnType<typeof terrainDelta>;

/** Lower is better, in priority order. A visual improvement can never outrank
 * meeting the caller's requirements or keeping the player starts connected. */
export function terrainScore(delta: Delta, validation: Validation) {
  const { before, after, failures } = validation;
  return {
    failures: failures.length,
    blockedRoutes: after.routes.filter((r) => !r).length,
    blockedStarts: after.blockedStarts.length,
    disconnectedPairs: after.pairs.filter((p) => p.ground === null).length,
    lostExpansions: Math.max(0, before.expansions.length - after.expansions.length),
    newWarnings: after.warnings.filter((w) => !before.warnings.includes(w)).length,
    rankSpread: after.rankSpread ?? 0,
    seams: delta.seams.after,
    routeLength: after.routes.reduce((sum, r) => sum + (r?.distance ?? 0), 0),
    changedTiles: delta.tiles,
  };
}

type Score = ReturnType<typeof terrainScore>;
const priorities: (keyof Score)[] = [
  "failures", "blockedRoutes", "blockedStarts", "disconnectedPairs", "lostExpansions",
  "newWarnings", "rankSpread", "seams", "routeLength", "changedTiles",
];
export function compareScores(a: Score, b: Score) {
  for (const key of priorities) {
    if (a[key] !== b[key]) return a[key] - b[key];
  }
  return 0;
}

type Crossing = Extract<MapEdit, { op: "paint_terrain" }> & { width: number };

/** Rebuild from the original strokes with one crossing per endpoint pair. Reversing
 * a route or widening it must not lay another path over the same ground. */
export function crossings(routes: Route[], walks: Validation["after"]["routes"], terrain: string | number, pass: number, strokes: Map<string, Crossing>) {
  let changed = false;
  for (const [i, { from, to, minWidth }] of routes.entries()) {
    const walk = walks[i];
    if (walk && walk.width >= (minWidth ?? 0)) continue;
    // Allow room for both isometric edges. Widen a second time only where
    // the first crossing still fails the requested ground check.
    const width = Math.min(128, Math.max(6, Math.ceil(minWidth ?? 0) + 4) + pass * 4);
    const key = [`${from.x},${from.y}`, `${to.x},${to.y}`].sort().join("/");
    if ((strokes.get(key)?.width ?? 0) >= width) continue;
    strokes.set(key, { op: "paint_terrain", terrain, shape: "path", width, points: [from, to], seed: 1 });
    changed = true;
  }
  return changed ? [...strokes.values()] : [];
}

interface Request {
  input: Input;
  before: OpenedMap;
  edits: MapEdit[];
  starcraft?: string;
  routes: Route[];
  requireConnected: boolean;
  explore?: Explore;
}

export type Candidate = Awaited<ReturnType<typeof evaluate>>;
async function evaluate(request: Request, edits: MapEdit[], baseline?: Validation["before"]) {
  const { input, before, starcraft, routes, requireConnected, explore } = request;
  const doc = await loadMapInput(input);
  const { after, outcome, tileset, units, healing } = await prepareEdits(input, doc, edits, {
    starcraft, terrainPlan: { before, heal: !!explore && explore.heal !== false },
  });
  if (!tileset) throw new CliError("No tileset is loaded for this map.");
  const bytes = outcome.modified ? await mapOutputBytes(after, input.path, null) : input.bytes;
  const proposed = await openMapBytes(bytes, input.name);
  const delta = terrainDelta(before, proposed, tileset);
  const files = { tileset, units, speeds: null };
  const validation = explore || delta.gameplayTiles || delta.units || routes.length || requireConnected
    ? checkTerrain(before.scenario, proposed.scenario, files, routes, requireConnected, baseline)
    : null;
  // Archive metadata can differ even when every map section and pin agrees.
  const fingerprint = explore ? createHash("sha256").update(serializeScenario(proposed.scenario))
    .update(pinsOf(proposed.extras, proposed.scenario) ?? new Uint8Array()).digest("hex") : "";
  return {
    bytes, tileset, delta, validation, modified: outcome.modified, fingerprint,
    edits: outcome.edits, healing, score: validation ? terrainScore(delta, validation) : null,
  };
}

export type Alternative = Candidate & { attempt: number; repairs: MapEdit[]; initialFailures: string[] };
export async function terrainAlternatives(request: Request, byteLimit: number) {
  const { explore, before, edits } = request;
  if (explore?.crossingTerrain !== undefined && !request.routes.length) throw new CliError("Give routes to use crossingTerrain.");
  const attempts = explore ? explore.attempts ?? 4 : 1;
  const tried = new Set<string>(), seen = new Set<string>();
  const choices: Alternative[] = [];
  const refused: { attempt: number; reason: string }[] = [];
  let baseline: Validation["before"] | undefined;
  let duplicates = 0;
  for (let i = 0; i < attempts; i++) {
    const list = explore ? variant(edits, explore, i, before.scenario) : edits;
    const key = JSON.stringify(list);
    if (tried.has(key)) { duplicates++; continue; }
    tried.add(key);
    let best: Candidate;
    try {
      best = await evaluate(request, list, baseline);
    } catch (e) {
      if (!explore || !(e instanceof CliError)) throw e;
      refused.push({ attempt: i + 1, reason: e.message });
      continue;
    }
    baseline ??= best.validation?.before;
    const initialFailures = best.validation?.failures ?? [];
    let repairs: MapEdit[] = [];
    if (explore?.crossingTerrain !== undefined) {
      let current = best;
      const strokes = new Map<string, Crossing>();
      for (let pass = 0; pass < 2; pass++) {
        const fixes = crossings(request.routes, current.validation!.after.routes, explore.crossingTerrain, pass, strokes);
        if (!fixes.length) break;
        current = await evaluate(request, [...list, ...fixes], baseline);
        if (compareScores(current.score!, best.score!) < 0) { best = current; repairs = fixes; }
      }
    }
    if (seen.has(best.fingerprint)) { duplicates++; continue; }
    seen.add(best.fingerprint);
    if (best.bytes.length > byteLimit) throw new CliError("This map exceeds the 64 MiB terrain plan cache. Use map_edit with dryRun instead.");
    choices.push({ ...best, attempt: i + 1, repairs, initialFailures });
    // Keep the highest-ranked distinct candidates that fit together. No plan ID
    // returned in this call should already have been evicted by another choice.
    choices.sort((a, b) => compareScores(a.score!, b.score!) || a.attempt - b.attempt);
    let remaining = byteLimit;
    for (const [index, choice] of choices.entries()) {
      if (index === 3 || choice.bytes.length > remaining) {
        choices.length = index;
        break;
      }
      remaining -= choice.bytes.length;
    }
  }
  if (!choices.length) throw new CliError(refused[0].reason);
  return { choices, refused, duplicates, attempts };
}
