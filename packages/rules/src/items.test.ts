import { expect, test } from 'vitest';
import { itemDc, itemPrice, splitMoney } from './items.ts';

test('each level costs 10 times more, with no maximum', () => {
  expect([1, 2, 3, 6].map((level) => itemPrice({ price: 3 }, level))).toEqual([3, 30, 300, 300_000]);
  expect(itemPrice({ price: null }, 2)).toBeNull();
});

test('the DC starts at 11 and goes up by 1 with each level', () => {
  expect([1, 2, 5].map(itemDc)).toEqual([11, 12, 15]);
});

test('100 Pratas make 1 Ouro', () => {
  expect([30, 100, 250].map(splitMoney)).toEqual([{ gold: 0, silver: 30 }, { gold: 1, silver: 0 }, { gold: 2, silver: 50 }]);
});
