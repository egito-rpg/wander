import { expect, test } from 'vitest';
import { columnOf, ROAD } from './road.ts';

test('the road never skips a column, and the picture can go on from anywhere on it', () => {
  for (let x = -ROAD; x < ROAD; x++) {
    expect(Math.abs(columnOf(x) - columnOf(x - 1)), `at ${x}`).toBeLessThanOrEqual(1);
    // The tent starts at 456, and the camp's first animal at 415.
    expect(columnOf(x)).toBeLessThanOrEqual(415);
  }
});
