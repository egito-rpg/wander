/** The sheet's numbers. Each one knows what it's made of, and shows it as an equation when pointed at (tips.tsx). */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Field, Numbers } from '@wander/rules';
import { Icon, useLanguage } from '@wander/ui';
import styles from './sheet.module.css';
import { useSheet } from './useSheet.ts';
import { useWords } from './useWords.ts';

const minus = (n: number) => (n < 0 ? `−${-n}` : String(n));
const digits = (typed: string, most: number) => typed.replace(/\D/g, '').slice(0, most);

/** The equation in words, for screen readers. */
function useSpoken(code: keyof Numbers) {
  const { d } = useSheet();
  const { source } = useWords();
  return d.numbers[code].terms.map((term) => `${term.value} ${source(term.from)}`).join(', ');
}

/** A final number the player can read but not type over. */
export function Total({ code }: { code: keyof Numbers }) {
  const { value, bonus } = useSheet().d.numbers[code];
  return <b className={styles.total} data-equation={code} data-bonus={(value < 0 ? -1 : Math.sign(bonus)) || undefined} tabIndex={0} aria-description={useSpoken(code)}>{minus(value)}</b>;
}

/** Typing in a number: it only counts on Enter or on leaving the field, and Escape gives up. */
export function useTyped(onDone: (typed: string) => void) {
  const [typed, setTyped] = useState<string | null>(null);
  return {
    typed,
    drop: () => setTyped(null),
    field: {
      inputMode: 'numeric' as const,
      onFocus: (e: { target: HTMLInputElement }) => e.target.select(),
      onChange: (e: { target: HTMLInputElement }) => setTyped(digits(e.target.value, 3)),
      onBlur: () => { if (typed !== null) onDone(typed); setTyped(null); },
      onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') setTyped(null);
      },
    },
  };
}

/**
 * A final number the player can type over. What's kept is the difference from what the sheet works out, so
 * the number still follows the equipment. Emptying it, or the arrow beside it, goes back to the sheet's.
 */
export function TotalField({ code, onType }: {
  code: Field;
  /** What typing does instead, while the number is being bought. */
  onType?: (wanted: number) => void;
}) {
  const { sheet, d, set } = useSheet();
  const { t } = useLanguage();
  const { stat } = useWords();
  const { value, bonus, terms } = d.numbers[code];
  const mine = sheet.adjust[code] ?? 0;
  const without = terms.reduce((sum, term) => sum + term.value, 0) - mine;
  const reset = () => set((next) => { delete next.adjust[code]; });
  const change = (wanted: number) => {
    if (onType) return onType(wanted);
    const by = Math.max(0, wanted) - without;
    set((next) => { if (by) next.adjust[code] = by; else delete next.adjust[code]; });
  };
  const { typed, drop, field } = useTyped((to) => (to || onType ? change(Number(to)) : reset()));
  return (
    <span className={styles.totalField}>
      {mine !== 0 && <button type="button" className={styles.back} aria-label={t('character.removeAdjustOf', { name: stat(code) })} data-tip={t('character.removeAdjust')} onClick={reset}><Icon name="undo" /></button>}
      <input
        className={styles.total} data-equation={code} data-bonus={Math.sign(bonus) || undefined} aria-label={stat(code)} aria-description={useSpoken(code)} value={typed ?? value} {...field}
        onKeyDown={(e) => {
          field.onKeyDown(e);
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
          e.preventDefault();
          drop();
          change(value + (e.key === 'ArrowUp' ? 1 : -1));
        }}
      />
    </span>
  );
}

/** A whole number that's only typed, like coins. */
export const Count = ({ value, onChange, name }: { value: number; onChange: (n: number) => void; name: string }) => (
  <input className={`${styles.total} ${styles.plain}`} aria-label={name} inputMode="numeric" value={value} onFocus={(e) => e.target.select()} onChange={(e) => onChange(Number(digits(e.target.value, 5)))} />
);

/** What there is to spend: how much is free, out of how much. */
export function Budget({ name, free, total, bad }: { name: string; free: ReactNode; total: ReactNode; bad?: boolean }) {
  const { t } = useLanguage();
  return (
    <div className={styles.budget} role="group" aria-label={name} data-bad={bad || undefined}>
      <div className={styles.pill}><strong>{name}</strong>{free}<b aria-hidden>/</b>{total}</div>
      <span>{t('character.free')}</span><span>{t('character.total')}</span>
    </div>
  );
}

export function PdLeft() {
  const { t } = useLanguage();
  return <span className={styles.left}><Icon name="book" /><Total code="PD" /> {t('character.pdFree')}</span>;
}

/** Whether any free PD number is on the screen. */
const pdInSight = () => [...document.querySelectorAll('[data-equation="PD"]')].some((el) => {
  const { top, bottom } = el.getBoundingClientRect();
  return top >= 0 && bottom <= window.innerHeight;
});
const PD_NEWS_MS = 2500;

/** Conhecimento gives PD, which is further down the sheet. When it changes with no PD in sight, this shows it at the bottom of the screen for a moment. */
export function PdNews() {
  const { d } = useSheet();
  const { t } = useLanguage();
  const knowledge = d.base.CON;
  const total = d.numbers.PDT.value;
  const before = useRef({ knowledge, total });
  /** All the PD there was before the changes being shown. */
  const [from, setFrom] = useState<number | null>(null);
  useEffect(() => {
    const was = before.current;
    before.current = { knowledge, total };
    if (was.knowledge !== knowledge && !pdInSight()) setFrom((now) => now ?? was.total);
  }, [knowledge, total]);
  useEffect(() => {
    if (from === null) return;
    const timer = setTimeout(() => setFrom(null), PD_NEWS_MS);
    return () => clearTimeout(timer);
  }, [from, knowledge]);
  const by = from === null ? 0 : total - from;
  return (
    <div role="status">
      {from !== null && (
        <div className={`${styles.window} ${styles.news}`}>
          <Icon name="book" size="large" />{t('character.pd')}
          <b>{minus(d.numbers.PD.value)} / {total}</b>
          {by !== 0 && <b key={by} className={styles.by} data-less={by < 0 || undefined}>{by < 0 ? minus(by) : `+${by}`}</b>}
        </div>
      )}
    </div>
  );
}

const NAMES = { PD: 'character.free', PDT: 'character.total', XP: 'character.free', POD: 'character.power' } as const;
/** What a final number is made of. */
export function Terms({ code }: { code: keyof Numbers }) {
  const { d } = useSheet();
  const { t } = useLanguage();
  const { source, stat } = useWords();
  const { terms, value } = d.numbers[code];
  const signed = (n: number) => (n < 0 ? `− ${-n}` : `+ ${n}`);
  return (
    <table className={styles.equation}>
      <tbody>{terms.map((term, i) => <tr key={i}><td>{i ? signed(term.value) : term.value}</td><th scope="row">{source(term.from)}</th></tr>)}</tbody>
      <tfoot><tr><td>= {minus(value)}</td><th scope="row">{code in NAMES ? t(NAMES[code as keyof typeof NAMES]) : stat(code)}</th></tr></tfoot>
    </table>
  );
}
