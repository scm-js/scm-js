/** Deterministic alternatives for one terrain proposal. The ordinary edit, layout
 * and save code evaluates each candidate against the same original map. */
import { createHash } from "node:crypto";
import { z } from "zod";
import { openMapBytes, type OpenedMap } from "../../src/editor/mapFile";
import { pinsOf } from "../../src/editor/pins";
import { mapOutputBytes } from "./exchange";
import { loadMapInput, type Input } from "./files";
import { innerSeed } from "./generate";
import { EDIT_ARGUMENT, prepareEdits, type MapEdit, type TerrainSamples } from "./mapedit";
import { seeded, type BrushPoint } from "./terrain";
import { checkTerrain, geometry, terrainBaseline, type Route, type RouteDrawing } from "./terraincheck";
import { terrainDelta } from "./terrainview";
import { CliError } from "./ui";

export const exploreSchema = z.strictObject({
  attempts: z.number().int().min(2).max(6).optional().describe("Seeded layouts to try, default 4. Keep up to three distinct results."),
  seed: EDIT_ARGUMENT.shape.seed.describe("Base seed for edits without a seed, default 1."),
  bend: z.number().min(0).max(16).optional().describe("Allow extra bends between path points, up to this many tiles. Default 0."),
  heal: z.union([z.boolean(), z.literal("context")]).optional().describe("Blend changed ground unless a heal is already specified. Default true. Use context for local styles and reference maps."),
  crossingTerrain: EDIT_ARGUMENT.shape.terrain
    .describe("Patch blocked ground or a choke with this terrain, widening once if needed. Routes default to a 4-tile corridor radius with repairs."),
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
 * meeting the caller's requirements or keeping the player starts connected.
 * routeLength is reported, not ranked: a longer walk is as often the design as a flaw. */
export function terrainScore(delta: Delta, validation: Validation, missingDecorations = 0) {
  const { before, after, failures } = validation;
  return {
    failures: failures.length,
    blankTiles: Math.max(0, delta.blank.after - delta.blank.before),
    blockedRoutes: after.routes.filter((r) => !r).length,
    blockedStarts: after.blockedStarts.length,
    disconnectedPairs: after.pairs.filter((p) => p.ground === null).length,
    lostExpansions: Math.max(0, before.expansions.length - after.expansions.length),
    cutOffGround: after.regions.cutOff.length,
    newWarnings: after.warnings.filter((w) => !before.warnings.includes(w)).length,
    rankSpread: after.rankSpread ?? 0,
    missingDecorations,
    seams: delta.seams.after,
    changedTiles: delta.tiles,
    routeLength: after.routes.reduce((sum, r) => sum + (r?.distance ?? 0), 0),
  };
}

type Score = ReturnType<typeof terrainScore>;
type Ranked = Exclude<keyof Score, "routeLength">;
const priorities: Ranked[] = [
  "failures", "blankTiles", "blockedRoutes", "blockedStarts", "disconnectedPairs", "lostExpansions",
  "cutOffGround", "newWarnings", "rankSpread", "missingDecorations", "seams", "changedTiles",
];
/** What a crossing repair must improve to be kept: how the map plays, not how it looks. */
const GAMEPLAY = priorities.slice(0, priorities.indexOf("rankSpread") + 1);
/** Name the first decisive difference and any advantage of the lower-ranked choice. */
export function explainRank(better: Score, other: Score) {
  const labels: Record<Ranked, string> = {
    failures: "failed checks", blankTiles: "new blank tiles", blockedRoutes: "blocked routes", blockedStarts: "blocked starts",
    disconnectedPairs: "disconnected start pairs", lostExpansions: "lost expansion sites", cutOffGround: "cut-off ground pockets", newWarnings: "new warnings",
    rankSpread: "opponent distance spread", missingDecorations: "decoration shortfall", seams: "seams", changedTiles: "tiles changed",
  };
  const win = priorities.find((k) => better[k] < other[k]);
  const cost = priorities.find((k) => better[k] > other[k]);
  const show = (k: Ranked) => `${labels[k]} (${+better[k].toFixed(4)} vs ${+other[k].toFixed(4)})`;
  return win ? `Lower ${show(win)} won${cost ? " despite higher " + show(cost) : ""}.` : "Equal scores. The earlier attempt wins.";
}

export function compareScores(a: Score, b: Score, keys: readonly Ranked[] = priorities) {
  for (const key of keys) {
    if (a[key] !== b[key]) return a[key] - b[key];
  }
  return 0;
}

type Crossing = Extract<MapEdit, { op: "paint_terrain" }> & { width: number };

/** Rebuild from the original strokes with one crossing per endpoint pair. Reversing
 * a route or widening it must not lay another path over the same ground. */
export function crossings(drawings: RouteDrawing[], terrain: string | number, pass: number, strokes: Map<string, Crossing[]>) {
  let changed = false;
  for (const { route: { from, to, minWidth }, failed, gaps } of drawings) {
    if (!failed || !gaps.length) continue;
    // Allow room for both isometric edges. Widen a second time only where
    // the first crossing still fails the requested ground check.
    const width = Math.min(128, Math.max(6, Math.ceil(minWidth ?? 0) + 4) + pass * 4);
    const key = [`${from.x},${from.y}`, `${to.x},${to.y}`].sort().join("/");
    const existing = strokes.get(key);
    if (existing && existing[0].width >= width) continue;
    strokes.set(key, existing ? existing.map((edit) => ({ ...edit, width })) :
      gaps.map((points) => ({ op: "paint_terrain", terrain, shape: "path", width, points, roughness: 0, seed: 1 })));
    changed = true;
  }
  return changed ? [...strokes.values()].flat() : [];
}

interface Request {
  /** The immutable file or live snapshot. Compare all steps against this map. */
  input: Input;
  before: OpenedMap;
  base?: { planId: string; doc: OpenedMap; bytes: Uint8Array; modified: boolean; snapshot?: Validation["before"] };
  edits: MapEdit[];
  references?: TerrainSamples;
  starcraft?: string;
  routes: Route[];
  requireConnected: boolean;
  explore?: Explore;
}

export type Candidate = Awaited<ReturnType<typeof evaluate>>;
async function evaluate(request: Request, edits: MapEdit[], baseline?: Validation["before"]) {
  const { before, starcraft, routes, requireConnected, explore, base } = request;
  const input = base ? { ...request.input, bytes: base.bytes } : request.input;
  const doc = await loadMapInput(input);
  const { after, outcome, tileset, units, healing } = await prepareEdits(input, doc, edits, {
    starcraft, terrainPlan: { before: base?.doc ?? before, heal: explore ? explore.heal ?? true : false, references: request.references, routes },
  });
  if (!tileset) throw new CliError("No tileset is loaded for this map.");
  const bytes = outcome.modified ? await mapOutputBytes(after, input.path, null) : input.bytes;
  const proposed = await openMapBytes(bytes, input.name);
  const delta = terrainDelta(before, proposed, tileset);
  const refinement = base ? { basePlanId: base.planId, delta: terrainDelta(base.doc, proposed, tileset) } : undefined;
  const files = { tileset, units, speeds: null };
  const decorations = outcome.edits.flatMap((e) => e.op === "scatter_doodads" && e.decoration ? [e.decoration] : []);
  const shortfall = decorations.reduce((n, d) => n + d.shortfall, 0);
  const validation = explore || decorations.length || delta.gameplayTiles || delta.units || routes.length || requireConnected
    ? checkTerrain(before.scenario, proposed.scenario, files, routes, requireConnected, baseline)
    : null;
  // A child can ask for tighter routes. Recheck its parent once so both
  // pictures in a comparison show the child's requirements.
  if (base && validation) base.snapshot ??= terrainBaseline(base.doc.scenario, files, routes);
  // The ISOM lattice records brush geometry independently of random tile slots
  // and cosmetic healing. Maps without ISOM support doodad edits but no painting.
  const fingerprint = explore ? createHash("sha256").update(proposed.scenario.isom ?? proposed.scenario.editorTiles)
    .update(JSON.stringify(proposed.scenario.doodads))
    .update(pinsOf(proposed.extras, proposed.scenario) ?? new Uint8Array()).digest("hex") : "";
  return {
    bytes, tileset, delta, refinement, stepBefore: base?.snapshot, validation, modified: outcome.modified || !!base?.modified, fingerprint,
    doodadIds: new Set(proposed.scenario.doodads.map((d) => d.doodadId)),
    edits: outcome.edits, decorations, healing, score: validation ? terrainScore(delta, validation, shortfall) : null,
  };
}

export type Alternative = Candidate & { attempt: number; repairs: MapEdit[]; initialFailures: string[] };
export async function terrainAlternatives(request: Request, byteLimit: number) {
  const { explore, before, edits } = request;
  if (explore?.crossingTerrain !== undefined && !request.routes.length) throw new CliError("Give routes to use crossingTerrain.");
  if (explore?.crossingTerrain !== undefined) {
    request = { ...request, routes: request.routes.map((r) => ({ corridor: 4, ...r })) };
  }
  const attempts = explore ? explore.attempts ?? 4 : 1;
  const tried = new Set<string>(), seen = new Map<string, Score>();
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
      const strokes = new Map<string, Crossing[]>();
      for (let pass = 0; pass < 2; pass++) {
        const fixes = crossings(current.validation!.after[geometry], explore.crossingTerrain, pass, strokes);
        if (!fixes.length) break;
        current = await evaluate(request, [...list, ...fixes], baseline);
        // A repair that only looks better is not kept: it repaints ground the caller did not ask for.
        if (compareScores(current.score!, best.score!, GAMEPLAY) < 0) { best = current; repairs = fixes; }
      }
    }
    if (explore) {
      const previous = seen.get(best.fingerprint);
      if (previous) {
        duplicates++;
        if (compareScores(previous, best.score!) <= 0) continue;
        const index = choices.findIndex((c) => c.fingerprint === best.fingerprint);
        if (index >= 0) choices.splice(index, 1);
      }
      seen.set(best.fingerprint, best.score!);
    }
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
