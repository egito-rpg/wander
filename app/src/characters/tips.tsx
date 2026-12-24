/** The sheet's tooltips: what an attribute or resource is, what a number is made of, and what a characteristic does. */
import { signedPd, type Numbers } from '@wander/rules';
import { iconOf, RichText, statIcon, TipBox, Tooltip, useContent, useLanguage, useTipTarget, type MessageKey } from '@wander/ui';
import { Terms } from './numbers.tsx';
import { StatIcon } from './parts.tsx';
import styles from './sheet.module.css';
import { useSheet } from './useSheet.ts';
import { useWords } from './useWords.ts';

const CODES = ['FIS', 'TEC', 'SEN', 'CON', 'INF', 'INS', 'ESP', 'POD', 'VIG', 'VID', 'ESPE', 'MANA', 'DES'] as const;
type Code = (typeof CODES)[number];
/** The names that aren't a stat's own. A resource shows with what goes against it. */
const TITLES: Partial<Record<Code, MessageKey>> = { POD: 'character.power', VIG: 'character.pair.VIG', VID: 'character.pair.VID', ESPE: 'character.pair.ESPE' };

/** What each symbol stands for. Deslocamento's boot is also a tag's, so only its own circle tells about it. */
const BY_ICON: Record<string, Code> = {
  ...Object.fromEntries(CODES.filter((code) => code !== 'DES' && statIcon(code)).map((code) => [statIcon(code)!, code])),
  [iconOf('Fadiga')!]: 'VIG', [iconOf('Ferida')!]: 'VID', [iconOf('Motivação')!]: 'ESPE', burnedMana: 'MANA',
};
const codeOf = (on: HTMLElement) => (on.closest<HTMLElement>('[data-stat]')?.dataset.stat ?? BY_ICON[on.dataset.icon ?? '']) as Code | undefined;

/** The one symbol inside something that has a name tip, so its word and the keyboard reach it too. */
const named = (on: Element) => {
  const icons = on.closest('[data-tip]')?.querySelectorAll<HTMLElement>('[data-icon]');
  return icons?.length === 1 ? icons[0] : null;
};
/** On the attribute list, its circle: all of it, and nothing around it. On a phone there's no circle, so the whole row. */
const circle = (on: Element, stat: HTMLElement) => {
  const round = stat.querySelector<HTMLElement>('[data-circle]')!;
  if (!round.getClientRects().length) return stat;
  // The button that swaps two attributes lies over the circle.
  return round.contains(on) || on instanceof HTMLButtonElement ? round : null;
};
const findStat = (on: Element) => {
  if (on.closest('[data-no-tip]')) return null;
  const stat = on.closest<HTMLElement>('[data-stat]');
  if (stat) return on.closest('[data-tip]') ? null : circle(on, stat);
  if (on.closest('[data-equation]')) return null;
  return [on.closest<HTMLElement>('[data-icon]'), named(on)].find((el) => el && codeOf(el)) ?? null;
};
/** An attribute's own tooltip has its equation already. */
const findEquation = (on: Element) => (on.closest('[data-stat]') ? null : on.closest<HTMLElement>('[data-equation]'));
const findCharacteristic = (on: Element) => on.closest<HTMLElement>('[data-characteristic]');
const findLevel = (on: Element) => on.closest<HTMLElement>('[data-level]');

function StatTip({ code, equation }: { code: Code; equation: boolean }) {
  const { t } = useLanguage();
  const { stat } = useWords();
  const title = TITLES[code];
  return (
    <div className={styles.statTip}>
      <strong>{statIcon(code) && <StatIcon code={code} />}{title ? t(title) : stat(code)}</strong>
      <p>{t(`character.tip.${code}`)}</p>
      <p>{t(`character.tip.${code}.rules`)}</p>
      {equation && <Terms code={code} />}
    </div>
  );
}

/** What the characteristic being pointed at does. */
function CharacteristicTip({ target }: { target: HTMLElement }) {
  const characteristic = useContent().characteristic.find((c) => c.id === target.dataset.characteristic);
  const { name, text } = useWords();
  if (!characteristic) return null;
  const { value } = target.dataset;
  return (
    <div className={styles.statTip}>
      <strong>{name('Characteristics', characteristic)}</strong>
      <p><RichText text={text('Characteristics', characteristic)} numbers={{ level: 1, value: value ? Number(value) : null }} /></p>
    </div>
  );
}

/** What the Facilidade or Complicação being pointed at does. */
function LevelTip({ id }: { id: string }) {
  const level = useContent().traitLevelsById.get(id);
  const { d } = useSheet();
  const { trait, tier, text } = useWords();
  if (!level) return null;
  return (
    <div className={styles.statTip}>
      <strong><b className={styles.pd} data-kind={d.pdOf(level) < 0 ? 'facilidade' : 'complicacao'}>{signedPd(d.pdOf(level))}</b>{trait(level)} {tier(level)}</strong>
      <p><RichText text={text('TraitLevels', level)} /></p>
    </div>
  );
}

/** Wander's tooltip, or one of the longer ones, never both. */
export function Tips() {
  const { d } = useSheet();
  const stat = useTipTarget(findStat);
  const equation = useTipTarget(findEquation);
  const characteristic = useTipTarget(findCharacteristic);
  const level = useTipTarget(findLevel);
  const code = stat && codeOf(stat);
  if (code) {
    const sum = !!stat.closest('[data-stat]') && d.numbers[code].terms.length > 1;
    return <TipBox key={`${code} ${sum}`} target={stat} long><StatTip code={code} equation={sum} /></TipBox>;
  }
  if (equation) {
    const total = equation.dataset.equation as keyof Numbers;
    return <TipBox key={d.numbers[total].terms.length} target={equation} long><Terms code={total} /></TipBox>;
  }
  if (characteristic) return <TipBox target={characteristic} long><CharacteristicTip target={characteristic} /></TipBox>;
  if (level) return <TipBox key={level.dataset.level} target={level} long><LevelTip id={level.dataset.level!} /></TipBox>;
  return <Tooltip />;
}
