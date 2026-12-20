const RED = 1, GREEN = 2, NEAR_RED = 3;

/**
 * Megatiles, all in group 2 (tile `0x20 + m - 1`) unless said:
 *   1 red, 2 green, 3 near-red,
 *   4 red with its last column of pixels green: red ground that ends on green,
 *   5 left half red, right half green: ends on green too, but is not red ground,
 *   6 (group 3, tile 0x30) the picture of 4 on a megatile a unit can walk.
 */
export function seamTilesetFiles() {
  const palette = new Uint8Array(1024);
  const set = (i: number, r: number, g: number, b: number) => { palette[i * 4] = r; palette[i * 4 + 1] = g; palette[i * 4 + 2] = b; palette[i * 4 + 3] = 255; };
  set(RED, 255, 0, 0);
  set(GREEN, 0, 255, 0);
  set(NEAR_RED, 250, 4, 4);
  // minitiles: 0 unused, 1 red, 2 green, 3 near-red, 4 red with a green last column
  const minitiles = new Uint8Array(5 * 64);
  minitiles.fill(RED, 64, 128);
  minitiles.fill(GREEN, 128, 192);
  minitiles.fill(NEAR_RED, 192, 256);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) minitiles[256 + y * 8 + x] = x === 7 ? GREEN : RED;
  const count = 7;
  const vx4 = new Uint8Array(count * 32), vf4 = new Uint8Array(count * 32);
  const refs = new DataView(vx4.buffer), flags = new DataView(vf4.buffer);
  const paint = (m: number, mini: (col: number) => number) => { for (let i = 0; i < 16; i++) refs.setUint16((m * 16 + i) * 2, mini(i % 4) << 1, true); };
  paint(1, () => 1);
  paint(2, () => 2);
  paint(3, () => 3);
  paint(4, (c) => (c === 3 ? 4 : 1));
  paint(5, (c) => (c < 2 ? 1 : 2));
  paint(6, (c) => (c === 3 ? 4 : 1));
  for (let i = 0; i < 16; i++) flags.setUint16((6 * 16 + i) * 2, 1, true);
  const cv5 = new Uint8Array(4 * 52);
  const groups = new DataView(cv5.buffer);
  groups.setUint16(2 * 52, 2, true);
  for (let s = 0; s < 5; s++) groups.setUint16(2 * 52 + 20 + s * 2, s + 1, true);
  groups.setUint16(3 * 52, 3, true);
  groups.setUint16(3 * 52 + 20, 6, true);
  return { cv5, vf4, vr4: minitiles, vx4, wpe: palette };
}

/**
 * Two rows of red and green tiles, with different heights on each row. Each
 * has one alternative with two blue edges facing the centre of the square.
 * Blue against either colour is worse than the original red/green seam.
 * Only all four corners together give a smooth join without a new seam.
 */
export function patchTilesetFiles() {
  const wpe = new Uint8Array(1024);
  wpe.set([120, 0, 0, 255, 0, 120, 0, 255, 0, 0, 150, 255], 4);
  const cv5 = new Uint8Array(4 * 52);
  const groups = new DataView(cv5.buffer);
  const vx4 = new Uint8Array(9 * 32), vf4 = new Uint8Array(9 * 32);
  const refs = new DataView(vx4.buffer), flags = new DataView(vf4.buffer);
  const vr4 = new Uint8Array(9 * 1024);
  for (let row = 0; row < 2; row++) {
    const group = (row + 2) * 52;
    groups.setUint16(group, row + 2, true);
    for (let slot = 0; slot < 4; slot++) {
      const m = 1 + row * 4 + slot;
      const right = slot % 2;
      groups.setUint16(group + 20 + slot * 2, m, true);
      for (let i = m * 16; i < (m + 1) * 16; i++) {
        refs.setUint16(i * 2, i << 1, true);
        flags.setUint16(i * 2, row ? 2 : 0, true);
      }
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const blue = slot >= 2 && ((right ? x < 2 : x >= 30) || (row ? y < 2 : y >= 30));
        const mini = (y >> 3) * 4 + (x >> 3);
        vr4[m * 1024 + mini * 64 + (y & 7) * 8 + (x & 7)] = blue ? 3 : right + 1;
      }
    }
  }
  return { cv5, vf4, vr4, vx4, wpe };
}
