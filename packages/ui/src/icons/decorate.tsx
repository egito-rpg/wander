/**
 * Symbols inside a description: a die before each roll, a symbol in place of each stat, and "Arcano"
 * followed by its symbol the first time a text names a damage type. Conditions get theirs from
 * RichText, since they're links. General terms (Foco, Alvo, Vantagem...) stay plain on purpose:
 * with a symbol on every one of them, no symbol meant anything.
 */
import { useMemo, type ReactNode } from 'react';
import type { Content, Language } from '@wander/rules';
import type { LanguageState } from '../contexts.ts';
import { useContent } from '../ContentProvider.tsx';
import { Stat } from './GameIcons.tsx';
import { Icon, Together } from './Icon.tsx';
import type { IconName } from './sheet.ts';

/** A word that also means something else only counts right after "Dano de" or right before "Damage". */
const DAMAGE: Record<Language, { word: string; icon: IconName; after?: string; before?: string }[]> = {
  pt: [
    { word: 'Arcan[oa]s?', icon: 'gem' },
    { word: 'Divin[oa]s?', icon: 'angel' },
    { word: 'Fogo', icon: 'fire' },
    { word: 'Gelo', icon: 'ice' },
    { word: 'Relâmpago', icon: 'zap' },
    { word: 'Trevas', icon: 'moon' },
    { word: 'Luz', icon: 'sun', after: 'Danos? de ' },
    { word: 'Vento', icon: 'wind', after: 'Danos? de ' },
    { word: 'Veneno', icon: 'venom', after: 'Danos? de ' },
    { word: 'Sangramento', icon: 'bloodDrop', after: 'Danos? de ' },
    { word: 'Cortantes?', icon: 'slash' },
    { word: 'Perfurantes?(?! \\()', icon: 'pierce' },
    { word: 'Contundentes?', icon: 'blunt' },
  ],
  en: [
    { word: 'Arcane', icon: 'gem' },
    { word: 'Divine', icon: 'angel' },
    { word: 'Fire', icon: 'fire' },
    { word: '(?:Ice|Cold)', icon: 'ice', before: ' Damage' },
    { word: 'Lightning', icon: 'zap' },
    { word: 'Dark(?:ness)?', icon: 'moon', before: ' Damage' },
    { word: 'Light', icon: 'sun', before: ' Damage' },
    { word: 'Wind', icon: 'wind', before: ' Damage' },
    { word: 'Poison', icon: 'venom', before: ' Damage' },
    { word: 'Bleed(?:ing)?', icon: 'bloodDrop', before: ' Damage' },
    { word: '(?:Slashing|Cutting)', icon: 'slash' },
    { word: 'Piercing', icon: 'pierce' },
    { word: '(?:Bludgeoning|Blunt)', icon: 'blunt' },
  ],
};

interface StatFinder {
  /** The stat code of each abbreviation. */
  stats: Map<string, string>;
  /** Any of them as a word of its own. An ID (CON-01) isn't one. */
  source: string;
  pattern: RegExp;
}

// Built once per read of the data (and language), and shared by every card, like the keyword terms.
const statFinders = new WeakMap<Content, StatFinder>();
const finders = new WeakMap<Content, Map<Language, RegExp>>();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = (source: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`, 'gu');

function statFinder(content: Content): StatFinder {
  const known = statFinders.get(content);
  if (known) return known;
  // Both languages at once: a text without English is shown in Portuguese. "Qualquer" is a
  // common word, so the row that stands for any stat isn't looked for.
  const stats = new Map(content.stats.filter((s) => s.type !== 'any').flatMap((s) => [s.code, s.abbr_pt, s.abbr_en].filter(Boolean).map((abbr) => [abbr, s.code] as const)));
  // The automatic translations shorten Spirit to SP, not to its real SPI.
  stats.set('SP', 'ESP');
  const longestFirst = [...stats.keys()].sort((a, b) => b.length - a.length).map(escape);
  const source = `(?<stat>${longestFirst.join('|')})(?!-\\d)`;
  const finder = { stats, source, pattern: word(source) };
  statFinders.set(content, finder);
  return finder;
}

function finderFor(content: Content, language: Language): RegExp {
  const byLanguage = finders.get(content) ?? new Map<Language, RegExp>();
  finders.set(content, byLanguage);
  const known = byLanguage.get(language);
  if (known) return known;
  // Each damage type is a group of its own (type0, type1...), which says which one matched.
  const types = DAMAGE[language].map(({ word, after, before }, i) => `${after ? `(?<=${after})` : ''}(?<type${i}>${word})${before ? `(?=${before})` : ''}`);
  const pattern = word(`(?<dice>\\d*d(?:100|20|12|10|8|6|4))|${statFinder(content).source}|${types.join('|')}`);
  byLanguage.set(language, pattern);
  return pattern;
}

/** A text with only its stats drawn, for places too small for every symbol. */
export function StatText({ text }: { text: string }) {
  const content = useContent();
  return useMemo(() => {
    const { pattern, stats } = statFinder(content);
    // The pattern has one group, so split() puts each abbreviation it found at an odd place.
    return text.split(pattern).map((part, i) => (i % 2 ? <Stat key={i} code={stats.get(part)!} size="text" /> : part));
  }, [text, content]);
}

/** `seen` holds the damage types and conditions this text already showed. Share one between the parts of a text. */
export function decorate(text: string, content: Content, { language, t }: LanguageState, seen: Set<IconName>): ReactNode[] {
  const pattern = finderFor(content, language);
  const { stats } = statFinder(content);
  const out: ReactNode[] = [];
  let last = 0;
  const put = (at: number, length: number, node: ReactNode) => {
    out.push(text.slice(last, at), <Together key={at}>{node}</Together>);
    last = at + length;
  };
  for (const match of text.matchAll(pattern)) {
    const [word] = match;
    const { dice, stat, ...types } = match.groups!;
    if (dice) {
      const [count, faces] = dice.split('d');
      put(match.index, word.length, <><Icon name={dieIcon(faces)} size="text" before die tip={t('dice.roll', { count: Number(count || 1), faces })} />{word}</>);
    } else if (stat) {
      put(match.index, word.length, <Stat code={stats.get(stat)!} size="text" />);
    } else {
      const { icon } = DAMAGE[language].find((_, i) => types[`type${i}`])!;
      if (seen.has(icon)) continue;
      seen.add(icon);
      put(match.index, word.length, <>{word} (<Icon name={icon} size="text" tip={word} />)</>);
    }
  }
  out.push(text.slice(last));
  return out;
}

/** The six-sided one is also the symbol for dice in general. */
const dieIcon = (faces: string) => (faces === '6' ? 'die' : `d${faces}`) as IconName;
