/** Snow, leaves, petals and fireflies for the season, and stars that twinkle or shoot over the mountains. */
import type { Camp } from './roll.ts';
import { HEIGHT, randomFrom, wave, WIDTH, type Painter } from './painter.ts';

/** `skyline` has the height where the sky ends in each column, so a shooting star goes behind the mountains. */
export function createWeather({ dusk, cave, dot }: Painter, camp: Camp, moon: { x: number; y: number; r: number }, skyline: string | undefined, random: () => number) {
  // In the cave, weather only shows through the mouth.
  const inMouth = (x: number, y: number) => x > 592 && x < 660 && y > 80 + ((x - 615) / 53) ** 2 * 62;
  const count = { winter: 230, autumn: 44, spring: 46, summer: 0 }[camp.season],
    flakes = Array.from({ length: count }, () => [random() * WIDTH, random() * HEIGHT, 0.5 + random(), random()] as const);
  const tints = {
    winter: dusk ? [0xc8cce8, 0x9ca0cc] : [0xffffff, 0xf0f4ff],
    autumn: dusk ? [0xa8604c, 0xb08850, 0x7c4448] : [0xe07838, 0xf0b840, 0xb84830],
    spring: dusk ? [0xc890b0, 0x9c7098] : [0xffd8e4, 0xf0a0c0],
    summer: [0],
  }[camp.season];
  const bugs = Array.from(
    { length: camp.season === 'summer' ? 20 : camp.season === 'spring' ? 9 : 0 },
    () => [370 + random() * 420, 98 + random() * 40, random(), random()] as const,
  );
  /** What falls from the sky, over the whole picture. */
  const flakesAt = (t: number) => {
    for (const [x0, y0, speed, z] of flakes) {
      const fall = camp.season === 'winter' ? 1.1 : 0.8,
        y = (y0 + t * speed * fall) % 150,
        x = (x0 + t * (0.25 + z * 0.35) * (camp.season === 'winter' ? 0.8 : 1.6) + wave(t, 3 + z * 3, z) * (camp.season === 'winter' ? 2 : 5) + WIDTH) % WIDTH;
      if (cave && !inMouth(x, y)) continue;
      if (camp.season !== 'winter' && camp.place === 'mountain' && z > 0.6) continue;
      const turn = camp.season !== 'winter' && Math.floor(t / 3 + z * 9) % 2;
      dot(x, y, turn ? 1 : camp.season === 'winter' ? (z > 0.8 ? 2 : 1) : 2, turn || (camp.season === 'winter' && z > 0.8) ? 2 : 1, tints[Math.floor(z * tints.length)]!);
    }
  };
  /** Fireflies and butterflies, around the camp. */
  const bugsAt = (t: number) => {
    for (const [x0, y0, z, v] of bugs) {
      const x = x0 + wave(t, 7 + z * 6, v) * 16,
        y = y0 + wave(t, 4 + v * 5, z) * 7;
      if (cave && !inMouth(x, y)) continue;
      if (dusk) {
        const g = wave(t, 2.4 + z * 2, v);
        if (g > 0.1) {
          dot(x, y, 1, 1, g > 0.6 ? 0xf4f890 : 0x9cac58);
        }
      } else if (z < 0.45) {
        const open = Math.floor(t / 2 + z * 40) % 2,
          c = [0xffffff, 0xf0c040, 0xe87858][Math.floor(v * 3)]!;
        if (open) {
          dot(x - 1, y - 1, 1, 2, c);
          dot(x + 1, y - 1, 1, 2, c);
        } else dot(x, y - 1, 1, 2, c);
      }
    }
  };
  /** What only happens in one place: drops in the cave, and stars. */
  const placesAt = (t: number) => {
    if (cave)
      for (let i = 0; i < 3; i++) {
        const age = (t + i * 23) % 70,
          x = [447, 611, 742][i]!;
        if (age < 14) dot(x, 66 + age * age * 0.4, 1, 2, 0x84c0d8);
        else if (age < 17) {
          dot(x - 2, 142, 1, 1, 0x84c0d8);
          dot(x + 2, 142, 1, 1, 0x84c0d8);
        }
      }
    if (dusk && camp.place === 'mountain') {
      for (let i = 0; i < 9; i++)
        if ((t + i * 13) % 60 < 5) {
          const x = 180 + ((i * 97) % 620),
            y = 34 + ((i * 29) % 40);
          if (Math.hypot(x - moon.x, y - moon.y) < moon.r + 3) continue;
          dot(x - 1, y, 3, 1, 0xf0f0ff);
          dot(x, y - 1, 1, 3, 0xf0f0ff);
        }
      const age = t + (camp.seed % 260),
        m = age % 260,
        r = randomFrom(camp.seed + Math.floor(age / 260)),
        go = r() < 0.5 ? 1 : -1,
        x0 = go > 0 ? 410 + r() * 90 : 570 + r() * 90,
        fall = 0.3 + r() * 0.2;
      if (m < 60)
        for (let i = 0; i < 16; i++) {
          const d = m * 6 - i;
          if (d < 0) break;
          const x = Math.round(x0 + go * d),
            y = Math.round(46 + d * fall);
          if (y < (skyline?.charCodeAt(x) ?? 0) && Math.hypot(x - moon.x, y - moon.y) > moon.r + 0.5)
            dot(x, y, 1, i < 2 ? 2 : 1, i < 5 ? 0xffffff : i < 10 ? 0xb8b8e0 : 0x7c7aa8);
        }
    }
  };
  return { flakesAt, bugsAt, placesAt };
}
