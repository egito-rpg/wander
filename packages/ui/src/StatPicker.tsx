/**
 * Picks stats by their symbol, in place of a dropdown: a native one can only hold text. It's a
 * button showing what's chosen, which opens the list. `inline` is the list alone, for a place
 * that is already a popup (a cell of the sheet view).
 */
import * as Popover from '@radix-ui/react-popover';
import { useId, useState, type KeyboardEvent } from 'react';
import { Stat } from './icons/GameIcons.tsx';
import { Icon } from './icons/Icon.tsx';
import { statIcon } from './icons/meanings.ts';
import { useLanguage } from './i18n/LanguageProvider.tsx';
import styles from './StatPicker.module.css';

interface StatPickerProps {
  id?: string;
  /** What's being picked, for screen readers: "Atributo". */
  label: string;
  /** Stat codes and names, in the order they show. */
  options: { value: string; label: string }[];
  /** The codes picked. */
  value: string[];
  onChange: (value: string[]) => void;
  /** Several can be picked, and the list stays open. */
  multiple?: boolean;
  /** Leaves out "Nenhum". */
  required?: boolean;
}

export function StatPicker({ inline, id, className, ...list }: StatPickerProps & { inline?: boolean; className?: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  if (inline) return <StatList {...list} />;
  const names = list.value.map((code) => list.options.find((o) => o.value === code)?.label ?? code).join(', ');
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger id={id} className={`${styles.trigger} ${className ?? ''}`} aria-label={`${list.label}: ${names || t('stat.none')}`}>
        {list.value.length ? list.value.map((code) => <Stat key={code} code={code} />) : <span className={styles.empty}>{t('editor.choose')}</span>}
      </Popover.Trigger>
      {/* Not in a portal: inside a modal dialog, the page behind it takes no clicks. */}
      <Popover.Content className={styles.popover} sideOffset={6} collisionPadding={12} align="start">
        <StatList {...list} onDone={() => setOpen(false)} />
      </Popover.Content>
    </Popover.Root>
  );
}

const COLUMNS = 2;
const MOVES: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS };
const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** The stats two by two. The arrows move, a letter goes to the next name starting with it, Enter or Space picks. */
function StatList({ label, options, value, onChange, multiple = false, required = false, onDone }: StatPickerProps & { onDone?: () => void }) {
  const { t } = useLanguage();
  const id = useId();
  const all = multiple || required ? options : [...options, { value: '', label: t('stat.none') }];
  const [at, setAt] = useState(() => Math.max(0, all.findIndex((o) => value.includes(o.value))));

  const pick = (code: string) => {
    if (multiple) return onChange(value.includes(code) ? value.filter((v) => v !== code) : [...value, code]);
    onChange(code ? [code] : []);
    onDone?.();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key in MOVES) {
      e.preventDefault();
      const next = at + MOVES[e.key];
      if (all[next]) setAt(next);
    } else if (e.key === ' ' || (e.key === 'Enter' && !multiple)) {
      e.preventDefault();
      pick(all[at].value);
    } else if (e.key === 'Enter') onDone?.();
  };
  // Not onKeyDown: the letter that opened this list in the sheet view gets here only as a keypress.
  const onKeyPress = (e: KeyboardEvent) => {
    if (e.key === ' ' || e.key.length !== 1) return;
    const letter = fold(e.key);
    const next = [...all.keys()].map((i) => (at + 1 + i) % all.length).find((i) => fold(all[i].label).startsWith(letter));
    if (next !== undefined) setAt(next);
  };

  return (
    <div role="listbox" tabIndex={0} className={styles.list} aria-label={label} aria-multiselectable={multiple || undefined} aria-activedescendant={`${id}-${at}`} onKeyDown={onKeyDown} onKeyPress={onKeyPress}>
      {all.map((o, i) => {
        const icon = statIcon(o.value);
        return (
          <div key={o.value} id={`${id}-${i}`} role="option" aria-selected={value.includes(o.value)} data-at={i === at || undefined} onClick={() => { setAt(i); pick(o.value); }}>
            {icon && <Icon name={icon} />}{o.label}
          </div>
        );
      })}
    </div>
  );
}
