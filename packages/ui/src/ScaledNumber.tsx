/**
 * A number that changes with the level of a weapon or an item, already worked out, in a
 * color of its own. Its tooltip says how it grows ("2 por Nível da Arma"). A die is rolled
 * once and its result multiplied ("1d10 × 2"), so its tooltip is "1d10 × Nível da Arma".
 */
import type { ReactNode } from 'react';
import { useLanguage } from './i18n/LanguageProvider.tsx';
import styles from './ScaledNumber.module.css';

/** What has the level a number follows. */
export type LevelOwner = 'weapon' | 'item';

/** `children` is the number at this level, `each` the one at level 1, `rolled` marks a die. */
export function ScaledNumber({ each, rolled = false, of = 'weapon', children }: { each: string | number; rolled?: boolean; of?: LevelOwner; children: ReactNode }) {
  const { t } = useLanguage();
  return <ScaledText tip={t(rolled ? 'card.timesLevel' : 'card.perLevel', { value: each, level: t(`card.levelOf.${of}`) })}>{children}</ScaledText>;
}

/** For what grows in another way, like a price: the tooltip is written by the caller. */
export function ScaledText({ tip, children }: { tip: string; children: ReactNode }) {
  return <span className={styles.scaled} data-tip={tip} tabIndex={0}>{children}</span>;
}
