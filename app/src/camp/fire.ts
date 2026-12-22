/** The campfire: flames, logs and rising embers. */
import { FIRE, wave, type Painter } from './painter.ts';

const FLAMES = [0xd8542c, 0xf79a3c, 0xffe08a];

export function createFire({ dot }: Painter, random: () => number) {
  const embers = Array.from({ length: 14 }, () => [random(), random(), random()] as const);
  return (t: number) => {
    for (const [c, wide, tall] of [
      [0, 6, 19],
      [1, 4, 14],
      [2, 2, 9],
    ] as const)
      for (let i = -wide; i <= wide; i++) {
        const h = Math.max(1, Math.round(tall * (1 - (Math.abs(i) / (wide + 1)) ** 1.5) * (0.78 + 0.22 * wave(t, 8 / (9 + (i & 3) * 3), i * 0.37 + c * 0.2))));
        dot(FIRE + i + (h > 9 ? Math.round(wave(t, 1.33)) : 0), 140 - h, 1, h, FLAMES[c]!);
      }
    // two crossed logs in front of the flames, with embers glowing under them
    const glowing = wave(t, 1.6) > 0;
    dot(FIRE - 5, 140, 11, 2, glowing ? 0xe87838 : 0xc85c30);
    dot(FIRE - 2, 140, 5, 1, glowing ? 0xffc868 : 0xffb050);
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 19; i++) {
        const x = FIRE + side * (i - 9),
          y = 136 + Math.round(i / 5);
        dot(x, y - 1, 1, 1, i % 7 === 3 ? 0xb4703c : 0xd88c48);
        dot(x, y, 1, 1, 0x8c5430);
        dot(x, y + 1, 1, 1, i > 6 && i < 13 ? 0x7c3c22 : 0x54301f);
      }
      const end = FIRE + side * 11 - 1;
      dot(end, 139, 3, 3, 0xe0b478);
      dot(end + 1, 140, 1, 1, 0x9c6438);
      dot(end, 141, 3, 1, 0xb07c48);
    }
    embers.forEach(([a, b, z]) => {
      const age = (t / 20 + z) % 1;
      if (age < 0.85) dot(FIRE + (a - 0.5) * 12 + Math.sin((age + b) * 6.283) * 3, 124 - age * 34, 1, 1, FLAMES[age > 0.5 ? 0 : 1]!);
    });
  };
}
