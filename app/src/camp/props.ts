/** The one big thing beside the fire, different on each visit. Each draws itself on the sprite grid, feet at (0, 0). `perch` is where a bird can land. */
export type Pen = {
  box: (x: number, y: number, w: number, h: number, c: number, lit?: boolean) => void;
  line: (x0: number, y0: number, x1: number, y1: number, c: number, thick?: number, lit?: boolean) => void;
  shade: (c: number, by: number) => number;
};
type Prop = { where: 'outside' | 'cave' | 'anywhere'; perch?: [number, number]; draw: (pen: Pen, cloth: number, tick: number) => void };
/** Where it stands. */
export const PROP_X = 582;
const WOOD = 0x9c6c44,
  DARK = 0x6c4830,
  PALE = 0xc89860,
  STEEL = 0xb8c0d0,
  GOLD = 0xe8b84c,
  CANVAS = 0xe4d8bc;

/** An axe held at (x, y): a wooden handle at an angle (degrees, 90 is straight up) and a flared steel head whose edge faces the way it swings down. */
export function axe(box: Pen['box'], x: number, y: number, deg: number, length: number) {
  const a = (deg * Math.PI) / 180,
    dx = Math.cos(a),
    dy = -Math.sin(a),
    ex = Math.sin(a),
    ey = Math.cos(a),
    cx = x + dx * length,
    cy = y + dy * length;
  for (let i = 0; i <= (length + 2) * 2; i++) box(x + (dx * i) / 2, y + (dy * i) / 2, 1, 1, i % 6 < 3 ? 0x8c5c38 : 0x7a4c30);
  for (let j = -7; j <= 7; j++)
    for (let i = -7; i <= 7; i++) {
      const px = Math.round(cx) + i,
        py = Math.round(cy) + j,
        along = Math.abs((px - cx) * dx + (py - cy) * dy),
        out = (px - cx) * ex + (py - cy) * ey;
      if (out > -1.6 && out < 5 && along <= 1.2 + Math.max(0, out - 0.5) * 0.5) box(px, py, 1, 1, out > 3.6 ? 0xf0f4fa : out > 1.4 ? 0xa4aec2 : 0x7c869c);
    }
}
export const barrel = ({ box, shade }: Pen, x: number, y: number) => {
  box(x, y - 12, 9, 12, WOOD);
  box(x - 1, y - 9, 11, 6, WOOD);
  box(x + 6, y - 11, 3, 10, shade(WOOD, 0.78));
  box(x - 1, y - 9, 11, 1, 0x5c6070);
  box(x - 1, y - 4, 11, 1, 0x5c6070);
  box(x + 1, y - 12, 7, 1, PALE);
};
export const crate = ({ box, line }: Pen, x: number, y: number, s: number) => {
  box(x, y - s, s, s, WOOD);
  line(x + 1, y - 2, x + s - 2, y - s + 1, PALE);
  box(x, y - s, s, 1, PALE);
  box(x, y - 1, s, 1, DARK);
  box(x, y - s, 1, s, PALE);
  box(x + s - 1, y - s, 1, s, DARK);
};

export const PROPS: Record<string, Prop> = {
  cart: {
    where: 'outside',
    perch: [0, -29],
    draw: (pen, cloth) => {
      const { box, line, shade } = pen;
      for (let i = -14; i <= 14; i++) {
        const h = Math.round(16 * Math.sqrt(1 - (i / 16) ** 2));
        box(i, -13 - h, 1, h, i % 7 === 0 ? shade(CANVAS, 0.8) : i > 6 ? shade(CANVAS, 0.9) : CANVAS);
      }
      for (let i = -6; i <= 2; i++) {
        const h = Math.round(10 * Math.sqrt(1 - ((i + 2) / 5) ** 2));
        if (h > 0) box(i, -13 - h, 1, h, 0x4c3c38);
      }
      box(-16, -13, 33, 6, WOOD);
      box(-16, -13, 33, 1, PALE);
      box(-16, -10, 33, 1, DARK);
      box(-16, -7, 33, 1, DARK);
      box(6, -12, 5, 4, cloth);
      for (const x of [-10, 10]) {
        for (let a = 0; a < 32; a++) box(x + Math.cos(a / 5.09) * 5, -6 + Math.sin(a / 5.09) * 5, 1, 1, DARK);
        line(x - 4, -6, x + 4, -6, PALE);
        line(x, -10, x, -2, PALE);
        box(x - 1, -7, 3, 3, DARK);
      }
    },
  },
  crates: {
    where: 'anywhere',
    perch: [-6, -23],
    draw: (pen) => {
      crate(pen, -13, 0, 13);
      crate(pen, -11, -13, 10);
      barrel(pen, 3, 0);
      pen.box(5, -18, 5, 6, 0x4c4048);
      pen.box(6, -17, 3, 4, 0xffe08a, true);
      pen.box(6, -19, 3, 1, 0x4c4048);
      pen.box(7, -20, 1, 1, 0x4c4048);
    },
  },
  firewood: {
    where: 'anywhere',
    perch: [-3, -21],
    draw: ({ box }) => {
      const log = (x: number, y: number) => {
        box(x + 1, y, 4, 6, DARK);
        box(x, y + 1, 6, 4, DARK);
        box(x + 1, y + 1, 4, 4, PALE);
        box(x + 2, y + 2, 2, 2, WOOD);
      };
      [5, 4, 3, 2].forEach((n, row) => {
        for (let i = 0; i < n; i++) log(-16 + row * 3 + i * 6, -6 - row * 5);
      });
      axe(box, 16, 0, 98, 13);
    },
  },
  signpost: {
    where: 'outside',
    perch: [0, -34],
    draw: ({ box }) => {
      box(-1, -34, 3, 34, DARK);
      box(-1, -34, 1, 34, WOOD);
      const board = (x: number, y: number, w: number, right: boolean) => {
        box(x, y, w, 6, WOOD);
        box(x, y, w, 1, PALE);
        box(x, y + 5, w, 1, DARK);
        for (let i = 0; i < 3; i++) box(right ? x + w + i : x - 1 - i, y + i, 1, 6 - i * 2, WOOD);
        for (let i = 3; i < w - 3; i += 3) box(x + i, y + 2 + (i & 1), 2, 1, 0x4c3428);
      };
      board(-3, -31, 16, true);
      board(-14, -23, 16, false);
      board(-3, -15, 13, true);
      box(-4, -2, 2, 2, 0x8c8890);
      box(2, -3, 4, 3, 0x9c98a0);
      box(-6, -1, 3, 1, 0x8c8890);
    },
  },
  banner: {
    where: 'anywhere',
    perch: [-7, -41],
    draw: ({ box, shade }, cloth, tick) => {
      box(-8, -40, 2, 40, DARK);
      box(-8, -40, 1, 40, WOOD);
      box(-9, -41, 4, 2, GOLD);
      box(-9, -37, 21, 1, WOOD);
      for (let i = 0; i < 17; i++) {
        const sway = Math.round(Math.sin(tick * 0.14 - i * 0.4)),
          long = 20 + (i > 4 && i < 12 ? -Math.max(0, 4 - Math.abs(i - 8)) : 0) + sway,
          c = Math.sin(tick * 0.14 - i * 0.4) > 0.3 ? shade(cloth, 1.12) : cloth;
        box(-5 + i, -36, 1, long, i === 0 || i === 16 ? GOLD : c);
      }
      for (let i = 0; i < 4; i++) {
        box(3 - i, -31 + i, i * 2 + 1, 1, GOLD);
        box(3 - i, -25 - i + 1, i * 2 + 1, 1, GOLD);
      }
      box(2, -29, 3, 3, cloth);
      box(-10, -2, 6, 2, 0x8c8890);
    },
  },
  rack: {
    where: 'anywhere',
    perch: [-15, -21],
    draw: ({ box, line, shade }, cloth) => {
      box(-16, -21, 2, 21, DARK);
      box(14, -21, 2, 21, DARK);
      box(-18, -1, 6, 1, DARK);
      box(12, -1, 6, 1, DARK);
      box(-16, -17, 32, 2, WOOD);
      box(-16, -7, 32, 2, WOOD);
      line(-10, -2, -10, -20, STEEL, 2);
      box(-12, -5, 6, 1, GOLD);
      box(-10, -4, 2, 3, DARK);
      box(-10, -21, 1, 1, STEEL);
      line(-3, -1, -3, -28, PALE);
      box(-4, -30, 3, 3, STEEL);
      box(-3, -32, 1, 2, STEEL);
      for (let j = -6; j <= 6; j++) {
        const w = j < 1 ? 5 : 5 - Math.round((j * j) / 9);
        box(7 - w, -12 + j, w * 2 + 1, 1, STEEL);
        if (w > 1) box(8 - w, -12 + j, w * 2 - 1, 1, j < 5 ? cloth : shade(cloth, 0.8));
      }
      box(6, -14, 3, 3, GOLD);
      for (const [i, j] of [
        [0, -3],
        [0, 3],
        [-3, 0],
        [3, 0],
        [-2, -2],
        [2, -2],
        [-2, 2],
        [2, 2],
      ] as const)
        box(7 + i, -13 + j, 1, 1, GOLD);
    },
  },
  packs: {
    where: 'anywhere',
    draw: ({ box, shade }, cloth) => {
      const pack = (x: number, w: number, h: number, c: number) => {
        box(x, -h, w, h, c);
        box(x + 1, -h - 1, w - 2, 1, c);
        box(x + w - 3, -h + 1, 3, h - 1, shade(c, 0.8));
        box(x, -h + 4, w, 1, shade(c, 0.65));
        box(x + 3, -h + 4, 1, 3, GOLD);
        box(x + w - 5, -h + 4, 1, 3, GOLD);
        box(x + 2, -5, w - 5, 4, shade(c, 0.85));
      };
      pack(-14, 13, 14, cloth);
      box(-15, -19, 15, 4, CANVAS);
      box(-12, -19, 1, 4, DARK);
      box(-4, -19, 1, 4, DARK);
      box(-15, -18, 1, 2, WOOD);
      pack(2, 11, 10, 0x7c6448);
      box(12, -5, 5, 5, 0x6c7080);
      box(13, -7, 3, 1, 0x4c4c58);
      box(12, -6, 1, 1, 0x4c4c58);
      box(16, -6, 1, 1, 0x4c4c58);
    },
  },
  crystals: {
    where: 'cave',
    draw: ({ box, shade }, _cloth, tick) => {
      const c = 0x68c8d8,
        glow = 1 + Math.sin(tick * 0.1) * 0.1,
        shard = (x: number, w: number, h: number, lean: number) => {
          for (let j = 0; j < h; j++) {
            const n = Math.max(1, Math.min(w, h - j)),
              at = x + Math.round((j / h) * lean) - (n >> 1);
            box(at, -1 - j, n, 1, shade(c, 0.72 * glow), true);
            box(at, -1 - j, Math.ceil(n / 3), 1, shade(c, 1.3 * glow), true);
          }
        };
      shard(-9, 5, 14, -5);
      shard(8, 5, 16, 6);
      shard(-2, 7, 27, -2);
      shard(4, 4, 11, 1);
      shard(-13, 3, 7, -3);
      shard(13, 3, 8, 3);
      box(-15, -2, 31, 2, 0x6c6480);
    },
  },
};
