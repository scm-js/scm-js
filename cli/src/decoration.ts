/** Cluster legal doodads on suitable terrain, keeping the layout's walks clear. */
import { doodadFootprint } from "../../src/editor/doodads";
import type { OpenedMap } from "../../src/editor/mapFile";
import { blockers, tileOf } from "./analyze";
import { startPlaces } from "./balance";
import { t } from "./i18n";
import type { MapEdit } from "./mapedit";
import { TILE, type TileRect } from "./objects";
import type { EditTransaction, PluginApi } from "./run";
import { fits, putDoodad, terrainOf, type DoodadInfo } from "./terrain";
import { checkEndpoints, routeLine, terrainWalks, type Route } from "./terraincheck";
import { CliError } from "./ui";
import { clearance } from "./walk";

type Scatter = Extract<MapEdit, { op: "scatter_doodads" }>;
export interface DecorationReport {
  target: number; placed: number; shortfall: number; eligibleSites: number; clusters: number; protectedWalks: number;
}

/** A byte per tile, 1 where nothing new should go: pins, doodads, units and the ground round them, starts. */
export function occupied(api: PluginApi, scn: OpenedMap["scenario"], spacing: number) {
  const { width: w, height: h, tiles, editorTiles } = scn;
  const { doodads } = api.tileset.raw()!;
  const units = api.data.units();
  const reserved = new Uint8Array(w * h);
  function mark(x: number, y: number, pad: number, width = 1, height = 1) {
    const left = Math.max(0, x - pad), right = Math.min(w, x + width + pad);
    if (right <= left) return;
    for (let row = Math.max(0, y - pad); row < Math.min(h, y + height + pad); row++) {
      reserved.fill(1, row * w + left, row * w + right);
    }
  }
  for (const at of api.terrain.pinned()) reserved[at] = 1;
  for (let i = 0; i < tiles.length; i++) if (tiles[i] !== editorTiles[i]) reserved[i] = 1;
  for (const rec of scn.doodads) {
    const def = doodads.byId.get(rec.doodadId);
    if (!def) continue;
    const { x0, y0 } = doodadFootprint(def, rec);
    mark(x0, y0, spacing, def.width, def.height);
  }
  for (const u of scn.units) mark(Math.floor(u.x / TILE), Math.floor(u.y / TILE), 1);
  for (const b of blockers(scn, units).boxes) {
    const x = Math.floor(b.left / TILE), y = Math.floor(b.top / TILE);
    mark(x, y, 2, Math.ceil(b.right / TILE) - x, Math.ceil(b.bottom / TILE) - y);
  }
  const places = startPlaces({ scenario: scn });
  for (const p of places) mark(Math.floor(p.x / TILE), Math.floor(p.y / TILE), 5);
  return { reserved, mark, places };
}

/** What `occupied` holds, with the walks between bases and the routes asked for. */
function reservations(api: PluginApi, scn: OpenedMap["scenario"], routes: Route[], spacing: number, buffer: number) {
  const { width: w } = scn;
  const { tileset } = api.tileset.raw()!;
  const units = api.data.units();
  const { reserved, mark, places } = occupied(api, scn, spacing);

  let protectedWalks = 0;
  if (routes.length || places.length >= 2) {
    for (const r of routes) checkEndpoints(scn, r);
    const { grid, layout, drawings } = terrainWalks(scn, { tileset, units, speeds: null }, routes, places);
    const protect = (path: number[] | null, pad: number) => {
      if (!path?.length) return;
      protectedWalks++;
      let last = -1;
      for (const cell of path) {
        const { x, y } = tileOf(cell, grid.ground.w);
        if (last !== y * w + x) mark(x, y, pad);
        last = y * w + x;
      }
    };
    if (layout) {
      for (const b of layout.bases) if (b.hall) mark(b.hall.x, b.hall.y, 4);
      for (const path of layout.paths.pairs) protect(path, buffer);
      for (const path of layout.paths.naturals) protect(path, buffer);
    }
    for (const { route, path, failed } of drawings) {
      const pad = Math.max(buffer, Math.ceil(route.minWidth ?? 0));
      protect(path, pad);
      if (failed) {
        // Leave room for a later crossing repair even if there is no walk yet.
        const { steps, point } = routeLine(route);
        for (let i = 0; i <= steps; i++) {
          const { x, y } = point(i);
          mark(x, y, pad);
        }
      }
    }
  }
  return { reserved, mark, protectedWalks };
}

interface Site { x: number; y: number; d: DoodadInfo; group: number; distance: number; weight: number }

/** Sample each new centre in proportion to squared distance from the nearest
 * existing one (k-means++ seeding). This spreads clusters across suitable ground
 * without forcing them into corners. Fixed per-site weights soften the edges. */
function clusters(sites: Site[], count: number, random: () => number) {
  const groups: Site[][] = [];
  let root = sites[Math.floor(random() * sites.length)];
  for (let i = 0; i < count; i++) {
    groups.push([]);
    let total = 0;
    for (const s of sites) {
      const distance = (s.x - root.x) ** 2 + (s.y - root.y) ** 2;
      if (distance < s.distance) { s.distance = distance; s.group = i; }
      total += s.distance;
    }
    if (i + 1 === count) break;
    let draw = random() * total;
    for (const s of sites) {
      draw -= s.distance;
      if (draw < 0) { root = s; break; }
    }
  }
  for (const s of sites) groups[s.group].push(s);
  for (const group of groups) group.sort((a, b) => b.distance * b.weight - a.distance * a.weight);
  return groups;
}

export function decorate(api: PluginApi, tx: EditTransaction, choices: DoodadInfo[], cells: TileRect, edit: Scatter, routes: Route[], random: () => number) {
  const o = edit.decoration ?? {};
  const ground = o.ground !== undefined ? terrainOf(api, o.ground).id : undefined;
  const near = o.near !== undefined ? terrainOf(api, o.near).id : undefined;
  if (near === undefined && o.distance !== undefined) throw new CliError(t("Set near to a terrain when giving a decoration distance."));
  if (near !== undefined && near === ground) throw new CliError(t("Choose different terrains for ground and near."));
  const { doodads } = api.tileset.raw()!;
  if (!doodads.hasPlacementData) throw new CliError(t("Decoration needs the tileset's doodad placement data."));
  const allowed = choices.filter((d) => !d.ramp && doodads.byId.get(d.id)?.overlay?.kind !== "unit");
  if (!allowed.length) throw new CliError(t("Choose scenery without ramps or unit overlays."));
  const scn = tx.scenario as OpenedMap["scenario"];
  const { width: w, height: h } = scn;
  const spacing = o.spacing ?? 1;
  const { mark, reserved, protectedWalks } = reservations(api, scn, routes, spacing, o.routeBuffer ?? 2);
  const types = ground !== undefined || near !== undefined
    ? Int32Array.from(scn.tiles, (_, i) => api.terrain.terrainAt(i % w, Math.floor(i / w)) ?? -1) : null;
  const distances = near !== undefined ? clearance(Uint8Array.from(types!, (id) => +(id !== near)), w, h, false) : null;
  const right = Math.min(w, cells.x1), bottom = Math.min(h, cells.y1);
  const free = (x: number, y: number, d: DoodadInfo) => {
    if (x + d.width > right || y + d.height > bottom) return false;
    let nearest = Infinity;
    for (let j = y; j < y + d.height; j++) for (let i = x; i < x + d.width; i++) {
      const at = j * w + i;
      if (reserved[at] || (ground !== undefined && types![at] !== ground)) return false;
      if (distances) nearest = Math.min(nearest, distances[at]);
    }
    return !distances || (nearest > 0 && nearest <= (o.distance ?? 6));
  };

  // One legal variant per top-left tile. Skip impossible first cells cheaply
  // before asking the editor to check every painted tile in the footprint.
  const sites: Site[] = [];
  const byGroup = new Map<number, DoodadInfo[]>();
  let area = 0;
  for (let y = Math.max(0, cells.y0); y < bottom; y++) for (let x = Math.max(0, cells.x0); x < right; x++) {
    const at = y * w + x;
    if (reserved[at]) continue;
    const group = scn.tiles[at] >>> 4;
    if (!byGroup.has(group)) byGroup.set(group, allowed.filter((d) => !d.required[0] || d.required[0] === group || !doodads.byId.get(d.id)!.tiles[0]));
    const options = byGroup.get(group)!;
    const start = Math.floor(random() * options.length);
    for (let k = 0; k < options.length; k++) {
      const d = options[(start + k) % options.length];
      if (!free(x, y, d) || !fits(api, d, x, y)) continue;
      sites.push({ x, y, d, distance: Infinity, group: 0, weight: 0.35 + random() });
      area += d.width * d.height;
      break;
    }
  }
  const average = sites.length ? area / sites.length : 1;
  const target = edit.count ?? Math.min(2000, Math.round(sites.length * (edit.density ?? 0.1) / average));
  const placed: NonNullable<ReturnType<typeof putDoodad>>[] = [];
  const used = new Set<number>();
  if (target && sites.length) {
    const count = Math.min(sites.length, target, o.clusters ?? Math.min(12, Math.ceil(target / 5)));
    const groups = clusters(sites, count, random);
    let more = true;
    while (more && placed.length < target) {
      more = false;
      for (const group of groups) {
        if (placed.length >= target) break;
        while (group.length) {
          const { x, y, d, group: index } = group.pop()!;
          if (!free(x, y, d)) continue;
          const result = putDoodad(tx, d, x, y);
          if (!result) continue;
          placed.push(result);
          mark(x, y, spacing, d.width, d.height);
          used.add(index);
          more = true;
          break;
        }
      }
    }
  }
  const report: DecorationReport = { target, placed: placed.length, shortfall: target - placed.length, eligibleSites: sites.length, clusters: used.size, protectedWalks };
  return { placed, report };
}
