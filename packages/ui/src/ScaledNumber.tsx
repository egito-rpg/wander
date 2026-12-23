/**
 * A number that multiplies by the weapon's level, already multiplied, in a color of its own.
 * Its tooltip says what each level gives ("2 por Nível da Arma"). A die is rolled once and
 * its result multiplied ("1d10 × 2"), so its tooltip says that instead ("1d10 × Nível da Arma").
 */
import { useLanguage } from './i18n/LanguageProvider.tsx';
import styles from './ScaledNumber.module.css';

/** `children` is the number at this level, `each` the one at level 1, `rolled` marks a die. */
export function ScaledNumber({ each, rolled = false, children }: { each: string | number; rolled?: boolean; children: string | number }) {
  const { t } = useLanguage();
  return <span className={styles.scaled} data-tip={t(rolled ? 'card.timesLevel' : 'card.perLevel', { value: each })} tabIndex={0}>{children}</span>;
}
