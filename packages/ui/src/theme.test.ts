import { expect, test } from 'vitest';
import { blockColors } from './blockColors.ts';
import { THEMES, type ColorName, type Palette, type ThemeName } from './theme.ts';

/** WCAG 2.2 relative luminance and contrast ratio (https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio). */
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** What text sits on: the top and bottom of a window, and a field or button inside it. Nothing is written straight on the page. */
const BACKGROUNDS = ['windowTop', 'windowBottom', 'sunken'] as const satisfies ColorName[];

/** Text color, what it sits on, and the ratio it needs (4.5 for body text, AA). */
const PAIRS: [ColorName, readonly ColorName[], number][] = [
  ['txt', BACKGROUNDS, 7],
  ['heading', BACKGROUNDS, 7],
  ['muted', BACKGROUNDS, 4.5],
  ['accent', BACKGROUNDS, 4.5],
  ['link', BACKGROUNDS, 4.5],
  ['good', BACKGROUNDS, 4.5],
  ['bad', BACKGROUNDS, 4.5],
  ['warn', BACKGROUNDS, 4.5],
  ['scaled', BACKGROUNDS, 4.5],
  ['txt', ['raised'], 7],
  ['onAccent', ['accent'], 4.5],
];

const themes = Object.entries(THEMES) as [ThemeName, Palette][];

function expectReadable(palette: Palette, note = '') {
  for (const [text, backgrounds, minimum] of PAIRS) {
    for (const background of backgrounds) {
      expect(contrast(palette[text], palette[background]), `${text} on ${background} ${note}`).toBeGreaterThanOrEqual(minimum);
    }
  }
}

test.each(themes)('text reads on the %s theme', (_, palette) => expectReadable(palette));

test.each(themes)('text reads on the %s theme with any block color from Aparência', (theme, palette) => {
  for (let hue = 0; hue < 360; hue += 10) {
    for (const amount of [0, 25, 50, 75, 100]) {
      expectReadable({ ...palette, ...blockColors({ hue, amount }, theme) }, `(hue ${hue}, intensity ${amount})`);
    }
  }
});
