import { expect, test } from 'vitest';
import { rollCamp } from './roll.ts';

const seeds = Array.from({ length: 500 }, (_, i) => i * 7919);

test('the same seed is always the same camp', () => {
  for (const seed of seeds.slice(0, 50)) expect(rollCamp(null, seed)).toEqual(rollCamp(null, seed));
});

test('a camp never repeats the last place and season', () => {
  for (const seed of seeds) {
    const { place, season } = rollCamp(null, seed);
    const next = rollCamp(`${place}-${season}`, seed);
    expect(`${next.place}-${next.season}`).not.toBe(`${place}-${season}`);
  }
});

test('there is always someone by the fire, and nobody shares an activity', () => {
  for (const seed of seeds) {
    const { people } = rollCamp(null, seed);
    expect(people.some((p) => p.sits)).toBe(true);
    expect(new Set(people.map((p) => p.act)).size).toBe(people.length);
  }
});
