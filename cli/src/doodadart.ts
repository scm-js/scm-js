/** A doodad's MTXM tiles often show only its roots. Draw the corresponding
 * pure sprite from the same game copy, below the diagnostic layers. */
import { overlaySpriteIndex } from "../../src/editor/doodads";
import type { Scenario } from "../../src/formats/chk/scenario";
import { decodeGrp, drawGrpFrame } from "../../src/formats/dat/grp";
import type { DoodadDef } from "../../src/formats/tileset/doodads";
import { TILE, type TileRect } from "./objects";
import type { Picture } from "./preview";
import type { PluginApi } from "./run";

export type DoodadArt = Map<number, Picture & { def: DoodadDef; x: number; y: number }>;

/** Keep only the first frame, shared by all previews for the same request.
 * Missing sprites or graphics in a partial installation leave the tiles visible. */
export async function doodadArt(api: PluginApi, ids: Iterable<number>) {
  const art: DoodadArt = new Map();
  const raw = api.tileset.raw(), sprites = api.data.sprites();
  if (!raw || !sprites) return art;
  let budget = 8 * 1024 * 1024;
  for (const id of new Set(ids)) {
    const def = raw.doodads.byId.get(id);
    if (def?.overlay?.kind !== "sprite") continue;
    const image = sprites.image[def.overlay.id];
    const path = image === undefined ? null : api.data.imagePath(image);
    if (!path || !/^(?:[\w -]+\/)*[\w -]+\.grp$/i.test(path)) continue;
    try {
      const bytes = await api.gameData.read("unit/" + path);
      if (!bytes) continue;
      const grp = decodeGrp(bytes), frame = grp.frames[0];
      if (!frame || !frame.width || !frame.height) continue;
      const { width, height } = frame, flip = def.overlay.flipped;
      const left = flip ? grp.width - frame.x - width : frame.x;
      if (width * height * 4 > budget) continue;
      const pixels = new Uint8Array(width * height * 4);
      budget -= pixels.length;
      drawGrpFrame(grp, 0, pixels, width, -left, -frame.y, raw.tileset.palette, null, flip);
      art.set(id, { def, width, height, pixels, x: left - Math.floor(grp.width / 2), y: frame.y - Math.floor(grp.height / 2) });
    } catch { /* Optional art, including modded GRPs that cannot be read. */ }
  }
  return art;
}

export function drawDoodads(pic: Picture, scn: Scenario, art: DoodadArt, rect: TileRect, scale: number) {
  if (!art.size) return 0;
  const step = TILE / scale, samples = step * step;
  let drawn = 0;
  for (const rec of [...scn.doodads].sort((a, b) => a.y - b.y)) {
    const src = art.get(rec.doodadId);
    if (!src) continue;
    const x0 = rec.x + src.x - rect.x0 * TILE, y0 = rec.y + src.y - rect.y0 * TILE;
    if (x0 >= pic.width * step || y0 >= pic.height * step || x0 + src.width <= 0 || y0 + src.height <= 0) continue;
    if (overlaySpriteIndex(scn, src.def, rec) < 0) continue;
    drawn++;
    // Average the covered pixels at the same resolution as the terrain,
    // keeping the ground colour wherever the frame is transparent.
    for (let y = Math.max(0, Math.floor(y0 / step)); y < pic.height && y * step < y0 + src.height; y++) {
      for (let x = Math.max(0, Math.floor(x0 / step)); x < pic.width && x * step < x0 + src.width; x++) {
        const at = (y * pic.width + x) * 4;
        const left = x * step - x0, top = y * step - y0;
        let r = 0, g = 0, b = 0, count = 0;
        for (let j = Math.max(0, top); j < Math.min(src.height, top + step); j++) {
          for (let i = Math.max(0, left); i < Math.min(src.width, left + step); i++) {
            const p = (j * src.width + i) * 4;
            if (!src.pixels[p + 3]) continue;
            r += src.pixels[p]; g += src.pixels[p + 1]; b += src.pixels[p + 2]; count++;
          }
        }
        if (!count) continue;
        const rest = samples - count;
        pic.pixels[at] = Math.round((r + rest * pic.pixels[at]) / samples);
        pic.pixels[at + 1] = Math.round((g + rest * pic.pixels[at + 1]) / samples);
        pic.pixels[at + 2] = Math.round((b + rest * pic.pixels[at + 2]) / samples);
      }
    }
  }
  return drawn;
}
