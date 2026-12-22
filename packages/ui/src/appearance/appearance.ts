/**
 * What each person picks in Aparência: the font, whether symbols come with their names, and
 * the color of the blocks. It's remembered in this browser. The font and the symbols are
 * attributes on <html> that the stylesheets read, and the color replaces some of the theme's.
 */
import { blockColors, type BlockColor } from '../blockColors.ts';
import { cssVariables, THEMES, type ThemeName } from '../theme.ts';

export const FONTS = ['pixel', 'sans', 'serif'] as const;
export const ICON_MODES = ['names', 'only'] as const;

export interface Appearance {
  font: (typeof FONTS)[number];
  icons: (typeof ICON_MODES)[number];
  /** null: the theme's own colors. */
  blocks: BlockColor | null;
}

export const DEFAULT_APPEARANCE: Appearance = { font: 'pixel', icons: 'names', blocks: null };

const STORAGE_KEY = 'wander-appearance';
const STYLE_ID = 'wander-block-colors';

const inRange = (n: unknown, max: number): n is number => typeof n === 'number' && n >= 0 && n <= max;

/** The remembered choices. Anything missing or unknown is the default. */
export function readAppearance(json: string | null): Appearance {
  let saved: Partial<Appearance> | null = null;
  try {
    saved = JSON.parse(json ?? 'null');
  } catch {
    // Not something Wander wrote.
  }
  const { hue, amount } = saved?.blocks ?? {};
  return {
    font: FONTS.find((f) => f === saved?.font) ?? DEFAULT_APPEARANCE.font,
    icons: ICON_MODES.find((m) => m === saved?.icons) ?? DEFAULT_APPEARANCE.icons,
    blocks: inRange(hue, 360) && inRange(amount, 100) ? { hue, amount } : null,
  };
}

export function savedAppearance(): Appearance {
  try {
    return readAppearance(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function saveAppearance(appearance: Appearance) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance));
  } catch {
    // Not remembered, but the change still shows.
  }
}

/** Puts the choices on the page. The app calls it before its first render, so nothing changes under the reader. */
export function showAppearance({ font, icons, blocks }: Appearance) {
  document.documentElement.dataset.font = font;
  document.documentElement.dataset.icons = icons;
  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_ID;
    document.head.append(style);
  }
  // Both themes at once, so switching between them needs nothing from here.
  style.textContent = blocks
    ? (Object.keys(THEMES) as ThemeName[]).map((theme) => `:root[data-theme='${theme}'] {\n${cssVariables(blockColors(blocks, theme))}\n}`).join('\n')
    : '';
}
