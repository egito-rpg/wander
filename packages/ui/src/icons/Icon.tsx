/**
 * A symbol from icons.png. It's decoration for the words next to it, so screen readers skip
 * it. `tip` is what its tooltip says (see Tooltip.tsx), for anyone who doesn't know it yet.
 */
import type { CSSProperties, ReactNode } from 'react';
import { ICONS, INK, PER_ROW, type IconName } from './sheet.ts';
import styles from './Icon.module.css';

/**
 * "text" is 24px and as wide as its ink, for sentences. The others take their whole square:
 * "small" 24px, "large" 32px, "huge" 48px.
 */
export type IconSize = 'text' | 'small' | 'large' | 'huge';

export function Icon({ name, size = 'small', tip, before = false, die = false }: {
  name: IconName;
  size?: IconSize;
  tip?: string;
  /** Leaves a space before the word that follows. */
  before?: boolean;
  /** Rolls when the mouse is over it. */
  die?: boolean;
}) {
  const at = ICONS.indexOf(name);
  const [first, columns] = (size === 'text' && INK[name]) || [0, 16];
  const style = { '--column': at % PER_ROW, '--row': Math.floor(at / PER_ROW), '--first': first, '--columns': columns } as CSSProperties;
  return <i className={styles.icon} style={style} data-size={size} data-icon={name} data-tip={tip} data-before={before || undefined} data-die={die || undefined} aria-hidden="true" />;
}

/** Words that "Só símbolos" hides next to their symbol. Screen readers still get them. */
export const Word = ({ children }: { children: ReactNode }) => <span className={styles.word}>{children}</span>;

/** Words only screen readers get, for a symbol that stands alone. */
export const Spoken = ({ children }: { children: ReactNode }) => <span className={styles.spoken}>{children}</span>;

/** Keeps a symbol and its words on one line. */
export const Together = ({ children }: { children: ReactNode }) => <span className={styles.together}>{children}</span>;
