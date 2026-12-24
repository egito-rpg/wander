import { expect, test } from 'vitest';
import { JOIN, ROAD, wayToCamp } from './road.ts';

/** Which column of the picture the road shows. */
const columnOf = (x: number) => {
  const at = ((x % ROAD) + ROAD) % ROAD;
  return at < ROAD / 2 ? at : ROAD - 1 - at;
};

test('from anywhere on the road, the camp follows what is on screen without a break', () => {
  for (let edge = -ROAD; edge < 0; edge++) {
    const { gap, start } = wayToCamp(edge);
    const after = (x: number) => (x < JOIN ? columnOf(x - start) : x);
    const from = JOIN - gap;
    for (let back = 1; back <= 330; back++) if (after(from - back) !== columnOf(edge - back)) throw new Error(`the screen changes at ${edge}, ${back} before its edge`);
    for (let x = from; x <= JOIN; x++) if (Math.abs(after(x) - after(x - 1)) > 1) throw new Error(`the road breaks at ${edge}, ${x}`);
    expect(gap).toBeLessThan(ROAD - 2 * JOIN + 240);
  }
});
