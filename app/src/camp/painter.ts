/**
 * What every part of the camp draws with. A sprite is put together on a small grid, its feet at
 * (0, 0), then placed in the picture with the light it stands in: the sun or the moon from
 * above, and the fire on the side that faces it.
 */
/** The picture's size, the ground's height in it, and where the fire is. */
export const WIDTH = 960,
  HEIGHT = 160,
  FLOOR = 143,
  FIRE = 537;
export type Time = 'day' | 'dusk';
/** A color per letter used in the sprites. */
export type Colors = Record<string, number>;

/** The same numbers every time for the same seed (mulberry32). */
export const randomFrom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const GRID_WIDTH = 72,
  GRID_HEIGHT = 56,
  FEET_X = 34,
  FEET_Y = 48;
const css = new Map<number, string>(),
  paint = (n: number) => {
    let c = css.get(n);
    if (!c) css.set(n, (c = '#' + n.toString(16).padStart(6, '0')));
    return c;
  };

/** A color made lighter or darker, per channel if needed. */
export const scale = (n: number, r: number, g = r, b = r) =>
  (Math.min(255, (n >> 16) * r) << 16) | (Math.min(255, ((n >> 8) & 255) * g) << 8) | Math.min(255, (n & 255) * b);

/** Goes from -1 to 1 and back in `seconds`. A tick is a tenth of a second. */
export const wave = (tick: number, seconds: number, phase = 0) => Math.sin(6.2832 * (tick / (seconds * 10) + phase));

export function createPainter(ctx: CanvasRenderingContext2D, time: Time, cave: boolean) {
  const dusk = time === 'dusk',
    grid = new Int32Array(GRID_WIDTH * GRID_HEIGHT),
    glow = new Uint8Array(GRID_WIDTH * GRID_HEIGHT);
  /** Straight onto the picture. */
  const dot = (x: number, y: number, w: number, h: number, c: number) => {
    ctx.fillStyle = paint(c);
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  /** Adds the shaded and lit versions of the colors given: skin, cloth, pants, animal fur, metal. */
  const palette = (o: Colors): Colors => ({
    ...o,
    S: scale(o.s ?? 0, 0.82),
    C: scale(o.c ?? 0, 0.72),
    l: scale(o.c ?? 0, 1.2),
    P: scale(o.p ?? 0, 0.75),
    A: scale(o.a ?? 0, 0.72),
    M: scale(o.m ?? 0, 0.7),
  });
  const clear = () => {
    grid.fill(-1);
    glow.fill(0);
  };
  /** `lit` pixels glow on their own, so the light around them doesn't change them. */
  const set = (x: number, y: number, c: number, lit = false) => {
    const i = (FEET_Y + Math.round(y)) * GRID_WIDTH + FEET_X + Math.round(x);
    if (i >= 0 && i < grid.length) {
      grid[i] = c;
      glow[i] = lit ? 1 : 0;
    }
  };
  const box = (x: number, y: number, w: number, h: number, c: number, lit = false) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c, lit);
  };
  const line = (x0: number, y0: number, x1: number, y1: number, c: number, thick = 1, lit = false) => {
    const n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) box(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, thick, thick, c, lit);
  };
  /** Draws rows of letters, each one a color of the palette. */
  const stamp = (rows: readonly string[], x: number, y: number, c: Colors) =>
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] !== '.') set(x + i, y + j, c[row[i]!] ?? 0xff00ff);
    });
  /** Puts the finished sprite in the picture, lit: the sun or the moon from above, and the fire on the side that faces it. */
  const place = (at: number, floor: number, dir: 1 | -1, snowy = false) => {
    const toFire = at < FIRE ? 1 : -1,
      step = toFire * dir,
      near = Math.max(0, 1 - Math.abs(at - FIRE) / 130);
    for (let j = 0; j < GRID_HEIGHT; j++)
      for (let i = 0; i < GRID_WIDTH; i++) {
        const c = grid[j * GRID_WIDTH + i]!;
        if (c < 0) continue;
        let out = c;
        if (!glow[j * GRID_WIDTH + i]) {
          const edge = (grid[j * GRID_WIDTH + i + step] ?? -1) < 0 ? 1 : (grid[j * GRID_WIDTH + i + step * 2] ?? -1) < 0 ? 0.7 : 0.35,
            top = j > 0 && grid[(j - 1) * GRID_WIDTH + i]! < 0,
            warm = Math.round(near * edge * (dusk ? 5 : cave ? 3 : 1)) / 5;
          const a = dusk ? (cave ? [0.5, 0.46, 0.68] : [0.52, 0.5, 0.76]) : cave ? [0.8, 0.78, 0.86] : [0.98, 0.97, 0.98],
            lift = top ? 1.14 : 1;
          out = scale(c, a[0]! * lift + warm * 1.05, a[1]! * lift + warm * 0.62, a[2]! * lift + warm * 0.22);
        }
        if (snowy && j < FEET_Y - 4 && !glow[j * GRID_WIDTH + i] && grid[(j - 1) * GRID_WIDTH + i]! < 0) out = dusk ? 0xb8b4dc : 0xf4f6fc;
        ctx.fillStyle = paint(out);
        ctx.fillRect(at + dir * (i - FEET_X), floor + j - FEET_Y, 1, 1);
      }
  };

  return { dusk, cave, dot, palette, clear, set, box, line, stamp, place };
}
export type Painter = ReturnType<typeof createPainter>;
