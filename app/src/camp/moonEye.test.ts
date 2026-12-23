import { expect, test } from 'vitest';
import { drawEye, type Moon } from './moonEye.ts';

test('the eye opens once near the start and never again', () => {
  const moon: Moon = { x: 9, y: 9, r: 9, pixels: [{ x: 9, y: 9, c: 0xf0e8d0 }] };
  for (let seed = 0; seed < 200; seed++) {
    const drawn: number[] = [];
    for (let tick = 0; tick < 2000; tick++) drawEye(() => drawn.push(tick), moon, tick, [-59, -17, 60], seed);
    expect(drawn[0]).toBe(70);
    // No gaps: it's one appearance from the first tick to the last.
    expect(drawn.at(-1)! - drawn[0]!).toBe(drawn.length - 1);
    expect(drawn.at(-1)).toBeLessThan(400);
  }
});
