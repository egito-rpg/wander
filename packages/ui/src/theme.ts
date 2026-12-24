/**
 * Every color in Wander, for both themes, in one place.
 *
 * ── Editing this file ──────────────────────────────────────────────────────────
 *
 * Change a value between the quotes and save. The color updates everywhere it's used.
 * Any CSS color works: '#151515', 'white', 'rgb(0 0 0 / 0.5)'.
 *
 * The colors of the blocks can also be changed by each person in Aparência, which
 * replaces some of these (blockColors.ts).
 *
 * Both palettes have the same names on the left. TypeScript refuses a light palette
 * missing a name the dark one has, so the themes can't drift apart. Don't rename the
 * names: the stylesheets ask for each color by it (`var(--color-txt)`).
 *
 * theme.test.ts measures text contrast in both palettes, so a change that makes text
 * hard to read fails the tests.
 */

export const dark = {
  /* ── the page ──────────────────────────────────────────────────────────────── */

  /** Behind everything. The camp replaces it with the color of its ground. */
  bg: '#302d31',
  /** Body text. */
  txt: '#e4e8f0',
  /** Names, titles and numbers. */
  heading: '#f3f5fa',
  /** Quieter text: labels, IDs, captions. */
  muted: '#c6c8da',

  /* ── windows ───────────────────────────────────────────────────────────────── */

  /** The top of a window or card, which fades into `windowBottom`. */
  windowTop: '#35334b',
  windowBottom: '#22202f',
  /** The light line around a window or button, and the dark one around that. */
  line: '#ccd3e0',
  edge: '#08070c',
  /** The skill tree's buttons and small map. */
  raised: '#2b2939',
  /** Inside a window: fields, buttons, a skill's costs. */
  sunken: '#1a1824',
  /** Around fields, and the dashed lines between parts. */
  border: '#8582a4',

  /* ── emphasis ──────────────────────────────────────────────────────────────── */

  /** Wander's gold: the active tab, the main button, the open row. */
  accent: '#f4c878',
  /** Text on top of an `accent` fill. */
  onAccent: '#221a0a',
  /** Links and keywords. */
  link: '#9fc2ff',

  /* ── game meaning ──────────────────────────────────────────────────────────── */

  /** A Facilidade, a stat raised by a modifier. */
  good: '#86d694',
  /** A Complicação, a stat lowered by a modifier. */
  bad: '#ffb3a5',
  /** A draft or playtest badge. */
  warn: '#f4c878',
  /** A number that grows with the weapon's level. */
  scaled: '#9be3d6',
  /** A box marked with Fadiga, a Ferida, Motivação or burned Mana. */
  fatigue: '#17472b',
  wounds: '#5a1522',
  motivation: '#2d5bb8',
  mana: '#1b3264',

  /* ── overlays ──────────────────────────────────────────────────────────────── */

 /** Dims the page behind a confirmation dialog. */
  backdrop: 'rgb(8 7 12 / 0.7)',
} as const satisfies Record<string, string>;

export type ColorName = keyof typeof dark;
export type Palette = Record<ColorName, string>;

export const light: Palette = {
  bg: '#899149',
  txt: '#1d1e31',
  heading: '#14152a',
  muted: '#3f425c',

  windowTop: '#f7f8fc',
  windowBottom: '#e3e7f1',
  line: '#3a3c60',
  edge: '#f7f8fc',
  raised: '#edeff6',
  sunken: '#d5dbe9',
  border: '#6d7295',

  accent: '#7c4a00',
  onAccent: '#ffffff',
  link: '#1c4a9c',

  good: '#1d6632',
  bad: '#9c2a1a',
  warn: '#7c4a00',
  scaled: '#0a5a5e',
  fatigue: '#a9dba0',
  wounds: '#ff9ea2',
  motivation: '#86b0ff',
  mana: '#b9d3f5',

  backdrop: 'rgb(30 30 60 / 0.5)',
};

export const THEMES = { dark, light } as const;
export type ThemeName = keyof typeof THEMES;

/* ─────────────────────────────────────────────────────────────────────────────── */
/* Below here is plumbing. Nothing to edit.                                        */
/* ─────────────────────────────────────────────────────────────────────────────── */

/** Where the chosen theme is remembered. */
export const THEME_STORAGE_KEY = 'wander-theme';

/** `onAccent` -> `on-accent`, so CSS gets the dashed names it expects. */
const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Theme colors as CSS custom properties, one per line. */
export const cssVariables = (palette: Partial<Palette>) =>
  Object.entries(palette)
    .map(([name, value]) => `  --color-${kebab(name)}: ${value};`)
    .join('\n');

const block = (selector: string, palette: Palette, scheme: ThemeName) => `${selector} {\n  color-scheme: ${scheme};\n${cssVariables(palette)}\n}`;

/**
 * Both palettes as CSS custom properties, chosen by the `data-theme` attribute on
 * <html>. The app's index.html gets this in its <head>, so `var(--color-bg)` works in
 * every stylesheet and the palettes above are the only place a color is written.
 */
export const themeCss = [block(':root, :root[data-theme="dark"]', dark, 'dark'), block(':root[data-theme="light"]', light, 'light')].join('\n');

/**
 * Runs in <head> before the page paints: the remembered theme, else the system's, set
 * on <html>. Without it the page would flash dark before switching to a remembered light.
 */
export const themeScript = `(function () {
  var theme;
  try { theme = localStorage.getItem('${THEME_STORAGE_KEY}'); } catch (e) {}
  if (theme !== 'light' && theme !== 'dark') theme = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
})();`;
