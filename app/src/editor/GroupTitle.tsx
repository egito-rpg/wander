/** The words, and the symbol if there is one, on the divider above a group of rows. */
import type { ContentType, Tables } from '@wander/content';
import { Icon, useLanguage } from '@wander/ui';
import { groupTitle } from './arrange.ts';
import styles from './editor.module.css';

export function GroupTitle({ type, group, value, tables }: { type: ContentType; group: string; value: string; tables: Tables }) {
  const { language } = useLanguage();
  const title = groupTitle(type, group, value, tables, language);
  return title && <span className={styles.groupTitle}>{title.icon && <Icon name={title.icon} />}{title.name}</span>;
}
