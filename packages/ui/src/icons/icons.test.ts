import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ICONS, PER_ROW } from './sheet.ts';
import { pictureOf, PICTURES } from './skillPictures.ts';

/** Width and height, from the start of a PNG file (https://www.w3.org/TR/png-3/#11IHDR). */
function sizeOf(file: string) {
  const png = readFileSync(new URL(file, import.meta.url));
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

test('the sheet has a cell for every name, and its big copy matches it', () => {
  const [width, height] = sizeOf('./icons.png');
  expect(width).toBe(PER_ROW * 16);
  expect(height % 16).toBe(0);
  expect((height / 16) * PER_ROW).toBeGreaterThanOrEqual(ICONS.length);
  expect(new Set(ICONS).size).toBe(ICONS.length);
  expect(sizeOf('./icons-3x.png')).toEqual([width * 3, height * 3]);
});

test('every skill gets one of the pictures', () => {
  const [width, height] = sizeOf('./skills.png');
  expect(width / height).toBe(PICTURES);
  for (let n = 1; n <= 400; n++) {
    const picture = pictureOf({ id: `HAB-${String(n).padStart(4, '0')}`, categories: ['Magia', 'Cura'], discipline_id: 'ARC' });
    expect(Number.isInteger(picture) && picture >= 0 && picture < PICTURES, `HAB-${n}`).toBe(true);
  }
});

test('a skill without a picture of its own goes by its tag, then its discipline', () => {
  expect(pictureOf({ id: 'HAB-9999', categories: ['Magia', 'Cura'], discipline_id: 'ARC' })).toBe(1);
  expect(pictureOf({ id: 'HAB-9999', categories: ['Magia'], discipline_id: 'ARC' })).toBe(15);
  expect(pictureOf({ id: 'NOVO', categories: [], discipline_id: '' })).toBe(96);
});
