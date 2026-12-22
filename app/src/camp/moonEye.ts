/** Rare: an eye that opens on the moon and looks for everyone at the camp. */
/** In ticks: when it first opens, how often, and how long opening takes. */
const EYE_FIRST = 70,
  EYE_EVERY = 320,
  OPENING = 14;
export type Moon = { x: number; y: number; r: number; pixels: { x: number; y: number; c: number }[] };
/** The part of the moon that nothing covers, read from the picture. The scenery at night is darker than any part of the moon. */
export function visibleMoon(back: HTMLImageElement, x: number, y: number, r: number): Moon {
  const size = r * 2 + 1,
    c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.drawImage(back, r - x, r - y);
  const d = g.getImageData(0, 0, size, size).data,
    pixels: Moon['pixels'] = [];
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4;
      if (Math.hypot(i - r, j - r) < r + 0.4 && Math.min(d[k]!, d[k + 1]!, d[k + 2]!) >= 0xa9)
        pixels.push({ x: x - r + i, y: y - r + j, c: (d[k]! << 16) | (d[k + 1]! << 8) | d[k + 2]! });
    }
  return { x, y, r, pixels };
}

/** Where the eye looks, moment by moment: sudden jumps of uneven length, sometimes to nothing at all, until it has found everyone. */
function glances(looks: number[], random: () => number, big: boolean) {
  const side = big ? 4 : 2,
    low = big ? 2 : 1,
    list: { until: number; x: number; y: number }[] = [];
  let t = OPENING;
  const to = (x: number, y: number, ticks: number) => {
    t += ticks;
    list.push({ until: t, x, y });
  };
  to(0, 0, 5 + Math.floor(random() * 5));
  const left = [...looks];
  while (left.length) {
    for (let n = Math.floor(random() * 3); n > 0; n--) to(Math.round((random() * 2 - 1) * side), Math.round((random() * 2 - 1) * low), 1 + Math.floor(random() * 2));
    const at = left.splice(Math.floor(random() * left.length), 1)[0]!,
      x = Math.round(Math.max(-1, Math.min(1, at / 40)) * side),
      hold = 6 + Math.floor(random() * 10);
    to(x, low, hold);
    if (random() < 0.6) {
      to(x + (random() < 0.5 ? 1 : -1), low, 1);
      to(x, low, 2 + Math.floor(random() * 4));
    }
  }
  to(0, 0, 3);
  return list;
}
/** The eye on the moon. It opens slowly, darts from person to person, and snaps shut. It never blinks. The moon goes dark around it. */
export function drawEye(dot: (x: number, y: number, w: number, h: number, c: number) => void, moon: Moon, tick: number, looks: number[], seed: number) {
  if (tick < EYE_FIRST) return;
  const t = (tick - EYE_FIRST) % EYE_EVERY;
  let n = seed + Math.floor((tick - EYE_FIRST) / EYE_EVERY) * 7919;
  const random = () => {
    n = (Math.imul(n ^ (n >>> 15), 2246822519) + 0x9e3779b9) | 0;
    return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
  };
  const big = moon.r > 7,
    path = glances(looks, random, big),
    end = path[path.length - 1]!.until;
  if (t > end + 4) return;
  const opened = t < OPENING ? Math.max(0, (t - 3) / (OPENING - 3)) : t > end ? Math.max(0, 1 - (t - end) / 3) : 1,
    open = Math.round(opened * 4) / 4,
    gaze = path.find((p) => t < p.until) ?? path[path.length - 1]!;
  const shade = (c: number, by: number) => (Math.round((c >> 16) * by) << 16) | (Math.round(((c >> 8) & 255) * by * 0.94) << 8) | Math.round((c & 255) * by),
    dark = 1 - 0.42 * Math.min(1, t / 8) * (t > end ? open : 1);
  const a = moon.r - 1,
    px = moon.x + gaze.x,
    py = moon.y + gaze.y,
    pr = big ? 3.2 : 2.2;
  for (const { x, y, c } of moon.pixels) {
    const i = x - moon.x,
      j = y - moon.y,
      curve = Math.abs(i) > a ? -1 : 1 - (i / (a + 0.6)) ** 2;
    // a heavy upper lid that hangs lower on one side, over a deeper lower one
    const top = -Math.round(open * moon.r * 0.5 * curve * (0.82 + (0.2 * i) / a)),
      bottom = Math.round(open * moon.r * 0.6 * curve),
      inside = curve > 0 && open > 0 && j > top && j < bottom,
      lid = curve >= 0 && (open > 0 ? j === top || j === bottom : t < OPENING + 1 && t > 1 && j === 0);
    if (inside) {
      const d = Math.hypot(x - px, y - py),
        vein = (i * 7 + j * 13 + 91) % 11 === 0 || (j === 1 && Math.abs(i) > a - 3);
      dot(x, y, 1, 1, d <= pr ? 0x000000 : d <= pr + 0.9 ? 0x3a0c16 : j === top + 1 || Math.abs(i) > a - 2 ? 0x5a4654 : vein ? 0x7a2a34 : 0x94828c);
    } else dot(x, y, 1, 1, lid ? 0x140a18 : curve > 0 && open > 0 && (j === top - 1 || j === bottom + 1) ? shade(c, dark * 0.62) : shade(c, dark));
  }
}
