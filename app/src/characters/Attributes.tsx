/** The seven attributes in a row, with the way to buy, pick or roll them inside it. */
import { useState, type CSSProperties } from 'react';
import { ATTRIBUTES, fromDice, READY_VALUES, xpFor, type Attribute, type AttributeMethod } from '@wander/rules';
import { useLanguage } from '@wander/ui';
import { Budget, Count, Total, TotalField } from './numbers.tsx';
import { Button, StatIcon } from './parts.tsx';
import styles from './sheet.module.css';
import { useSheet } from './useSheet.ts';
import { useWords } from './useWords.ts';

const METHODS: AttributeMethod[] = ['points', 'ready', 'rolled'];
const READY = Object.keys(READY_VALUES) as (keyof typeof READY_VALUES)[];
const d6 = () => 1 + Math.floor(Math.random() * 6);

export function Attributes() {
  const { sheet, d, set } = useSheet();
  const { t } = useLanguage();
  const { stat } = useWords();
  const { method } = sheet;
  const xpLeft = d.numbers.XP.value;
  const [editing, setEditing] = useState(method === 'points' && xpLeft !== 0);
  /** The first of the two being swapped. */
  const [held, setHeld] = useState<Attribute | null>(null);
  const buying = editing && method === 'points';
  const swapping = editing && method !== 'points';
  const unrolled = method === 'rolled' && !sheet.dice.length;

  const buy = (a: Attribute, to: number) => set((next) => { next.values.points[a] = Math.max(0, to); });
  const swap = (a: Attribute) => {
    setHeld(held ? null : a);
    if (held && held !== a) set((next) => { const values = next.values[next.method]; [values[a], values[held]] = [values[held], values[a]]; });
  };
  const roll = () => {
    const dice = ATTRIBUTES.map((): [number, number] => [d6(), d6()]);
    setHeld(null);
    set((next) => { next.dice = dice; next.values.rolled = fromDice(dice); });
  };
  const isReady = (id: keyof typeof READY_VALUES) => {
    const sorted = (values: Record<Attribute, number>) => ATTRIBUTES.map((a) => values[a]).sort((x, y) => y - x).join();
    return sorted(d.base) === sorted(READY_VALUES[id]);
  };
  return (
    <>
      <header className={styles.attributesHead}>
        <h2>{t('character.attributes')}</h2>
        {editing ? (
          <>
            <div className={styles.switch} role="group" aria-label={t('character.method')}>
              {METHODS.map((id) => <button key={id} type="button" aria-pressed={method === id} onClick={() => { setHeld(null); set((next) => { next.method = id; }); }}>{t(`character.method.${id}`)}</button>)}
            </div>
            <div className={styles.row}>
              {method === 'ready' && READY.map((id) => <Button key={id} aria-pressed={isReady(id)} onClick={() => { setHeld(null); set((next) => { next.values.ready = { ...READY_VALUES[id] }; }); }}>{t(`character.ready.${id}`)}</Button>)}
              {method === 'rolled' && <Button icon="die" main={unrolled} onClick={roll}>{t(unrolled ? 'character.roll' : 'character.rollAgain')}</Button>}
              {swapping && !unrolled && <span className={styles.quiet}>{t('character.swapHint')}</span>}
              <Button main={!unrolled} onClick={() => { setHeld(null); setEditing(false); }}>{t('character.done')}</Button>
            </div>
          </>
        ) : <Button icon="quill" onClick={() => setEditing(true)}>{t('character.editAttributes')}</Button>}
      </header>
      <div className={styles.attributes}>
        <Budget name={t('character.xp')} bad={xpLeft < 0} free={<Total code="XP" />} total={<Count name={t('character.totalXp')} value={sheet.xp} onChange={(xp) => set((next) => { next.xp = xp; })} />} />
        {ATTRIBUTES.map((a, i) => {
          const base = d.base[a];
          const name = stat(a);
          return (
            <div key={a} className={styles.attribute} data-stat={a} data-held={held === a || undefined} style={{ '--at': i + 1 } as CSSProperties}>
              <span className={styles.medal} data-circle>
                <StatIcon code={a} size="large" />
                {swapping ? <output>{base}</output> : <TotalField code={a} onType={buying ? (to) => buy(a, to - (d.stats[a] - base)) : undefined} />}
              </span>
              <span className={styles.attributeName}>{name}</span>
              {buying && (
                <>
                  <button type="button" className={`${styles.step} ${styles.less}`} data-no-tip aria-label={t('character.lower', { name })} disabled={base === 0} onClick={() => buy(a, base - 1)}>−</button>
                  <button type="button" className={`${styles.step} ${styles.more}`} data-no-tip aria-label={t('character.raise', { name })} disabled={xpLeft < base + 1} onClick={() => buy(a, base + 1)}>+</button>
                  <span className={styles.costs}><span>{t('character.spentXp', { xp: xpFor(base) })}</span><span>{t('character.nextXp', { xp: base + 1 })}</span></span>
                </>
              )}
              {swapping && <button type="button" className={styles.swap} aria-label={t('character.swap', { name, value: base })} aria-pressed={held === a} disabled={unrolled} onClick={() => swap(a)} />}
            </div>
          );
        })}
      </div>
    </>
  );
}
