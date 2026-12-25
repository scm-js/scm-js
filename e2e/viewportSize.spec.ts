/**
 * A map view squeezed to nothing: a very short window, or panels under the map that take its
 * whole height. A canvas with no height cannot be copied (`drawImage` throws an
 * `InvalidStateError`), and the animation asked for a paint every frame, so 0.21.0 counted
 * hundreds of errors from a few seconds of it.
 *
 * The fog is on because it is a layer of the view's own size that is drawn without the
 * game's graphics; the terrain's layer, where the counts came from, needs them.
 */
import { fileURLToPath } from "node:url";
import { test, expect } from "./support/editor";

const MAP = fileURLToPath(new URL("../tests/maps/melee.scx", import.meta.url));

test("a map view with no height paints nothing, throws nothing, and comes back", async ({ editor }) => {
  const { page } = editor;
  await editor.open("layer=fog");
  await editor.dismissGameDataOffer();
  await editor.openMap(MAP);
  await expect(page.locator(".hud-chip", { hasText: "fog of war" })).toBeVisible();

  const height = () => page.locator(".viewport .scroller").evaluate((el) => el.clientHeight);
  const before = await height();
  expect(before).toBeGreaterThan(0);

  await page.setViewportSize({ width: 1400, height: 100 });
  await expect.poll(height).toBe(0);
  // The size reaches the paint through an observer, a render and an animation frame.
  await page.evaluate(() => new Promise<void>((done) => {
    let frames = 10;
    const next = () => { if (--frames) requestAnimationFrame(next); else done(); };
    requestAnimationFrame(next);
  }));
  expect(editor.errors).toEqual([]);

  await page.setViewportSize({ width: 1400, height: 900 });
  await expect.poll(height).toBe(before);
  // The canvas holds a picture again, not the blank a resize leaves.
  await expect.poll(() => page.locator(".viewport .map-surface canvas").first().evaluate((el) => {
    const c = el as HTMLCanvasElement;
    return c.height > 0 && c.getContext("2d")!.getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] === 255;
  })).toBe(true);
});
