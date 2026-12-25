/** Terrain proposals live in one MCP server. Preview reads the serialized result, apply writes those very bytes. */
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { z } from "zod";
import { tilesetIndex } from "../../src/formats/chk/scenario";
import { isomReport } from "../../src/editor/isom";
import { openMapBytes } from "../../src/editor/mapFile";
import { formatOf } from "../../src/editor/save";
import type { Tileset } from "../../src/formats/tileset/decode";
import { outputFormat, type Written } from "./exchange";
import { loadMapInput, openMap, readInput, writeError } from "./files";
import { linkedWrite, linkFor, LinkError } from "./link";
import { blendLine, blendMapFiles, BLEND_ROWS, listBlends, MADE_OF, openBlendSources, WALK } from "./blends";
import { EDIT_ARGUMENT, EDIT_ROWS, editLine, parseEdits, TERRAIN_OPS, tilePoint, type BlendSource } from "./mapedit";
import { ok, path, starcraftArg, tool, written, type Reg } from "./mcpkit";
import { doodadArt, type DoodadArt } from "./doodadart";
import { openHost } from "./run";
import { needTileset } from "./terrain";
import { blockedText, geometry, type Route } from "./terraincheck";
import { explainRank, exploreSchema, terrainAlternatives, type Candidate } from "./terrainsearch";
import { comparisonPicture, LEGEND, OVERLAYS, PLAN_OVERLAYS, terrainView, viewRect } from "./terrainview";
import { encodePng } from "./png";
import { CliError } from "./ui";
import { isWebAddress } from "./weblink";

const viewArgs = {
  ...EDIT_ARGUMENT.pick({ tiles: true, rect: true, location: true }).shape,
  overlay: z.enum(OVERLAYS).optional().describe("one diagnostic layer over the terrain"),
  scale: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(8), z.literal(16), z.literal(32)]).optional().describe("pixels per tile, up to 1024 pixels per side. Automatic up to 32 by default"),
  limit: z.number().int().min(1).max(50).optional().describe("worst seams to list, 12 by default"),
};
const planOverlay = z.enum(PLAN_OVERLAYS).optional().describe("Choose routes to show checked walks, failed endpoints and bottlenecks.");
const terrainEdit = EDIT_ARGUMENT.pick({
  tiles: true, rect: true, location: true, strategy: true, on: true, handLaid: true, terrain: true, shape: true, cover: true,
  points: true, width: true, curve: true, roughness: true,
  grain: true, seed: true, symmetry: true, doodad: true, tileX: true, tileY: true, within: true, force: true,
  count: true, density: true, decoration: true, indices: true,
  blend: true, from: true, whole: true, pin: true,
}).extend({
  op: z.enum(TERRAIN_OPS),
  // Only remove_doodads filters here: map_edit's unit, sprite and player filters would be dead weight.
  where: z.strictObject({ doodad: EDIT_ARGUMENT.shape.where.unwrap().shape.doodad, tiles: EDIT_ARGUMENT.shape.tiles }).optional()
    .describe("remove_doodads: those matching all of these, in place of indices"),
});

const PLAN_MS = 15 * 60_000;
const MAX_BYTES = 64 * 1024 * 1024;
const planId = z.string().min(1).describe("the planId returned by map_terrain_plan on this server");
const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const image = (png: Uint8Array) => ({ type: "image" as const, mimeType: "image/png", data: Buffer.from(png).toString("base64") });

interface Plan {
  file: string;
  source: string;
  revision?: number;
  expires: number;
  bytes: Uint8Array;
  format: string;
  tileset: Tileset;
  art?: DoodadArt;
  delta: Candidate["delta"];
  validation: Candidate["validation"];
  modified: boolean;
  starcraft?: string;
  refinement?: Candidate["refinement"];
  stepBefore?: Candidate["stepBefore"];
  applying?: boolean;
}

/** Preserve the selected plan's checks, even if it failed them. A later
 * request may tighten a width or add routes without silently dropping a check. */
function inheritRoutes(inherited: Route[], additions: Route[]) {
  const result = inherited.map((r) => ({ ...r }));
  for (const r of additions) {
    const old = result.find((p) => p.from.x === r.from.x && p.from.y === r.from.y &&
      p.to.x === r.to.x && p.to.y === r.to.y && (r.corridor === undefined || p.corridor === r.corridor));
    if (!old) result.push(r);
    else if ((r.minWidth ?? 0) > (old.minWidth ?? 0)) old.minWidth = r.minWidth;
  }
  if (result.length > 8) throw new CliError("Refining this plan would exceed eight routes including inherited checks.");
  return result;
}

function stale(): never {
  throw new CliError("The map or its editor link changed since this terrain plan was made. Run map_terrain_plan again.");
}

function summary(d: Plan["delta"]): string {
  const blank = d.blank.after !== d.blank.before ? ` Blank tiles ${d.blank.before} → ${d.blank.after}.` : "";
  return `${d.tiles} tiles and ${d.pins} pins changed. Visible seams ${d.seams.before} → ${d.seams.after}. Gameplay flags changed on ${d.gameplayTiles} tiles, walkability on ${d.walkabilityMinitiles} minitiles.${blank} Net changes to units ${d.units}, doodads ${d.doodads}, sprites ${d.sprites}.`;
}

/** Blank tiles draw black in the game. No proposal that adds them is written. */
function blankTiles(d: Plan["delta"]): string | null {
  const added = d.blank.after - d.blank.before;
  return added > 0 ? `The plan leaves ${added} more blank tiles, where the tileset has no tile for the join. Change the stroke (move or widen it, or paint the ground between first) and plan again.` : null;
}

function checks(v: Plan["validation"]): string[] {
  if (!v) return [];
  const { before, after } = v;
  const blocked = (snap: typeof after) => snap.pairs.filter((p) => p.ground === null).length;
  const lines = [
    `Small-unit ground regions ${before.regions.count} → ${after.regions.count}. Disconnected start pairs ${blocked(before)} → ${blocked(after)}. Expansion sites ${before.expansions.length} → ${after.expansions.length}.`,
  ];
  const { cutOff } = after.regions;
  if (cutOff.length) {
    const where = cutOff.slice(0, 4).map((p) => `${p.at.x},${p.at.y} (${p.tiles} tiles)`).join(", ");
    lines.push(`The edit cuts off ${cutOff.length} ${cutOff.length === 1 ? "pocket" : "pockets"} of once-joined ground: ${where}${cutOff.length > 4 ? ", …" : ""}. Units there can no longer walk to the rest.`);
  }
  if (!v.unitData) lines.push("No unit tables. Building footprints may be missing.");
  if (after.blockedStarts.length) lines.push(`Blocked start tiles for players ${after.blockedStarts.join(", ")}.`);
  for (const [i, r] of after.routes.entries()) {
    const old = before.routes[i];
    lines.push(`Route ${i + 1} in tiles ${old ? old.distance.toFixed(1) : blockedText(before.blocked[i])} → ${r ? r.distance.toFixed(1) + ", narrowest " + r.width.toFixed(2) + " at " + r.at.x + "," + r.at.y : blockedText(after.blocked[i])}.`);
  }
  lines.push(...after.warnings.filter((w) => !before.warnings.includes(w)).slice(0, 5));
  if (v.failures.length) lines.push("Preview only. " + v.failures.join(" "));
  return lines;
}

/** No asynchronous work between checking the disk copy and replacing it. An explicit output is always a new file. */
async function applyPlan(plan: Plan, file: string, out?: string): Promise<Written | null> {
  if (out !== undefined) {
    if (formatOf(out) !== plan.format || isWebAddress(out)) throw new CliError(`Use a new .${plan.format} file for out, or omit out to apply in place.`);
    if (await linkFor(out)) throw new CliError("The output is already linked to the editor. Choose a new file.");
  }
  if (plan.revision !== undefined) {
    const current = await readInput(file);
    if (current.liveRevision !== plan.revision || digest(current.bytes) !== plan.source) stale();
    if (out === undefined) {
      if (!plan.modified) return null;
      if (!await linkedWrite(file, plan.bytes, plan.revision)) stale();
      return { path: file, bytes: plan.bytes.length, live: true };
    }
  } else {
    if (await linkFor(file) || digest(readFileSync(file)) !== plan.source) stale();
    if (!plan.modified && out === undefined) return null;
  }
  const target = out ?? file;
  try {
    if (out !== undefined) mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, plan.bytes, { flag: out === undefined ? "w" : "wx" });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") throw new CliError("The output file already exists. Choose a new file.");
    throw writeError(target, e);
  }
  return { path: target, bytes: plan.bytes.length };
}

export function addTerrainTools(reg: Reg): void {
  // Oldest use first. Looking a plan up moves it to the end, so the plan being refined outlives idle ones.
  const plans = new Map<string, Plan>();
  /** Evict the least recently used plans, never one in keep: the parent of
   * this call and the choices it has already stored. */
  function remember(plan: Plan, keep: ReadonlySet<string>) {
    let size = plan.bytes.length;
    for (const [id, p] of plans) {
      if (p.expires <= Date.now() && !keep.has(id)) plans.delete(id);
      else size += p.bytes.length;
    }
    for (const [id, p] of plans) {
      if (plans.size < 8 && size <= MAX_BYTES) break;
      if (keep.has(id)) continue;
      plans.delete(id);
      size -= p.bytes.length;
    }
    const id = randomUUID();
    plans.set(id, plan);
    return id;
  }
  function lookup(id: string, file: string): Plan {
    const plan = plans.get(id);
    if (!plan || plan.expires <= Date.now()) {
      plans.delete(id);
      throw new CliError("Unknown, expired or already applied terrain plan. Run map_terrain_plan again.");
    }
    if (isWebAddress(file) || resolve(file) !== plan.file) throw new CliError("This plan belongs to another map. Use its original path.");
    plans.delete(id);
    plans.set(id, plan);
    return plan;
  }

  reg("map_terrain_inspect", {
    title: "Inspect terrain and find visible seams",
    description: "A cropped terrain PNG with visible seams marked by default. Choose tiles, rect (pixels), location or the whole map. Use editor_state's marked area as tiles for a selection. Lists the worst joins with coordinates, tile IDs, names, height, walkability out of 16 and buildability. For areas up to 64 tiles, the data includes every cell. Includes pins, suspected hand-laid tiles and a map-wide ISOM report. Needs tileset data from the linked editor or StarCraft.",
    inputSchema: { path, ...viewArgs, starcraft: starcraftArg },
    annotations: { readOnlyHint: true },
  }, tool(async ({ path: file, starcraft, overlay = "seams", scale, limit, ...area }) => {
    const { doc } = await openMap(file);
    const rect = viewRect(doc, area);
    await needTileset(doc, starcraft);
    const host = openHost(doc, "inspect terrain");
    try {
      const ts = host.api.tileset.raw()!.tileset;
      const art = await doodadArt(host.api, doc.scenario.doodads.map((d) => d.doodadId));
      const { report, png } = terrainView(doc, ts, rect, overlay, scale, limit, undefined, art);
      const isom = isomReport(doc.scenario, ts);
      const result = ok([
        `Area ${rect.x0},${rect.y0} to ${rect.x1},${rect.y1} at ${report.scale} px per tile. ${report.tiles} tiles, ${report.seams} visible seams, ${report.pinned} pinned, ${report.handLaid ?? "unknown"} likely hand-laid. ${report.legend}.`,
        !isom ? "No usable ISOM." : isom.stale ? "The map's ISOM is stale. Check hand-laid areas before painting." : "ISOM present.",
        ...report.worst.map((s) => `${s.from.x},${s.from.y} ${s.side} · ${s.from.label} (${s.from.id}) / ${s.to.label} (${s.to.id}) · step ${s.step}`),
      ], { ...report, isom, tileset: host.api.tileset.name() });
      result.content.push(image(png));
      return result;
    } finally { host.dispose(); }
  }));

  reg("map_terrain_blends", {
    title: "List hand-made terrain to reuse",
    description: "Blends are terrain mappers lay by hand that no brush makes: rock outcrops, sunken pits, ruins, custom cliffs and ramps. Lists those in the maps or folders of maps given with a numbered picture, those that sit cleanly on plain ground first. Each row: id, size in tiles, what it is made of, unwalkable tiles, the plain ground it sits on best with how many of its joins show there, and its map. Paint that ground where it goes, then lay it with stamp_blend {blend: id, tileX, tileY} in map_terrain_plan or map_edit, with its map in blendFrom. Many joins showing means a piece of something larger; cut names sides sliced straight in its own map, which show on open ground: prefer cut [], or hide that side against a cliff or the map edge. fields are hand-laid areas too large for one blend: look at one with map_terrain_inspect on that map, then take part with stamp_blend {from, tiles, whole}. Needs tileset data.",
    inputSchema: {
      paths: z.array(z.string().min(1)).min(1).max(16).describe("maps to look in, or folders of maps"),
      path: path.optional().describe("the map being edited: only blends of its tileset are listed"),
      maxCols: z.number().int().min(1).max(256).optional().describe("widest blend to list, in tiles"),
      maxRows: z.number().int().min(1).max(256).optional().describe("tallest blend to list, in tiles"),
      minCells: z.number().int().min(1).optional().describe("fewest tiles a blend lays"),
      walk: z.enum(WALK).optional().describe("open: nothing of it blocks a walk. blocked: half or more does"),
      made: z.enum(MADE_OF).optional().describe("doodads: doodad tiles laid as ground, often one whole doodad. terrain: cliff and ground pieces. mixed: both"),
      offset: z.number().int().min(0).optional().describe(`blends to skip: a page is ${BLEND_ROWS}`),
      starcraft: starcraftArg,
    },
    annotations: { readOnlyHint: true },
  }, tool(async ({ paths, path: target, starcraft, ...filter }) => {
    if (paths.some(isWebAddress)) throw new CliError("Use local maps to look for blends.");
    const tileset = target ? tilesetIndex((await openMap(target)).doc.scenario) : undefined;
    const r = await listBlends(await openBlendSources(blendMapFiles(paths)), { ...filter, tileset, starcraft, picture: true });
    const { picture, ...data } = r;
    const fields = r.maps.flatMap((m) => m.fields.map((f) => `${m.name} · tiles ${f.x},${f.y},${f.x + f.cols},${f.y + f.rows} · ${f.cells} hand-laid tiles`));
    const result = ok([
      `${r.tileset}: ${r.total} blends in ${r.maps.length} maps${r.skipped.length ? `, ${r.skipped.length} maps of other tilesets left out` : ""}. Showing ${r.rows.length ? `${r.offset + 1} to ${r.offset + r.rows.length}` : "none"}${picture ? `, drawn at ${picture.scale} px per tile; dark squares are not part of a blend` : ""}.`,
      ...r.rows.map(blendLine),
      ...(fields.length ? ["Hand-laid areas too large for one blend:", ...fields.slice(0, 12)] : []),
    ], data);
    if (picture) result.content.push(image(encodePng(picture.pixels, picture.width, picture.height)));
    return result;
  }));

  reg("map_terrain_plan", {
    title: "Propose terrain edits without writing",
    description: "Propose map_edit's terrain and doodad edits, with its fields, without writing. Each edit has its own area, the whole map by default. stamp_blend lays a hand-made piece from a blendFrom map (map_terrain_blends lists them). For shoreline scenery use scatter_doodads with decoration {near: 'Water'}; decoration spares pins, starts, bases and walks. Changes that affect play report ground access, why a route is blocked, ground cut off and map_analyze warnings. Failed requirements or new blank tiles allow preview only. explore varies seeds, can bend paths and heals changed ground, returning up to three distinct ranked results side by side, each with a planId. Preview or apply on this server within 15 minutes (8 plans, 64 MiB). Needs tileset data.",
    inputSchema: {
      path, edits: z.array(terrainEdit).min(1), starcraft: starcraftArg,
      blendFrom: z.array(z.string().min(1)).min(1).max(8).optional().describe("Local maps of the same tileset, or folders of maps: stamp_blend takes its blends from them, and they guide contextual healing (strategy context or explore.heal context)."),
      basePlanId: planId.optional().describe("Continue from this specific preview. Supply only new edits. Keep its routes, connected starts requirement and pins."),
      explore: exploreSchema.extend({ overlay: planOverlay }).optional(),
      requireConnected: z.boolean().optional().describe("Require two or more player starts, all reachable by ground."),
      routes: z.array(z.strictObject({ from: tilePoint, to: tilePoint, minWidth: z.number().positive().max(256).optional(),
        corridor: z.number().min(1).max(256).optional().describe("Max distance in tiles from the direct segment. Use separate corridors for distinct crossings. Defaults to 4 with crossingTerrain, otherwise unrestricted.") })).max(8).optional()
        .describe("Required small-unit walks between tiles. Optional minimum width in tiles along the shortest walk, including endpoints."),
    },
    annotations: { readOnlyHint: true },
  }, tool(async ({ path: file, edits, starcraft, basePlanId, blendFrom, explore, routes = [], requireConnected = false }) => {
    if (isWebAddress(file)) throw new CliError("Use a local map or one linked to the editor for terrain proposals.");
    const list = parseEdits(edits);
    const { input, doc } = await openMap(file);
    const source = digest(input.bytes);
    const parent = basePlanId ? lookup(basePlanId, file) : undefined;
    if (parent) {
      if (parent.source !== source || parent.revision !== input.liveRevision) stale();
      // Refining renews the parent, so the comparison with its children stays available as long as they do.
      parent.expires = Date.now() + PLAN_MS;
      starcraft ??= parent.starcraft;
      requireConnected ||= !!parent.validation?.requireConnected;
      routes = inheritRoutes(parent.validation?.routes ?? [], routes);
    }
    const references: BlendSource[] = [];
    if (blendFrom) {
      const heal = list.filter((edit) => edit.op === "heal_terrain");
      if (!list.some((edit) => edit.op === "stamp_blend") && (heal.length ? !heal.some((e) => e.strategy === "context") : explore?.heal !== "context")) {
        throw new CliError("Use blendFrom with stamp_blend or with contextual healing.");
      }
      if (blendFrom.some(isWebAddress)) throw new CliError("Use local reference maps for blending.");
      const seen = new Set([resolve(file)]);
      // A map named itself must be of this tileset; a folder's maps of other tilesets are passed over.
      const namedItself = new Set(blendFrom.map((p) => resolve(p)));
      for (const example of blendMapFiles(blendFrom)) {
        const name = resolve(example);
        if (seen.has(name)) continue;
        seen.add(name);
        const { doc: sample } = await openMap(example);
        if (tilesetIndex(sample.scenario) !== tilesetIndex(doc.scenario)) {
          if (namedItself.has(name)) throw new CliError("Each blendFrom map must use the same tileset as the target.");
          continue;
        }
        references.push({ name: example, scenario: sample.scenario });
      }
    }
    const base = parent ? { planId: basePlanId!, doc: await openMapBytes(parent.bytes, input.name),
      bytes: parent.bytes, modified: parent.modified } : undefined;
    const { choices, attempts, duplicates, refused } = await terrainAlternatives({
      input, before: doc, base, edits: list, starcraft, routes, requireConnected, explore, references,
    }, MAX_BYTES - (parent?.bytes.length ?? 0));
    // Load optional overlays only for the finalists and their two comparison maps.
    const graphics = new Set(doc.scenario.doodads.map((d) => d.doodadId));
    for (const d of base?.doc.scenario.doodads ?? []) graphics.add(d.doodadId);
    for (const c of choices) for (const id of c.doodadIds) graphics.add(id);
    let art: DoodadArt | undefined;
    if (graphics.size) {
      const host = openHost(doc, "terrain previews");
      try { art = await doodadArt(host.api, graphics); } finally { host.dispose(); }
    }
    const comparison = explore ? comparisonPicture(doc, await Promise.all(choices.map(async (c) => ({
      doc: await openMapBytes(c.bytes, input.name), ts: c.tileset, bounds: c.refinement?.delta.bounds ?? c.delta.bounds, routes: c.validation?.after[geometry],
    }))), explore.overlay ?? "none", art) : null;
    const expires = Date.now() + PLAN_MS;
    const keep = new Set(basePlanId ? [basePlanId] : []);
    const ids = choices.map(({ bytes, tileset, delta, validation, modified, refinement, stepBefore }) => {
      const id = remember({
        file: resolve(file), source, revision: input.liveRevision, expires, bytes,
        format: outputFormat(doc, file, null), tileset, art, delta, validation, modified, starcraft, refinement, stepBefore,
      }, keep);
      keep.add(id);
      return id;
    });
    const first = choices[0];
    const primary = { planId: ids[0], expiresAt: new Date(expires).toISOString(), modified: first.modified,
      edits: first.edits, delta: first.delta, validation: first.validation, refinement: first.refinement };
    const step = first.refinement ? [`Changes from the parent plan to ${comparison ? "option #1" : "this plan"}. ${summary(first.refinement.delta)}`] : [];
    if (!comparison) {
      const lines = first.edits.slice(0, EDIT_ROWS).map((edit) => `${edit.op} · ${editLine(edit)}`);
      if (first.edits.length > EDIT_ROWS) lines.push(`… and ${first.edits.length - EDIT_ROWS} more edits.`);
      const blank = blankTiles(first.delta);
      return ok([`Terrain plan ${ids[0]}. Nothing written. Use map_terrain_preview with this path and planId.`, ...lines, ...step, (first.refinement ? "Total changes since the original. " : "") + summary(first.delta), ...checks(first.validation), ...(blank ? ["Preview only. " + blank] : [])], primary);
    }
    const { png, ...view } = comparison;
    const alternatives = choices.map((c, i) => ({
      rank: i + 1, planId: ids[i], attempt: c.attempt, score: c.score, delta: c.delta, refinement: c.refinement, healing: c.healing,
      ...(c.decorations.length && { decorations: c.decorations }),
      repairs: c.repairs, initialFailures: c.initialFailures, failures: [...c.validation!.failures, ...(blankTiles(c.delta) ? [blankTiles(c.delta)!] : [])],
      applicable: !c.validation!.failures.length && !blankTiles(c.delta),
      ranking: choices.length === 1 ? "Only distinct result." : i === 0
        ? "Compared with #2. " + explainRank(c.score!, choices[1].score!)
        : "#1 compared with this layout. " + explainRank(first.score!, c.score!),
    }));
    const result = ok([
      `Left to right in rank order. ${LEGEND[view.overlay]}. ${attempts} attempts, ${duplicates} duplicates, ${refused.length} refused. Nothing written.`,
      ...step,
      ...alternatives.map((a) => {
        const s = a.score!;
        const placement = a.decorations?.map((d) => ` · ${d.placed}/${d.target} decorations in ${d.clusters} clusters`).join("") ?? "";
        return `#${a.rank} · ${a.planId} · attempt ${a.attempt} · ${a.applicable ? "eligible" : "preview only, " + a.failures.join(" ")} · ${s.disconnectedPairs} disconnected pairs${s.cutOffGround ? ` · ${s.cutOffGround} ground pockets cut off` : ""} · ${s.newWarnings} new warnings${placement} · ${s.seams} seams · ${s.changedTiles} tiles changed · ${a.repairs.length} crossing edits. ${a.ranking}`;
      }),
      "Preview a candidate with map_terrain_preview or apply its planId using map_terrain_apply.",
    ], { ...primary, attempts, duplicates, refused, alternatives, comparison: view });
    result.content.push(image(png));
    return result;
  }));

  reg("map_terrain_preview", {
    title: "Compare the original terrain and a proposal",
    description: "Two PNGs in order, original then proposed, with the same crop and overlay. Defaults to the changed area plus a two-tile margin. Use a smaller area to zoom in. Regional seam and terrain counts accompany the whole-map delta. Reads the exact plan without writing or rerunning the brush.",
    inputSchema: { path, planId, ...viewArgs, overlay: planOverlay,
      compareToBase: z.boolean().optional().describe("Compare a refinement to its cached parent plan instead of the original map.") },
    annotations: { readOnlyHint: true },
  }, tool(async ({ path: file, planId: id, compareToBase, overlay, scale, limit, ...area }) => {
    const plan = lookup(id, file);
    const input = await readInput(file);
    if (input.liveRevision !== plan.revision || digest(input.bytes) !== plan.source) stale();
    if (compareToBase && !plan.refinement) throw new CliError("This plan has no parent. Omit compareToBase.");
    const parentId = plan.refinement?.basePlanId;
    if (compareToBase && !plans.has(parentId!)) throw new CliError("The parent plan was applied or has expired. Omit compareToBase to compare with the original map.");
    const parent = compareToBase ? lookup(parentId!, file) : undefined;
    const before = parent ? await openMapBytes(parent.bytes, input.name) : await loadMapInput(input);
    const after = await openMapBytes(plan.bytes, input.name);
    const delta = parent ? plan.refinement!.delta : plan.delta;
    const rect = viewRect(before, area, overlay === "routes" ? null : delta.bounds);
    const layer = overlay ?? (delta.pins && !delta.tiles ? "protection" : "none");
    const validation = parent && plan.stepBefore && plan.validation ? { ...plan.validation, before: plan.stepBefore } : plan.validation;
    const a = terrainView(before, plan.tileset, rect, layer, scale, limit, validation?.before[geometry], plan.art);
    const b = terrainView(after, plan.tileset, rect, layer, scale, limit, validation?.after[geometry], plan.art);
    const result = ok([`${parent ? "Parent plan then refinement" : "Original then proposed"}, tiles ${rect.x0},${rect.y0} to ${rect.x1},${rect.y1} at ${a.report.scale} px per tile. ${LEGEND[layer]}. Visible seams in view ${a.report.seams} → ${b.report.seams}.`, summary(delta), ...checks(validation)],
      { planId: id, before: a.report, after: b.report, delta, refinement: plan.refinement, validation });
    result.content.push(image(a.png), image(b.png));
    return result;
  }));

  reg("map_terrain_apply", {
    title: "Apply a terrain proposal",
    description: "Apply the exact plan once to the unchanged map, as one undo step when linked. Optionally give out to write a new file of the same format. Refuses a changed source, an expired plan or an existing output.",
    inputSchema: { path, planId, out: z.string().min(1).optional() },
    annotations: { destructiveHint: true },
  }, tool(async ({ path: file, planId: id, out }) => {
    const plan = lookup(id, file);
    const blank = blankTiles(plan.delta);
    if (blank) throw new CliError(blank);
    if (plan.validation?.failures.length) throw new CliError("This plan failed its ground requirements. " + plan.validation.failures.join(" "));
    if (plan.applying) throw new CliError("This terrain plan is already being applied.");
    plan.applying = true;
    try {
      const w = await applyPlan(plan, file, out);
      plans.delete(id);
      return ok([w ? written(w) : "The plan changes nothing. Nothing written.", summary(plan.delta)], { planId: id, delta: plan.delta, written: w });
    } catch (e) {
      // The general MCP wrapper retries a linked edit on conflict. A proposal must never be rebased.
      if (e instanceof LinkError && e.code === "changed") stale();
      throw e;
    } finally { plan.applying = false; }
  }));
}
