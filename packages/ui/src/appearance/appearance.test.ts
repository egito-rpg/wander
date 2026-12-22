import { expect, test } from 'vitest';
import { DEFAULT_APPEARANCE, readAppearance } from './appearance.ts';

test('remembered choices come back as they were saved', () => {
  const chosen = { font: 'serif', icons: 'only', blocks: { hue: 150, amount: 60 } };
  expect(readAppearance(JSON.stringify(chosen))).toEqual(chosen);
});

test('nothing saved, or something broken, is the default', () => {
  for (const json of [null, '', '{', 'null', '[]', '"serif"', '{"font":"comic","icons":7,"blocks":{"hue":"red","amount":900}}']) {
    expect(readAppearance(json), String(json)).toEqual(DEFAULT_APPEARANCE);
  }
});

test('one unknown choice keeps the others', () => {
  expect(readAppearance('{"font":"gone","icons":"only"}')).toEqual({ font: 'pixel', icons: 'only', blocks: null });
});
