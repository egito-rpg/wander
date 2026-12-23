/**
 * A description with its keywords turned into popovers. Tapping or clicking a keyword
 * opens a small card with its explanation and, for keywords, a link to the rules
 * section. Popovers open on tap, not hover, so they work the same on a phone.
 *
 * Dice, stats, damage types and conditions also get their symbols (icons/decorate.tsx).
 *
 * An equipment's or item's texts have numbers that depend on its level and value (`[2/nível]`, `[X]`,
 * see splitNumbers in @wander/rules), shown already worked out.
 *
 * Line breaks in the text are kept. The popover's own text has only its stats drawn: nesting popovers
 * inside popovers would make a phone screen unusable.
 */
import * as Popover from '@radix-ui/react-popover';
import { Fragment, useMemo } from 'react';
import { inLanguage, rollAt, splitNumbers, type TextNumber } from '@wander/rules';
import { useContent } from './ContentProvider.tsx';
import { decorate, StatText } from './icons/decorate.tsx';
import { Icon, Together } from './icons/Icon.tsx';
import { iconOf } from './icons/meanings.ts';
import type { IconName } from './icons/sheet.ts';
import { useLanguage } from './i18n/LanguageProvider.tsx';
import { formatNumber } from './i18n/messages.ts';
import { keywordTerms, splitKeywords, type Segment, type Term } from './keywords.ts';
import { ScaledNumber, type LevelOwner } from './ScaledNumber.tsx';
import styles from './RichText.module.css';

/** What the numbers in the text of a characteristic or an item depend on. */
export interface TextNumbers {
  level: number;
  /** What X stands for, or null to leave it as an X. */
  value: number | null;
  /** What the level is of: a weapon unless it says. */
  of?: LevelOwner;
}

export function RichText({ text, exclude, numbers }: {
  text: string;
  /** The row's own ID, so its name doesn't link to itself. */
  exclude?: string;
  numbers?: TextNumbers;
}) {
  const content = useContent();
  const reader = useLanguage();
  const { language } = reader;
  const terms = useMemo(() => keywordTerms(content, language), [content, language]);
  const { level, value = null, of } = numbers ?? {};
  const parts = useMemo(
    () => (level ? splitNumbers(text, value) : [text]).flatMap<Segment | TextNumber>((part) => (typeof part === 'string' ? splitKeywords(part, terms, exclude) : [part])),
    [text, terms, exclude, level, value],
  );
  // Which symbols the text already showed, so each damage type gets its own only once.
  const seen = new Set<IconName>();
  return (
    <span className={styles.text}>
      {parts.map((segment, i) => {
        if (typeof segment === 'string') return <Fragment key={i}>{decorate(segment, content, reader, seen)}</Fragment>;
        if ('amount' in segment) return <NumberInText key={i} number={segment} level={level!} of={of} />;
        const { term, text: label } = segment;
        const icon = term.type === 'condition' ? iconOf(content.condition.find((c) => c.id === term.id)!.name) : undefined;
        if (icon) seen.add(icon);
        return <Together key={i}><KeywordPopover term={term} label={label} />{icon && <> (<Icon name={icon} size="text" tip={label} />)</>}</Together>;
      })}
    </span>
  );
}

function NumberInText({ number: { amount, roll, scales }, level, of }: { number: TextNumber; level: number; of?: LevelOwner }) {
  const content = useContent();
  const reader = useLanguage();
  const { language } = reader;
  if (roll) {
    const shown = decorate(rollAt(roll, scales ? level : 1), content, reader, new Set());
    return scales ? <Together><ScaledNumber each={roll} rolled of={of}>{shown}</ScaledNumber></Together> : shown;
  }
  const show = (n: number) => (amount === null ? 'X' : formatNumber(n, language));
  return scales ? <ScaledNumber each={show(amount ?? 0)} of={of}>{show((amount ?? 0) * level)}</ScaledNumber> : show(amount ?? 0);
}

function KeywordPopover({ term, label }: { term: Term; label: string }) {
  const content = useContent();
  const { language, t } = useLanguage();
  const info = describe(term);

  function describe({ type, id }: Term): { title: string; body: string; url: string } {
    if (type === 'keyword') {
      const k = content.keyword.find((row) => row.id === id)!;
      return {
        title: language === 'en' && k.name_en ? k.name_en : k.name_pt,
        body: language === 'en' && k.description_en ? k.description_en : k.description_pt,
        url: language === 'en' && k.url_en ? k.url_en : k.url_pt,
      };
    }
    if (type === 'condition') {
      const c = content.condition.find((row) => row.id === id)!;
      return {
        title: inLanguage(content, language, { tab: 'Conditions', id, field: 'name' }, c.name, c.name_en),
        body: inLanguage(content, language, { tab: 'Conditions', id, field: 'description' }, c.description, c.description_en),
        url: c.rule_url,
      };
    }
    const s = content.skillsById.get(id)!;
    return {
      title: inLanguage(content, language, { tab: 'Skills', id, field: 'name' }, s.name, s.name_en),
      body: inLanguage(content, language, { tab: 'Skills', id, field: 'description' }, s.description, s.description_en),
      url: '',
    };
  }

  return (
    <Popover.Root>
      <Popover.Trigger className={styles.keyword} data-type={term.type}>
        {label}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className={styles.popover} sideOffset={6} collisionPadding={12}>
          <strong className={styles.title}>{info.title}</strong>
          {info.body && <p className={styles.body}><StatText text={info.body} /></p>}
          {info.url && (
            <a className={styles.link} href={info.url} target="_blank" rel="noreferrer">
              {t('card.rules')}
            </a>
          )}
          <Popover.Arrow className={styles.arrow} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
