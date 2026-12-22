/**
 * The colors of Wander's blocks (windows, cards, fields) from the two choices in Aparência:
 * a hue (0 to 360) and an intensity (0 to 100).
 *
 * Each color keeps a set lightness, so text stays readable whatever the choice
 * (theme.test.ts measures it). Intensity is a share of the strongest color a screen can show
 * at that lightness, so the slider does something for every hue. The math is OKLCH to sRGB
 * (https://bottosson.github.io/posts/oklab/).
 */
import type { Palette, ThemeName } from './theme.ts';

export interface BlockColor {
  hue: number;
  amount: number;
}

function linearRgb(lightness: number, chroma: number, hue: number) {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** The strongest color a screen can show at this lightness and hue. */
function strongest(lightness: number, hue: number) {
  let low = 0;
  let high = 0.4;
  for (let i = 0; i < 16; i++) {
    const middle = (low + high) / 2;
    if (linearRgb(lightness, middle, hue).every((v) => v >= -1e-4 && v <= 1.0001)) low = middle;
    else high = middle;
  }
  return low;
}

/** `share` (0 to 1) of the strongest color, never above `limit`. */
export function hueColor(lightness: number, hue: number, share: number, limit = 0.4) {
  const channels = linearRgb(lightness, Math.min(strongest(lightness, hue) * share, limit), hue).map((v) => {
    const x = Math.min(1, Math.max(0, v));
    return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
  });
  return `#${channels.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** The theme colors a choice replaces. The others stay as theme.ts has them. */
export function blockColors({ hue, amount }: BlockColor, theme: ThemeName): Partial<Palette> {
  const s = amount / 100;
  const color = (lightness: number, share = s, limit?: number) => hueColor(lightness, hue, share, limit);
  if (theme === 'dark') {
    return {
      windowTop: color(0.34, s, 0.15),
      windowBottom: color(0.25, s, 0.11),
      raised: color(0.29, s, 0.12),
      sunken: color(0.205, s * 0.8, 0.07),
      border: color(0.62, s * 0.5, 0.09),
      muted: color(0.84, s * 0.4, 0.03),
    };
  }
  return {
    windowTop: color(0.98 - 0.025 * s),
    windowBottom: color(0.925 - 0.035 * s, s, 0.08),
    raised: color(0.95 - 0.03 * s, s, 0.06),
    sunken: color(0.89 - 0.01 * s, s, 0.09),
    border: color(0.56, s * 0.5, 0.09),
    muted: color(0.38, s * 0.5, 0.06),
    line: color(0.37, s * 0.6, 0.1),
  };
}
