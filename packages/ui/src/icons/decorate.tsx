/**
 * Symbols inside a description: a die before each roll, a symbol for each stat, and "Arcano"
 * followed by its symbol the first time a text names a damage type. Conditions get theirs from
 * RichText, since they're links. General terms (Foco, Alvo, Vantagem...) stay plain on purpose:
 * with a symbol on every one of them, no symbol meant anything.
 */
import type { ReactNode } from 'react';
import type { Content, Language } from '@wander/rules';
import type { LanguageState } from '../contexts.ts';
import { StatIcon } from './GameIcons.tsx';
import { Icon, Together, Word } from './Icon.tsx';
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

interface Finder {
  pattern: RegExp;
  /** The stat code of each abbreviation. */
  stats: Map<string, string>;
}

// Built once per read of the data and language, and shared by every card, like the keyword terms.
const finders = new WeakMap<Content, Map<Language, Finder>>();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function finderFor(content: Content, language: Language): Finder {
  const byLanguage = finders.get(content) ?? new Map<Language, Finder>();
  finders.set(content, byLanguage);
  const known = byLanguage.get(language);
  if (known) return known;
  // "Qualquer" is a common word, so the row that stands for any stat isn't looked for.
  const stats = new Map(content.stats.filter((s) => s.type !== 'any').map((s) => [(language === 'en' && s.abbr_en) || s.abbr_pt, s.code]));
  // The automatic translations shorten Spirit to SP, not to its real SPI.
  if (language === 'en') stats.set('SP', 'ESP');
  const longestFirst = [...stats.keys()].sort((a, b) => b.length - a.length).map(escape);
  // Each damage type is a group of its own (type0, type1...), which says which one matched.
  const types = DAMAGE[language].map(({ word, after, before }, i) => `${after ? `(?<=${after})` : ''}(?<type${i}>${word})${before ? `(?=${before})` : ''}`);
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:(?<dice>\\d*d(?:100|20|12|10|8|6|4))|(?<stat>${longestFirst.join('|')})|${types.join('|')})(?![\\p{L}\\p{N}])`, 'gu');
  const finder = { pattern, stats };
  byLanguage.set(language, finder);
  return finder;
}

/** `seen` holds the damage types and conditions this text already showed. Share one between the parts of a text. */
export function decorate(text: string, content: Content, { language, t }: LanguageState, seen: Set<IconName>): ReactNode[] {
  const { pattern, stats } = finderFor(content, language);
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
      put(match.index, word.length, <><StatIcon code={stats.get(stat)!} size="text" before /><Word>{word}</Word></>);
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
