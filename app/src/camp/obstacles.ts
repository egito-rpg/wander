/** What the traveler runs into in the game (game.ts). */
import type { ObstacleKind } from './game.ts';
import { FLOOR, scale, type Painter } from './painter.ts';
import { barrel, crate } from './props.ts';
import { ANIMALS, FLYING } from './sprites.ts';

const SLIMES = [0x5cb86c, 0x5c98d0, 0xc86ca8];

export function drawObstacle(painter: Painter, kind: ObstacleKind, x: number, tick: number) {
  const { cave, dusk, palette, clear, box, line, stamp, place } = painter;
  // By night what's gray or black is lighter than it should be, or nobody would see it coming.
  const rock = dusk ? 0xd0ccdc : 0x9c98a8;
  const pen = { box, line, shade: scale };
  const slime = (at: number, shift: number) => {
    const flat = (tick + shift) % 12 < 5;
    stamp(flat ? ANIMALS.slimeFlat : ANIMALS.slime, at - 6, flat ? -5 : -7, palette({ a: SLIMES[Math.abs(x + at) % 3]!, e: 0x181418, w: 0xf0f8f0 }));
  };
  clear();
  if (kind === 'slime') slime(0, 0);
  else if (kind === 'slimes') {
    slime(-6, 0);
    slime(6, 5);
  } else if (kind === 'rock') {
    box(-6, -4, 12, 4, rock);
    box(-5, -6, 9, 2, rock);
    box(-3, -8, 5, 2, rock);
    box(2, -5, 4, 5, scale(rock, 0.75));
    box(-6, -1, 12, 1, scale(rock, 0.6));
    box(-3, -8, 4, 1, scale(rock, 1.25));
    box(-5, -6, 2, 1, scale(rock, 1.25));
  } else if (kind === 'barrel') barrel(pen, -4, 0);
  else if (kind === 'crate') crate(pen, -6, 0, 13);
  else {
    // a bat in the cave, a crow outside
    const color = dusk ? 0xdcd4ff : cave ? 0x4c3c5c : 0x383448;
    stamp(FLYING[Math.floor(tick / 2) % 2]!, -6, -23, palette({ a: color, e: 0xe05848, n: 0xe8b84c }));
  }
  place(x, FLOOR, -1);
}
