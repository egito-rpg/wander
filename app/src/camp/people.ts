/** The people of the camp, and what each activity looks like from one tick to the next. */
import { chopPose } from './chop.ts';
import { FLOOR, scale, wave, type Painter } from './painter.ts';
import { axe } from './props.ts';
import type { Person } from './roll.ts';
import { BACK, HATS, KNEELING, LEGS, SIT, STAND } from './sprites.ts';

const PACK = 0x8c5c38,
  PACK_DARK = 0x6c4028;

/** The traveler seen from behind, with the backpack. `step` is 0 standing, else the foot that's up. */
export function drawFromBehind({ palette, clear, box, stamp, place }: Painter, p: Person, at: number, floor: number, step: number) {
  const c = palette(p.colors),
    x = -5,
    y = -21;
  clear();
  for (const foot of [1, 2] as const) {
    const up = step === foot ? 1 : 0,
      left = foot === 1 ? x + 2 : x + 6;
    box(left, y + 14, 2, 5 - up, c.p!);
    box(left, y + 19 - up, 2, 2, c.b!);
  }
  // A hood or a helmet covers the whole head from here. The other hats look the same from both sides.
  const cover = { hood: c.c, helmet: c.m }[p.hat];
  stamp(BACK, x, y, cover === undefined ? c : { ...c, h: cover });
  const hat = cover === undefined && HATS[p.hat];
  if (hat) stamp(hat.rows, x + 2 + hat.at[0], y + hat.at[1], c);
  box(x + 2, y + 7, 6, 7, PACK);
  box(x + 2, y + 10, 6, 1, PACK_DARK);
  box(x + 1, y + 5, 8, 3, c.t!);
  box(x + 1, y + 7, 8, 1, scale(c.t!, 0.75));
  place(at, floor, 1);
}

/** The legs of someone walking, counting their steps. The second half is the same with the other leg in front. */
export const stepAt = (count: number) => 1 + (((Math.floor(count) % 4) + 4) % 4);

/** How the traveler moves: which legs (0 stands, and stepAt), how far off the ground, and what the body does. */
export type Pose = { step: number; up: number; body: 'stands' | 'ducks' | 'kneels' };

export function drawPerson(painter: Painter, p: Person, t: number, pose: Pose = { step: 0, up: 0, body: 'stands' }) {
  const { dusk, dot, palette, clear, set, box, line, stamp, place } = painter;
  const c = palette(p.colors),
    k = t + p.shift,
    blink = k % 34 < 2;
  clear();
  const face = { ...c, ...(blink || p.act === 'nap' ? { e: scale(c.s!, 0.7) } : {}) },
    sleeve = scale(c.c!, 1.08),
    hand = c.s!,
    wood = 0x8c5c38,
    steel = 0xc8d0e0;
  const arm = (x0: number, y0: number, x1: number, y1: number) => {
      line(x0, y0, x1, y1, sleeve, 2);
      box(x1, y1, 2, 2, hand);
    },
    farArm = (x0: number, y0: number, x1: number, y1: number) => {
      line(x0, y0, x1, y1, c.C!, 2);
      box(x1, y1, 2, 2, c.S!);
    };
  const head = (x: number, y: number) => {
    for (const id of [p.extra, p.hat]) {
      const hat = id && HATS[id];
      if (hat) stamp(hat.rows, x + hat.at[0], y + hat.at[1], face);
    }
  };
  const legs = (step: number, x: number, low = 0) => {
    const rows = LEGS[step > 2 ? step - 2 : step]!.slice(low);
    stamp(rows, x, -rows.length, step > 2 ? { ...c, p: c.P!, P: c.p! } : c);
  };
  if (p.sits) {
    const nod = p.act === 'nap' ? (wave(k, 4) > 0 ? 1 : 0) : p.act === 'lute' ? (k % 10 < 5 ? 1 : 0) : p.act === 'read' ? 1 : 0,
      x = -6,
      y = -16;
    const sip = k % 60,
      lift = sip < 3 || (sip > 14 && sip < 18) ? 1 : sip < 15 ? 2 : 0,
      back = p.act === 'drink' && lift === 2 ? 1 : 0;
    if (p.act === 'nap') {
      stamp(SIT.slice(5), x, y + 5, c);
      stamp(SIT.slice(0, 5), x + 1, y + 1 + nod, face);
      head(x + 3, y + 1 + nod);
      arm(x + 5, y + 8, x + 7, y + 10);
    } else {
      stamp(SIT.slice(5), x, y + 5, c);
      stamp(SIT.slice(0, 5), x - back, y + nod, face);
      head(x + 2 - back, y + nod);
    }
    const a = Math.floor(k / 3) % 2;
    if (p.act === 'warm') {
      farArm(x + 6, y + 6, x + 10, y + 4);
      box(x + 12, y + 2, 1, 4, c.S!);
      arm(x + 5, y + 7, x + 9, y + 6);
      box(x + 11, y + 4, 1, 4, hand);
    }
    if (p.act === 'lute') {
      farArm(x + 7, y + 6, x + 12, y + 5);
      box(x + 4, y + 8, 6, 5, 0xc08040);
      box(x + 5, y + 7, 4, 7, 0xc08040);
      box(x + 4, y + 11, 5, 2, 0x9c6030);
      box(x + 7, y + 9, 2, 2, 0x3c2820);
      line(x + 9, y + 8, x + 15, y + 4, wood);
      box(x + 15, y + 2, 2, 3, 0x5c3c28);
      box(x + 12, y + 4, 2, 2, c.S!);
      line(x + 3, y + 7, x + 2, y + 10, sleeve, 2);
      line(x + 2, y + 10, x + 5, y + 9 + a, sleeve, 2);
      box(x + 6, y + 9 + a, 2, 2, hand);
    }
    if (p.act === 'read') {
      const turn = k % 60,
        by = y + 4;
      stamp(['...wwww....', '..rrrrdwww.', '..rgrrdrrr.', '..rrrrdrgr.', '.rrrrdrrr..', '.rrrrdrrr..', '.rgrrdrgr..', 'rrrrdrrr...', '.rrrd......'], x + 7, by, {
        w: 0xf8f2e0,
        d: 0x5c2020,
        g: 0xe8b84c,
        r: 0x9c3434,
      });
      if (turn < 6) box(x + 15 - turn, by - (turn > 0 && turn < 5 ? 2 : 1) + (turn < 3 ? 1 : 0), 1, 2, 0xffffff);
      arm(x + 5, y + 8, x + 9, by + 6);
    }
    if (p.act === 'roast') {
      const turned = k % 40 < 20 ? 0 : 1;
      arm(x + 5, y + 7, x + 9, y + 7);
      line(x + 10, y + 7, x + 17, y + 3, wood);
      box(x + 16, y + 1 + turned, 4, 2, 0xa8b0c0);
      set(x + 20, y + 1, 0xa8b0c0);
      set(x + 20, y + 3, 0xa8b0c0);
      set(x + 16, y + 1 + turned, 0x202028);
    }
    if (p.act === 'sharpen') {
      const s = k % 8 < 4 ? k % 4 : 3 - (k % 4);
      line(x + 6, y + 11, x + 17, y + 6, steel);
      set(x + 6, y + 10, 0xe8b84c);
      set(x + 7, y + 12, 0xe8b84c);
      arm(x + 5, y + 7, x + 9 + s, y + 8 - (s >> 1));
      if (k % 8 === 3) {
        set(x + 14, y + 5, 0xffe08a, true);
        set(x + 16, y + 4, 0xf79a3c, true);
      }
    }
    if (p.act === 'drink') {
      const [mx, my] = [
        [9, 7],
        [9, 5],
        [7, 4],
      ][lift]! as [number, number];
      arm(x + 5, y + 7, x + mx + 1, y + my + 1);
      box(x + mx, y + my, 4, lift === 2 ? 3 : 4, 0x8e9ab4);
      if (lift === 2) {
        box(x + mx + 3, y + my, 1, 3, 0x646e88);
        box(x + mx + 1, y + my - 1, 3, 3, hand);
        box(x + mx + 1, y + my + 1, 3, 1, c.S!);
      } else {
        box(x + mx, y + my, 4, 1, 0x4c2c20);
        box(x + mx, y + my + 3, 4, 1, 0x646e88);
        box(x + mx + 2, y + my + 1, 2, 2, hand);
      }
    }
    place(p.x, FLOOR, p.dir);
    const wx = (n: number) => p.x + p.dir * n;
    if (p.act === 'lute')
      for (let i = 0; i < 2; i++) {
        const age = (k + i * 14) % 28,
          nx = wx(9 + age * 0.3) + Math.round(wave(k, 1.4, i / 2)),
          ny = 124 - age;
        if (age < 22) {
          const n = dusk ? 0xf4d890 : 0x5c3c6c;
          dot(nx, ny, 2, 2, n);
          dot(nx + 1, ny - 3, 1, 3, n);
          dot(nx + 2, ny - 3, 1, 1, n);
        }
      }
    if (p.act === 'nap')
      for (let i = 0; i < 2; i++) {
        const age = (k + i * 20) % 40,
          zx = wx(3 + age * 0.15),
          zy = 124 - age * 0.5,
          z = dusk ? 0xc8ccec : 0x4c5078;
        if (age < 32) {
          dot(zx, zy, 4, 1, z);
          dot(zx + 2, zy + 1, 1, 1, z);
          dot(zx + 1, zy + 2, 1, 1, z);
          dot(zx, zy + 3, 4, 1, z);
        }
      }
    if (p.act === 'drink' && k % 60 > 18)
      for (let i = 0; i < 2; i++) {
        const age = (k + i * 6) % 12;
        dot(wx(5) + ((age >> 2) & 1), 132 - age, 1, 1, dusk ? 0x8c88b0 : 0xf4f4f8);
      }
    return;
  }
  if (p.act === 'chop') {
    // the block, the basket and the split wood stay put, and the person moves between them
    const pose = chopPose(k),
      { fall } = pose,
      stub = (sx: number, sy: number) => {
        box(sx, sy, 5, 5, 0xa87048);
        box(sx, sy, 5, 1, 0xd8a870);
        box(sx + 4, sy + 1, 1, 4, 0x84563a);
      };
    const half = (hx: number, hy: number, flat: boolean) => {
      box(hx, hy, flat ? 5 : 2, flat ? 2 : 5, 0xa87048);
      box(hx, hy, flat ? 5 : 1, flat ? 1 : 5, 0xd8a870);
    };
    const basket = () => {
      box(-19, -7, 13, 7, 0x9c7440);
      box(-20, -7, 15, 1, 0xd0a460);
      for (let j = 0; j < 5; j++) for (let i = j % 2; i < 13; i += 2) set(-19 + i, -5 + j, 0x74522c);
    };
    stub(-18, -10);
    stub(-12, -9);
    basket();
    box(9, -4, 7, 4, 0x7a5038);
    box(9, -4, 7, 1, 0xc89860);
    half(17, -2, true);
    half(18, -4, true);
    half(23, -2, true);
    if (fall >= 0 && fall < 4) {
      half([9, 7, 6, 5][fall]!, [-9, -8, -6, -3][fall]!, fall > 2);
      half([14, 16, 17, 18][fall]!, [-9, -8, -7, -6][fall]!, fall > 2);
    }
    if (pose.log === 'block') stub(10, -9);
    if (fall >= 0 && fall < 3) {
      set(7 - fall, -11 - fall, 0xf0d0a0);
      set(17 + fall, -11 - fall, 0xf0d0a0);
      set(15 + fall, -13 + fall, 0xf0d0a0);
    }
    place(p.x, FLOOR, p.dir);
    clear();
    const x = -4,
      y = -21 + pose.dy,
      [hx, hy] = pose.hand;
    if (pose.axe === null) axe(box, x + 6, y + 8, 146, 9);
    legs(pose.leg, x);
    stamp(STAND.slice(5), x, y + 5, c);
    stamp(STAND.slice(0, 5), x, y, face);
    head(x + 2, y);
    if (pose.axe === null) box(x + 6, y + 8, 2, 2, c.S!);
    else {
      farArm(x + 6, y + 7, x + hx + 1, y + hy);
      axe(box, x + hx + 1, y + hy, pose.axe, 8);
    }
    if (pose.log === 'hand') stub(x + hx - 1, y + hy + 2);
    arm(x + 5, y + 7, x + hx, y + hy);
    const way = pose.back ? -1 : 1;
    place(p.x + p.dir * way * pose.dx, FLOOR, (p.dir * way) as 1 | -1);
    if (pose.back) {
      clear();
      basket();
      place(p.x, FLOOR, p.dir);
    } // the log comes out from inside it
    return;
  }
  let x = -4,
    step = 0,
    at = p.x,
    dir = p.dir;
  if (p.act === 'patrol') {
    const lap = (k * 0.6) % 100,
      go = lap < 40 ? lap : lap < 50 ? 40 : lap < 90 ? 90 - lap : 0;
    at = Math.round(604 + go);
    dir = lap < 50 ? 1 : -1;
    step = lap < 40 || (lap >= 50 && lap < 90) ? stepAt(k / 3) : 0;
  }
  const low = { stands: 0, ducks: 5, kneels: 4 }[pose.body],
    kneels = pose.body === 'kneels';
  if (p.act === 'travel') step = pose.step;
  // Someone on their knees hangs their head, and breathes.
  const nod = kneels ? (wave(k, 4) > 0 ? 2 : 1) : low ? 2 : 0;
  const y = -21 + low,
    bob = step && step % 2 === 0 && !low ? -1 : 0;
  if (p.act === 'travel') {
    // a backpack with a blanket rolled on top
    box(x - 3, y + 7 + bob, 4, 7, PACK);
    box(x - 3, y + 10 + bob, 4, 1, PACK_DARK);
    box(x - 4, y + 4 + bob, 5, 3, c.t!);
    box(x - 4, y + 6 + bob, 5, 1, scale(c.t!, 0.75));
  }
  if (kneels) stamp(KNEELING, x, -KNEELING.length, c);
  else legs(step, x, low);
  stamp(STAND.slice(5), x, y + 5 + bob, c);
  stamp(STAND.slice(0, 5), x + (low ? 1 : 0), y + bob + nod, face);
  head(x + 2 + (low ? 1 : 0), y + bob + nod);
  if (kneels) {
    // the lantern stands on the ground, and the hands rest on the knee
    arm(x + 5, y + 7, x + 7, y + 12);
    box(x + 12, -5, 3, 5, 0x4c4048);
    box(x + 13, -4, 1, 3, 0xffe08a, true);
  } else if (p.act === 'patrol' || p.act === 'travel') {
    arm(x + 5, y + 7 + bob, x + 8, y + 9 + bob);
    box(x + 9, y + 11 + bob, 3, 4, 0x4c4048);
    box(x + 10, y + 12 + bob, 1, 2, 0xffe08a, true);
    if (p.act === 'patrol') line(x + 2, y + 13 + bob, x - 1, y + 19 + bob, steel);
  }
  const swing = (deg: number, reach: number, length: number, tool: (hx: number, hy: number, tx: number, ty: number) => void) => {
    const u = (deg * Math.PI) / 180,
      sx = x + 5,
      sy = y + 7,
      hx = Math.round(sx + Math.cos(u) * reach),
      hy = Math.round(sy - Math.sin(u) * reach);
    tool(hx + 1, hy, Math.round(hx + 1 + Math.cos(u) * length), Math.round(hy - Math.sin(u) * length));
    arm(sx, sy, hx, hy);
  };
  if (p.act === 'train') {
    // two strikes in a loop: one down through the dummy, almost to the ground, then one back up through it
    const s = k % 26,
      deg = s < 9 ? 100 : s > 11 && s < 18 ? -58 : (({ 9: 62, 10: 15, 11: -30, 18: -30, 19: 15, 20: 62 } as Record<number, number>)[s] ?? 104),
      hit = s === 10 || s === 12 ? 1 : s === 19 || s === 21 ? 2 : 0,
      trail = ({ 10: [84, 24], 11: [52, -20], 12: [10, -48], 19: [-50, 4], 20: [-16, 50], 21: [30, 92] } as Record<number, number[]>)[s];
    box(x + 21, -16, 2, 16, wood);
    box(x + 18 + hit, -14, 8, 7, 0xc8a860);
    box(x + 20 + hit, -20, 4, 5, 0xd8b870);
    box(x + 17 + hit, -13, 10, 1, wood);
    if (trail)
      for (let d = trail[0]!; trail[1]! > trail[0]! ? d < trail[1]! : d > trail[1]!; d += trail[1]! > trail[0]! ? 5 : -5) {
        const v = (d * Math.PI) / 180;
        set(x + 6 + Math.cos(v) * 16, y + 7 - Math.sin(v) * 16, 0xf4f6ff, true);
      }
    swing(deg, 5, 11, (hx, hy, tx, ty) => {
      line(hx, hy, tx, ty, steel);
      if (Math.abs(deg) < 50) line(hx, hy - 1, tx, ty - 1, 0xe8ecf4);
      else line(hx + 1, hy, tx + 1, ty, 0xe8ecf4);
      const v = (deg * Math.PI) / 180;
      line(hx + 1 - Math.sin(v) * 2, hy - Math.cos(v) * 2, hx + 1 + Math.sin(v) * 2, hy + Math.cos(v) * 2, 0xe8b84c);
    });
    if (s === 10 || s === 19) {
      set(x + 19, y + 3, 0xffe08a, true);
      set(x + 25, y + 4, 0xf79a3c, true);
      set(x + 24, y + 9, 0xffe08a, true);
    }
  }
  if (p.act === 'magic') {
    const orb = wave(k, 3) > 0 ? 0 : 1;
    arm(x + 5, y + 7, x + 10, y + 7);
    box(x + 12, y + 2 + orb, 3, 3, 0x9cf0f0, true);
    set(x + 13, y + 3 + orb, 0xffffff, true);
  }
  if (p.act === 'juggle') {
    const beat = k / 4,
      handAt = (h: number): [number, number] => {
        const q = (((beat + 1 - h) % 2) + 2) % 2,
          out = h ? 15 : 7,
          inn = h ? 13 : 9,
          u = q < 1 ? q : q - 1;
        return q < 1 ? [out + (inn - out) * u, 7 + Math.sin(u * 3.1416) * 2] : [inn + (out - inn) * u, 7];
      };
    const near = handAt(0),
      far = handAt(1);
    farArm(x + 6, y + 7, x + Math.round(far[0]), y + Math.round(far[1]));
    arm(x + 5, y + 7, x + Math.round(near[0]), y + Math.round(near[1]));
    for (let i = 0; i < 3; i++) {
      const b = beat - i + 3,
        n = Math.floor(b / 3),
        u = b - n * 3,
        from = (i + n + 1) % 2,
        to = 1 - from;
      let bx, by;
      if (u < 2) {
        const v = u / 2,
          a0 = from ? 13 : 9,
          a1 = to ? 15 : 7;
        bx = a0 + (a1 - a0) * v;
        by = 5 - Math.sin(v * 3.1416) * 18;
      } else {
        const hh = handAt(to);
        bx = hh[0];
        by = hh[1] - 2;
      }
      box(x + Math.round(bx), y + Math.round(by), 2, 2, [0xe05848, 0xf0c848, 0x58a8d8][i]!, true);
    }
  }
  if (p.act === 'stargaze') {
    line(x + 13, y + 8, x + 11, 0, wood);
    line(x + 14, y + 8, x + 17, 0, wood);
    line(x + 9, y + 7, x + 19, y + 1, 0xb8904c, 2);
    box(x + 18, y - 1, 3, 3, 0xe8c878);
    arm(x + 5, y + 7, x + 9, y + 8);
  }
  place(at, FLOOR - pose.up, dir);
  const wx = (n: number) => at + dir * n;
  if (p.act === 'magic')
    for (let i = 0; i < 5; i++) {
      const a = k * 0.28 + i * 1.257,
        sx = wx(9) + Math.cos(a) * 6,
        sy = 125.5 + Math.sin(a) * 4 - (i % 2);
      dot(sx, sy, 1, 1, i % 2 ? 0x9cf0f0 : dusk ? 0xe0b0ff : 0x7c4cc0);
    }
}
