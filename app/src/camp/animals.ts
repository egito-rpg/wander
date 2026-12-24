/** Animals on the ground, and whatever crosses the sky. */
import { scale, wave, WIDTH, type Painter } from './painter.ts';
import type { Animal, Flyer } from './roll.ts';
import { ANIMALS } from './sprites.ts';

export function drawAnimal(painter: Painter, a: Animal, t: number) {
  const { palette, clear, set, box, line, stamp, place } = painter;
  const k = t + a.shift,
    c = palette({ a: a.color, e: k % 37 < 2 ? scale(a.color, 0.7) : 0x181418, n: 0x3c2c28, w: 0xf0e8dc, r: 0xb03c3c }),
    g = ANIMALS as Record<string, string[]>;
  clear();
  const { dir } = a;
  let x = a.x,
    up = 0;
  if (a.kind === 'deer') {
    stamp(g.deer!, -10, -11, c);
    if (k % 130 < 80) {
      box(4, -10, 3, 3, c.a!);
      stamp(g.deerDown!, 3, -8 + (k % 12 < 3 ? 1 : 0), c);
    } else stamp(g.deerUp!, 0, -19, c);
  } else if (a.kind === 'rabbit') {
    const m = k % 60,
      hop = m < 24 ? m : 0;
    x += dir * Math.round(Math.sin((Math.floor(k / 60) % 4) * 1.57) * 8);
    up = hop && m % 8 < 4 ? 2 : 0;
    stamp(g.rabbit!, -4, -8, c);
  } else if (a.kind === 'fox') {
    stamp(g.fox!, -9, -10, c);
    if (k % 20 < 6) {
      set(-9, -9, 0xf0e8dc);
      set(-8, -9, 0xf0e8dc);
    }
  } else if (a.kind === 'foxNap') {
    stamp(g.foxNap!, -7, wave(k, 4) > 0 ? -6 : -5, { ...c, e: scale(a.color, 0.6) });
    box(-6, -1, 12, 1, c.w!);
  } else if (a.kind === 'cat') {
    stamp(g.cat!, -4, -10, c);
    const tail = k % 24 < 12 ? 0 : 1;
    line(-4, -2, -7, -3 - tail, c.a!);
    set(-8, -4 - tail * 2, c.a!);
  } else if (a.kind === 'dog') {
    stamp(g.dog!, -6, -12, c);
    const wag = Math.floor(k / 2) % 2;
    line(-6, -2, -8, -4 - wag * 2, c.a!);
  } else if (a.kind === 'horse') {
    stamp(g.horse!, -15, -21, c);
    if (k % 50 < 8) {
      set(-14, -9, c.n!);
      set(-15, -8, c.n!);
    }
  } else if (a.kind === 'slime') {
    const m = k % 20;
    up = m > 4 && m < 11 ? Math.round(Math.sin(((m - 4) / 7) * 3.14) * 6) : 0;
    stamp(m < 4 || m === 11 ? g.slimeFlat! : g.slime!, -6, m < 4 || m === 11 ? -5 : -7, c);
  } else if (a.kind === 'owl') stamp(g.owl!, -3, -9, { ...c, e: k % 60 < 3 ? c.w! : 0x181418 });
  else if (a.kind === 'crow') stamp(g.crow!, -4, -6, c);
  place(x, a.y - up, dir);
}

/** How far something flies before it comes back, starting 200 pixels outside the picture. */
export const FLIGHT = 1500;
export function drawFlyer(painter: Painter, f: Flyer, t: number) {
  const { dusk, cave, dot } = painter;
  const along = (t * f.speed + f.start) % FLIGHT,
    x0 = f.dir > 0 ? along - 200 : WIDTH + 200 - along;
  const c = f.kind === 'bats' ? (cave ? 0x141020 : 0x16142a) : f.kind === 'owl' ? 0xb8a890 : f.kind === 'hawk' ? 0x5c4030 : dusk ? 0x242038 : 0x3c4660;
  for (let i = 0; i < f.n; i++) {
    const flap = Math.floor((t + i * 2) / (f.kind === 'hawk' ? 12 : 2)) % 2,
      side = i % 2 ? 1 : -1,
      rank = (i + 1) >> 1;
    const x = Math.round(x0 - f.dir * (f.kind === 'geese' ? rank * 8 : i * 11 + (i % 3) * 4)),
      y = Math.round(f.y + (f.kind === 'geese' ? rank * side * 4 : f.kind === 'bats' ? wave(t + i * 9, 1.6) * 7 + (i % 3) * 6 : (i * 7) % 13) + wave(t + i * 5, 5) * 2);
    if (f.kind === 'hawk') {
      dot(x - 1, y, 3, 2, c);
      dot(x - 6, y - (flap ? 1 : 0), 5, 1, c);
      dot(x + 2, y - (flap ? 1 : 0), 5, 1, c);
    } else if (f.kind === 'owl') {
      const h = f.dir > 0 ? 1 : -1,
        wing = scale(c, 0.78);
      dot(x - 2, y, 5, 3, c);
      dot(x + h * 3 - (h < 0 ? 1 : 0), y - 1, 2, 3, c);
      dot(x - h * 4, y + 1, 2, 1, wing);
      for (let j = 0; j < 5; j++) dot(x - 1 - h * (j >> 1), y + (flap ? -1 - j : 2 + j), 4 - (j >> 1), 1, wing);
    } else {
      dot(x, y, f.kind === 'geese' ? 3 : 1, 1, c);
      const s = flap ? -1 : 1;
      dot(x - 1, y + (s > 0 ? 0 : -1), 1, 1, c);
      dot(x - 2, y + s * (s > 0 ? 1 : 2), 1, 1, c);
      dot(x + 1, y + (s > 0 ? 0 : -1), 1, 1, c);
      dot(x + 2, y + s * (s > 0 ? 1 : 2), 1, 1, c);
    }
  }
}
