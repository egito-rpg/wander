/** How wide a text is in the page's own font, so a column can be as narrow as its texts allow. */
import { useEffect, useMemo, useReducer } from 'react';

/** A text's width in px. `strong`: in the weight of headers and names. */
export type Measure = (text: string, strong?: boolean) => number;

function pageMeasure(): Measure {
  const root = getComputedStyle(document.documentElement);
  const of = (name: string, fallback: string) => root.getPropertyValue(name).trim() || fallback;
  const spacing = getComputedStyle(document.body);
  const letter = parseFloat(spacing.letterSpacing) || 0;
  const word = parseFloat(spacing.wordSpacing) || 0;
  const canvas = document.createElement('canvas').getContext('2d')!;
  const font = `${of('--text-size', '15px')} ${of('--font-text', 'sans-serif')}`;
  const known = new Map<string, number>();
  return (text, strong = false) => {
    const key = `${strong ? 'b' : 'n'}${text}`;
    let width = known.get(key);
    if (width === undefined) {
      canvas.font = strong ? `${of('--text-strong', '600')} ${font}` : font;
      width = canvas.measureText(text).width + text.length * letter + (text.split(' ').length - 1) * word;
      known.set(key, width);
    }
    return width;
  };
}

/** Measures again when another font is picked in Aparência, or when a font finishes loading. */
export function useMeasure(): Measure {
  const [version, again] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const picked = new MutationObserver(again);
    picked.observe(document.documentElement, { attributes: true, attributeFilter: ['data-font'] });
    document.fonts.addEventListener('loadingdone', again);
    return () => {
      picked.disconnect();
      document.fonts.removeEventListener('loadingdone', again);
    };
  }, []);
  return useMemo(pageMeasure, [version]);
}
