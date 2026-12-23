/**
 * What the sheet view says about the cell under the mouse, or the one the keyboard is on:
 * what a characteristic does, and the whole of a text its column cut short. It keeps its own
 * state, so moving the mouse over the sheet doesn't draw the sheet again.
 */
import type { ReactNode } from 'react';
import { HeldText, Icon, TipBox, useContent, useLanguage, useTipTarget } from '@wander/ui';
import styles from './editor.module.css';

/** The line of a characteristic, or a text that doesn't fit its cell. A symbol's own tooltip goes first. */
function tipTarget(on: Element): HTMLElement | null {
  const cell = on.closest<HTMLElement>('td[data-key]');
  // The mouse picks a cell by clicking it, which must not replace what hovering already shows.
  if (!cell || cell.dataset.editing || on.closest('[data-tip]')) return null;
  const line = on.closest<HTMLElement>('[data-characteristic]') ?? (on === cell ? cell.querySelector<HTMLElement>('[data-characteristic]') : null);
  if (line) return line;
  const shown = cell.querySelector<HTMLElement>('[data-cut]');
  return shown && shown.scrollWidth > shown.clientWidth ? shown : null;
}

/** `children`: a cell's whole content, by its row and column. */
export function SheetTip({ children }: { children: (id: string, key: string) => ReactNode }) {
  const target = useTipTarget(tipTarget);
  const content = useContent();
  const { t } = useLanguage();
  if (!target?.isConnected) return null;
  const { characteristic: held, value } = target.dataset;
  if (held) {
    const characteristic = content.characteristic.find((c) => c.id === held);
    if (!characteristic) return null;
    return (
      <TipBox key={`${held} ${value}`} target={target} long>
        <div>
          {characteristic.on_crit && <p className={styles.tipTitle}><Icon name="spark" size="text" before />{t('card.onCrit')}</p>}
          <HeldText held={{ characteristic, value: value ? Number(value) : null }} level={1} />
        </div>
      </TipBox>
    );
  }
  const cell = target.closest<HTMLElement>('td')!;
  return <TipBox target={target} long><div className={styles.tipText}>{children(cell.parentElement!.dataset.id!, cell.dataset.key!)}</div></TipBox>;
}
