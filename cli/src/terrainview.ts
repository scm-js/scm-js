/** Regional terrain diagnostics and pictures for both the original map and a proposed edit. */
import { TILESETS } from "../../src/data/tilesets";
import { countSeams, kindKey, shownSeams } from "../../src/editor/heal";
import { hasIsom, latticeMisses } from "../../src/editor/isom";
import type { OpenedMap } from "../../src/editor/mapFile";
import { pinsOf } from "../../src/editor/pins";
import { tilesetIndex } from "../../src/formats/chk/scenario";
import { megatileForTile, TileFlag, type Tileset } from "../../src/formats/tileset/decode";
import { tileInfo } from "../../src/formats/tileset/palette";
import { drawPath, drawRing, drawSquare } from "./analyze";
import type { RouteDrawing } from "./terraincheck";
import { CELLS_PER_TILE } from "./walk";
import { drawDoodads, type DoodadArt } from "./doodadart";
import { pictureRow } from "./diffpicture";
import { areaRect, tileRect, type Area, type TileRect } from "./objects";
import { encodePng } from "./png";
import { PNG_SCALES, terrainPicture } from "./preview";
import { CliError } from "./ui";

export const OVERLAYS = ["none", "seams", "walkability", "buildability", "elevation", "protection"] as const;
export const PLAN_OVERLAYS = [...OVERLAYS, "routes"] as const;
type Overlay = typeof PLAN_OVERLAYS[number];
export const LEGEND: Record<Overlay, string> = {
  none: "Terrain with available doodad graphics",
  routes: "Cyan walks pass, red squares mark failed endpoints, red paths are too narrow, amber rings mark bottlenecks",
  seams: "Pink lines mark visible seams",
  walkability: "Red marks unwalkable minitiles",
  buildability: "Red marks unbuildable terrain",
  elevation: "Blue low, amber middle, pink high",
  protection: "Cyan pinned, amber likely hand-laid, purple placed doodads",
};

/** Compare the entire result, including the transitions laid outside a brush and changes to pins alone. */
export function terrainDelta(before: OpenedMap, after: OpenedMap, ts: Tileset) {
  const a = before.scenario, b = after.scenario;
  const oldPins = pinsOf(before.extras, a), newPins = pinsOf(after.extras, b);
  let x0 = a.width, y0 = a.height, x1 = 0, y1 = 0;
  let tiles = 0, pins = 0, gameplayTiles = 0, walkabilityMinitiles = 0;
  // Tile 0 is the blank tile: the brush lays it where no tile group joins the ground around.
  const blank = { before: 0, after: 0 };
  for (let at = 0; at < a.tiles.length; at++) {
    if (a.tiles[at] === 0) blank.before++;
    if (b.tiles[at] === 0) blank.after++;
    const pinned = !!oldPins?.[at] !== !!newPins?.[at];
    const from = a.tiles[at], to = b.tiles[at];
    if (!pinned && from === to) continue;
    const x = at % a.width, y = Math.floor(at / a.width);
    x0 = Math.min(x0, x); y0 = Math.min(y0, y);
    x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
    if (pinned) pins++;
    if (from === to) continue;
    tiles++;
    if (kindKey(ts, from) !== kindKey(ts, to)) {
      gameplayTiles++;
      const m = megatileForTile(ts, from) * 16, n = megatileForTile(ts, to) * 16;
      for (let i = 0; i < 16; i++) {
        if ((ts.megatileFlags[m + i] ^ ts.megatileFlags[n + i]) & TileFlag.Walkable) walkabilityMinitiles++;
      }
    }
  }
  return {
    bounds: x1 ? { x0, y0, x1, y1 } : null, tiles, pins, gameplayTiles, walkabilityMinitiles, blank,
    seams: { before: countSeams(a, ts), after: countSeams(b, ts) },
    units: b.units.length - a.units.length, doodads: b.doodads.length - a.doodads.length, sprites: b.sprites.length - a.sprites.length,
  };
}

export function viewRect(doc: OpenedMap, area: Area, focus?: TileRect | null): TileRect {
  const scn = doc.scenario;
  const box = areaRect(scn, area);
  const r = box ? tileRect(box) : focus ? {
    x0: focus.x0 - 2, y0: focus.y0 - 2, x1: focus.x1 + 2, y1: focus.y1 + 2,
  } : { x0: 0, y0: 0, x1: scn.width, y1: scn.height };
  // Saved locations can reach beyond the map or have no area.
  const x0 = Math.max(0, r.x0), y0 = Math.max(0, r.y0);
  const x1 = Math.min(scn.width, r.x1), y1 = Math.min(scn.height, r.y1);
  if (x0 >= x1 || y0 >= y1) throw new CliError("No tiles of the area are on the map.");
  return { x0, y0, x1, y1 };
}

type Color = [number, number, number];
const HEIGHTS: Color[] = [[60, 132, 255], [255, 193, 40], [248, 69, 195]];
const BLOCKED: Color = [251, 47, 64];

export function terrainView(doc: OpenedMap, ts: Tileset, rect: TileRect, overlay: Overlay, requested?: number, limit = 12, routes?: RouteDrawing[], art?: DoodadArt) {
  const { report, pic } = drawTerrain(doc, ts, rect, overlay, requested, limit, routes, art);
  return { report, png: encodePng(pic.pixels, pic.width, pic.height) };
}

/** One crop and scale across all the finalists, including any outlying transitions. */
export function comparisonPicture(before: OpenedMap, choices: { doc: OpenedMap; ts: Tileset; bounds: TileRect | null; routes?: RouteDrawing[] }[], overlay: Overlay, art?: DoodadArt) {
  const boxes = choices.flatMap((c) => c.bounds ? [c.bounds] : []);
  const rect = viewRect(before, {}, overlay !== "routes" && boxes.length ? {
    x0: Math.min(...boxes.map((b) => b.x0)), x1: Math.max(...boxes.map((b) => b.x1)),
    y0: Math.min(...boxes.map((b) => b.y0)), y1: Math.max(...boxes.map((b) => b.y1)),
  } : null);
  const w = rect.x1 - rect.x0, h = rect.y1 - rect.y0;
  const scale = PNG_SCALES.findLast((s) => s * w * choices.length + 8 * (choices.length - 1) <= 1024 && s * h <= 768) ?? 1;
  const pic = pictureRow(choices.map(({ doc, ts, routes }) => drawTerrain(doc, ts, rect, overlay, scale, 1, routes, art).pic), 8);
  return { rect, scale, overlay, png: encodePng(pic.pixels, pic.width, pic.height) };
}

function drawTerrain(doc: OpenedMap, ts: Tileset, rect: TileRect, overlay: Overlay, requested?: number, limit = 12, routes?: RouteDrawing[], art?: DoodadArt) {
  const scn = doc.scenario;
  const { x0, y0, x1, y1 } = rect;
  const width = x1 - x0, height = y1 - y0, longest = Math.max(width, height);
  const scale = requested ?? PNG_SCALES.findLast((s) => s * longest <= 768) ?? 1;
  if (longest * scale > 1024) throw new CliError("That image exceeds 1024 pixels per side. Use a smaller area or omit scale.");
  const indices: number[] = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) indices.push(y * scn.width + x);
  const tiles = Uint16Array.from(indices, (at) => scn.tiles[at]);
  const pic = terrainPicture({ width, height, tiles }, ts, scale);
  const doodadOverlays = art ? drawDoodads(pic, scn, art, rect, scale) : 0;
  const pins = pinsOf(doc.extras, scn);
  // A seam at the edge of the view reports both cells, including the one outside it.
  const hand = hasIsom(scn) ? latticeMisses(scn, ts) : null;
  const names = TILESETS[tilesetIndex(scn)].terrain;
  const info = new Map<number, ReturnType<typeof tileInfo>>();
  const inspect = (at: number) => {
    const id = scn.tiles[at];
    if (!info.has(id)) info.set(id, tileInfo(ts, names, id));
    return info.get(id)!;
  };
  const cell = (at: number) => ({
    x: at % scn.width, y: Math.floor(at / scn.width), ...inspect(at),
    pinned: !!pins?.[at], handLaid: hand ? !!hand[at] : null, doodad: scn.tiles[at] !== scn.editorTiles[at],
  });
  const tint = (x: number, y: number, color: Color, opacity: number) => {
    const offset = (y * pic.width + x) * 4;
    for (let c = 0; c < 3; c++) pic.pixels[offset + c] = Math.round(pic.pixels[offset + c] * (1 - opacity) + color[c] * opacity);
  };
  let pinned = 0, handLaid = 0, doodadTiles = 0, buildable = 0, walkable = 0;
  for (const at of indices) {
    const tile = inspect(at);
    const doodad = scn.tiles[at] !== scn.editorTiles[at];
    if (pins?.[at]) pinned++;
    if (hand?.[at]) handLaid++;
    if (doodad) doodadTiles++;
    if (tile.buildable) buildable++;
    walkable += tile.walkable;
    let color: Color | undefined;
    if (overlay === "elevation") color = HEIGHTS[tile.height];
    if (overlay === "buildability" && !tile.buildable) color = BLOCKED;
    if (overlay === "protection") color = pins?.[at] ? [40, 235, 255] : doodad ? [177, 82, 246] : hand?.[at] ? HEIGHTS[1] : undefined;
    if (!color && overlay !== "walkability") continue;
    const px = (at % scn.width - x0) * scale, py = (Math.floor(at / scn.width) - y0) * scale;
    for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) {
      if (color) tint(px + x, py + y, color, 0.52);
      else if (scale < 4) tint(px + x, py + y, BLOCKED, 0.68 * (1 - tile.walkable / 16));
      else {
        const mini = Math.floor(y * 4 / scale) * 4 + Math.floor(x * 4 / scale);
        if (!(ts.megatileFlags[tile.megatile * 16 + mini] & TileFlag.Walkable)) tint(px + x, py + y, BLOCKED, 0.68);
      }
    }
  }
  // shownSeams includes joins crossing the crop boundary. Draw those on the inside pixel.
  const worst: { at: number; other: number; side: string; step: number }[] = [];
  const seams = shownSeams(scn, ts, indices, (at, side, other, step) => {
    if (worst.length < limit || step > worst[worst.length - 1].step) {
      worst.push({ at, other, side, step });
      worst.sort((a, b) => b.step - a.step);
      if (worst.length > limit) worst.pop();
    }
    if (overlay !== "seams") return;
    const px = (at % scn.width - x0) * scale, py = (Math.floor(at / scn.width) - y0) * scale;
    const thickness = scale === 32 ? 2 : 1;
    for (let offset = 0; offset < thickness; offset++) {
      for (let i = 0; i < scale; i++) {
        const x = side === "left" ? offset : side === "right" ? scale - 1 - offset : i;
        const y = side === "top" ? offset : side === "bottom" ? scale - 1 - offset : i;
        tint(px + x, py + y, [255, 44, 144], 0.95);
      }
    }
  });
  if (overlay === "routes") {
    if (!routes?.length) throw new CliError("Give routes when planning to use the routes overlay.");
    const mid = (p: { x: number; y: number }) => ({ x: p.x - x0 + 0.5, y: p.y - y0 + 0.5 });
    for (const { route, path, failed, choke } of routes) {
      const color = failed ? "#ff4854" : "#39f8fc";
      drawPath(pic, path, scn.width * CELLS_PER_TILE, scale, color, 1, rect);
      for (const p of [route.from, route.to]) drawSquare(pic, mid(p), Math.max(1, 2 / scale), scale, color);
      if (choke) drawRing(pic, mid(choke), Math.max(1.25, 2 / scale), scale, "#ffc44d");
    }
  }
  const report = {
    rect, scale, overlay, legend: LEGEND[overlay], tiles: indices.length, pinned, doodadTiles, doodadOverlays,
    handLaid: hand ? handLaid : null, buildableTiles: buildable, walkableMinitiles: walkable, seams,
    worst: worst.map(({ at, other, side, step }) => ({ from: cell(at), side, to: cell(other), step: Math.round(step * 100) / 100 })),
    ...(indices.length <= 64 ? { cells: indices.map(cell) } : {}),
  };
  return { report, pic };
}
