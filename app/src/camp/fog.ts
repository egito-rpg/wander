/** Rare: a dense fog, in two banks that drift opposite ways. */
const canvasOf = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
/** A fog strip's width, after which it repeats. */
export const FOG_TILE = 480;

/** A strip of fog that repeats sideways. `amount` says how thick it is at each height, and the noise breaks it into flat banks, like the rest of the pixel art. */
function fogStrip(h: number, color: number, random: () => number, amount: (y: number) => number, most: number) {
  const c = canvasOf(FOG_TILE, h),
    g = c.getContext('2d')!,
    data = g.createImageData(FOG_TILE, h),
    layers = [
      [60, 14],
      [30, 8],
      [15, 4],
    ].map(([sx, sy]) => {
      const cols = FOG_TILE / sx!,
        rows = Math.ceil(h / sy!) + 2;
      return { sx: sx!, sy: sy!, cols, v: Array.from({ length: cols * rows }, random) };
    });
  const ease = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < FOG_TILE; x++) {
      let n = 0,
        weight = 0.55;
      for (const { sx, sy, cols, v } of layers) {
        const i = Math.floor(x / sx),
          j = Math.floor(y / sy),
          u = ease(x / sx - i),
          w = ease(y / sy - j),
          at = (a: number, b: number) => v[b * cols + (a % cols)]!;
        n += weight * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w);
        weight *= 0.52;
      }
      const base = amount(y),
        d = base <= 0 ? 0 : Math.max(0, Math.min(1, base + (n - 0.49) * 1.5)) * (1 - between(y, 139, 146)),
        k = (y * FOG_TILE + x) * 4;
      data.data[k] = color >> 16;
      data.data[k + 1] = (color >> 8) & 255;
      data.data[k + 2] = color & 255;
      data.data[k + 3] = Math.round((Math.round(d * 6) / 6) * most * 255);
    }
  g.putImageData(data, 0, 0);
  return c;
}
const between = (y: number, a: number, b: number) => Math.max(0, Math.min(1, (y - a) / (b - a)));
/** Fog behind the people, thick over the scenery, and a thinner bank drifting in front of them. */
export function fogLayers(h: number, time: 'day' | 'dusk', cave: boolean, random: () => number) {
  const color = time === 'day' ? (cave ? 0xc4bcc4 : 0xe6ebf0) : cave ? 0x6c6488 : 0x8c8ab0;
  return {
    back: fogStrip(h, color, random, (y) => 0.3 + 0.55 * between(y, 50, 112), time === 'day' ? 0.88 : 0.8),
    front: fogStrip(h, color, random, (y) => 0.5 * between(y, 96, 132), time === 'day' ? 0.6 : 0.5),
  };
}
/** The fire's light caught in the fog, in flat rings. */
export function fogGlow(radius: number, strength: number) {
  const c = canvasOf(radius * 2, radius * 2),
    g = c.getContext('2d')!;
  for (let y = 0; y < radius * 2; y++)
    for (let x = 0; x < radius * 2; x++) {
      const d = 1 - Math.hypot(x - radius, y - radius) / radius,
        a = Math.ceil(d * 6) / 6;
      if (a > 0) {
        g.fillStyle = `rgba(255,150,80,${(a * strength).toFixed(3)})`;
        g.fillRect(x, y, 1, 1);
      }
    }
  return c;
}
