/** The "Aparência" button and its menu: the site's font, its symbols, and the color of its blocks. */
import { useId, useRef, useState, type CSSProperties, type ToggleEvent } from 'react';
import { blockColors, hueColor, type BlockColor } from '../blockColors.ts';
import { Icon, Together } from '../icons/Icon.tsx';
import { useLanguage } from '../i18n/LanguageProvider.tsx';
import type { MessageKey } from '../i18n/messages.ts';
import { useTheme } from '../ThemeProvider.tsx';
import { THEMES } from '../theme.ts';
import { DEFAULT_APPEARANCE, FONTS, ICON_MODES, saveAppearance, savedAppearance, showAppearance, type Appearance } from './appearance.ts';
import styles from './AppearanceMenu.module.css';

const PRESETS: [name: MessageKey, color: BlockColor | null][] = [
  ['appearance.default', null],
  ['appearance.blue', { hue: 264, amount: 90 }],
  ['appearance.purple', { hue: 305, amount: 65 }],
  ['appearance.wine', { hue: 5, amount: 70 }],
  ['appearance.leather', { hue: 60, amount: 65 }],
  ['appearance.forest', { hue: 150, amount: 60 }],
  ['appearance.sea', { hue: 215, amount: 80 }],
  ['appearance.stone', { hue: 0, amount: 0 }],
];
/** Where the sliders sit while the theme's own colors are on: about what those are. */
const NEAR_DEFAULT: BlockColor = { hue: 287, amount: 20 };
/** How strong a color starts when the first thing moved is the hue. */
const FIRST_AMOUNT = 60;

const track = (colors: string[]) => ({ '--track': `linear-gradient(90deg, ${colors.join(', ')})` }) as CSSProperties;

export function AppearanceMenu({ className }: { className?: string }) {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const [chosen, setChosen] = useState(savedAppearance);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const { font, icons, blocks } = chosen;
  const shown = blocks ?? NEAR_DEFAULT;
  const lightness = theme === 'dark' ? 0.5 : 0.75;

  const choose = (next: Appearance) => {
    setChosen(next);
    showAppearance(next);
    saveAppearance(next);
  };

  /** Under its button, inside the window, scrolling when it's taller than what's left. */
  const place = (e: ToggleEvent) => {
    if (e.newState !== 'open') return;
    const at = button.current!.getBoundingClientRect();
    const el = menu.current!;
    const right = document.documentElement.clientWidth - el.offsetWidth - 12;
    el.style.top = `${at.bottom + 14}px`;
    el.style.maxHeight = `${window.innerHeight - at.bottom - 28}px`;
    el.style.left = `${Math.max(12, Math.min(at.right - el.offsetWidth, right))}px`;
  };

  return (
    <>
      <button ref={button} type="button" className={className} popoverTarget={id}><Icon name="palette" />{t('appearance.open')}</button>
      <div ref={menu} id={id} popover="auto" className={styles.menu} role="dialog" aria-label={t('appearance.open')} onToggle={place}>
        <h2 id={`${id}-font`}>{t('appearance.font')}</h2>
        <div className={styles.fonts} role="group" aria-labelledby={`${id}-font`}>
          {FONTS.map((f) => (
            <button key={f} type="button" className={styles[f]} aria-pressed={f === font} onClick={() => choose({ ...chosen, font: f })}>{t(`appearance.font.${f}`)}</button>
          ))}
        </div>
        <p className={styles.sample}>{t('appearance.sample')}</p>

        <h2 id={`${id}-icons`}>{t('appearance.icons')}</h2>
        <div className={styles.icons} role="group" aria-labelledby={`${id}-icons`}>
          {ICON_MODES.map((mode) => (
            <button key={mode} type="button" aria-pressed={mode === icons} onClick={() => choose({ ...chosen, icons: mode })}>
              <Together><Icon name="drop" />{mode === 'names' && ` ${t('appearance.icons.example')}`}</Together> {t(`appearance.icons.${mode}`)}
            </button>
          ))}
        </div>

        <h2 id={`${id}-blocks`}>{t('appearance.blocks')}</h2>
        <div className={styles.presets} role="group" aria-labelledby={`${id}-blocks`}>
          {PRESETS.map(([name, color]) => {
            const { windowTop, windowBottom } = { ...THEMES[theme], ...(color && blockColors(color, theme)) };
            return (
              <button key={name} type="button" aria-pressed={color?.hue === blocks?.hue && color?.amount === blocks?.amount} onClick={() => choose({ ...chosen, blocks: color })}>
                <span className={styles.preview} style={{ background: `linear-gradient(${windowTop}, ${windowBottom})` }} />{t(name)}
              </button>
            );
          })}
        </div>
        <label>
          {t('appearance.hue')}
          <input type="range" min="0" max="359" value={shown.hue} style={track(Array.from({ length: 13 }, (_, i) => hueColor(lightness, i * 30, 0.8, 0.15)))}
            onChange={(e) => choose({ ...chosen, blocks: { hue: Number(e.target.value), amount: blocks?.amount || FIRST_AMOUNT } })} />
        </label>
        <label>
          {t('appearance.amount')}
          <input type="range" min="0" max="100" value={shown.amount} style={track([hueColor(lightness, shown.hue, 0), hueColor(lightness, shown.hue, 1, 0.2)])}
            onChange={(e) => choose({ ...chosen, blocks: { hue: shown.hue, amount: Number(e.target.value) } })} />
        </label>

        <div className={styles.actions}>
          <button type="button" disabled={!blocks && font === DEFAULT_APPEARANCE.font && icons === DEFAULT_APPEARANCE.icons} onClick={() => choose(DEFAULT_APPEARANCE)}>{t('appearance.reset')}</button>
          <button type="button" popoverTarget={id} popoverTargetAction="hide">{t('appearance.close')}</button>
        </div>
      </div>
    </>
  );
}
