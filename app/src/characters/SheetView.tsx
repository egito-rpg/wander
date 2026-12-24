/** The whole character on one page, filled from top to bottom and then used at the table. */
import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type KeyboardEvent } from 'react';
import {
  characteristicGroups, COINS, costsOf, ITEM_SLOTS, signedPd, TRAIT_LIMITS, VESTE_SLOTS, WEAPON_SLOTS, withFatigue,
  type About, type Attribute, type CharacterSheet, type Equipment, type Field, type SheetSection,
} from '@wander/rules';
import { CastTime, Costs, Icon, iconOf, ItemSlot, NamedIcon, RichText, SkillSlot, Slot, useContent, useLanguage, type IconName } from '@wander/ui';
import { Attributes } from './Attributes.tsx';
import { byMoment, dieOf, Effects, Gist, GroupNames, Requires } from './details.tsx';
import { Budget, Count, PdLeft, Total, TotalField, useTyped } from './numbers.tsx';
import { Card, Part, Place, StatIcon } from './parts.tsx';
import { slotLabel } from './pickers.tsx';
import { PicturePicker } from './Portrait.tsx';
import styles from './sheet.module.css';
import { useSheet, useView } from './useSheet.ts';
import { useWords } from './useWords.ts';

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));

/* --- who they are ------------------------------------------------------------------ */

const ABOUT_LINES: About[][] = [['race', 'class'], ['dream', 'goal'], ['gender', 'pronouns', 'age', 'height', 'weight']];

/** Long names get smaller letters instead of being cut. */
const nameSize = (name = '') => (name.length > 18 ? 'small' : name.length > 11 ? 'medium' : undefined);

function Identity() {
  const { sheet: { about }, set } = useSheet();
  const { t } = useLanguage();
  const { stat } = useWords();
  const field = (id: About) => ({ value: about[id] ?? '', onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { const { value } = e.target; set((next) => { next.about[id] = value; }); } });
  return (
    <section id="about" className={`${styles.window} ${styles.who}`}>
      <PicturePicker />
      <div className={styles.person}>
        <div className={styles.title}>
          <input className={`${styles.written} ${styles.name}`} data-name data-size={nameSize(about.name)} aria-label={t('character.about.name')} placeholder={t('character.about.name')} {...field('name')} />
          <input className={`${styles.written} ${styles.epithet}`} aria-label={t('character.about.title')} placeholder={t('character.about.title')} {...field('title')} />
          <div className={styles.ringed} data-stat="POD"><span className={styles.ring} data-circle><Icon name="medal" size="large" /><Total code="POD" /></span>{t('character.power')}</div>
          <div className={styles.ringed} data-stat="DES"><span className={styles.ring} data-circle><StatIcon code="DES" size="large" /><TotalField code="DES" /><small>{t('character.meters')}</small></span>{stat('DES')}</div>
        </div>
        <hr />
        {ABOUT_LINES.map((line) => <div key={line[0]} className={styles.facts}>{line.map((id) => <label key={id}>{t(`character.about.${id}`)}<input className={styles.written} placeholder=" " {...field(id)} /></label>)}</div>)}
      </div>
      <label className={styles.story}>{t('character.about.description')}<textarea className={styles.written} placeholder=" " {...field('description')} /></label>
    </section>
  );
}

/* --- attributes and resources ------------------------------------------------------ */

/** The symbol of what goes against each maximum. */
const AGAINST: Partial<Record<Field, IconName>> = { VIG: iconOf('Fadiga'), VID: iconOf('Ferida'), ESPE: iconOf('Motivação'), MANA: 'burnedMana' };

interface MeterProps { code: Field; now: number; onChange: (to: number) => void }

/**
 * One box per point of the maximum, with its symbol in gray. Each point of Fadiga, Ferida, Motivação or burned Mana paints its own
 * over one. A mouse can mark up to any box, and everyone else has the number and its buttons.
 */
function Points({ code, now, max, onChange }: MeterProps & { max: number }) {
  return (
    <div className={styles.points} data-no-tip data-size={max > 6 ? 'small' : max > 4 ? undefined : 'large'} style={{ '--row': clamp(max, 10) } as CSSProperties} aria-hidden>
      {Array.from({ length: max }, (_, i) => (
        // Clicking the last marked one takes it back.
        <span key={i} data-on={i < now || undefined} onClick={() => onChange(now === i + 1 ? i : i + 1)}>
          <StatIcon code={code} size="huge" />{i < now && <Icon name={AGAINST[code]!} size="huge" />}
        </span>
      ))}
    </div>
  );
}

/** A pair, like Fadiga and Vigor: its boxes, and its two numbers over them. Both can be typed over, and the buttons at the sides move the first. */
function Meter({ code, now, onChange, name, title }: MeterProps & { name: string; /** For a pair whose two names don't say what it is. */ title?: string }) {
  const { d } = useSheet();
  const { t } = useLanguage();
  const { stat } = useWords();
  const { typed, field } = useTyped((to) => to && onChange(Number(to)));
  const label = title ? `${title} ${name}` : name;
  return (
    <div className={styles.meter} data-of={code}>
      <button type="button" aria-label={t('character.less', { name: label })} onClick={() => onChange(now - 1)}>−</button>
      <div className={styles.pairOf}>
        {title && <strong>{title}</strong>}
        <span><Icon name={AGAINST[code]!} size="large" />{name}</span>
        <span>{title ? t('character.total') : stat(code)}<StatIcon code={code} size="large" /></span>
        <input className={styles.total} aria-label={label} value={typed ?? now} {...field} />
        <b aria-hidden>/</b>
        <TotalField code={code} />
      </div>
      <button type="button" aria-label={t('character.more', { name: label })} onClick={() => onChange(now + 1)}>+</button>
      <Points code={code} now={now} max={d.numbers[code].value} onChange={onChange} />
    </div>
  );
}

function Vitals() {
  const { sheet, d, set } = useSheet();
  const { t } = useLanguage();
  const { fatigue, wounds, spentMotivation, burnedMana } = sheet.now;
  const [vigor, life, hope, mana] = [d.numbers.VIG.value, d.numbers.VID.value, d.numbers.ESPE.value, d.numbers.MANA.value];
  const change = (to: Partial<CharacterSheet['now']>) => set((next) => { Object.assign(next.now, to); });
  return (
    <section id="attributes" className={`${styles.window} ${styles.vitals}`}>
      <Attributes />
      <div className={styles.meters}>
        <Meter name={t('character.fatigue')} code="VIG" now={fatigue} onChange={(to) => set((next) => { next.now = withFatigue(next.now, to, vigor, life); })} />
        <Meter name={t('character.wounds')} code="VID" now={clamp(wounds, life)} onChange={(to) => change({ wounds: clamp(to, life) })} />
        <Meter name={t('character.motivation')} code="ESPE" now={clamp(hope - spentMotivation, hope)} onChange={(to) => change({ spentMotivation: hope - clamp(to, hope) })} />
        {d.hasMana && <Meter title={t('character.mana')} name={t('character.burned')} code="MANA" now={clamp(burnedMana, mana)} onChange={(to) => change({ burnedMana: clamp(to, mana) })} />}
      </div>
    </section>
  );
}

/* --- equipment --------------------------------------------------------------------- */

/** The start of a text, on one line. The card and the pop-up have all of it, so its keywords can't be reached here. */
const Taste = ({ text, of }: { text: string; of?: 'item' }) => (
  <span className={styles.effect} ref={(el) => el?.querySelectorAll('button').forEach((button) => { button.inert = true; })}><RichText text={text} numbers={of && { level: 1, value: null, of }} /></span>
);

function Weapon({ of: weapon, card }: { of: Equipment; card: boolean }) {
  const { d } = useSheet();
  const { t } = useLanguage();
  const { name, stat, damageType } = useWords();
  const { always, crits } = byMoment(characteristicGroups(useContent(), weapon));
  // What a hit deals: the die, plus the best attribute the weapon allows.
  const value = (code: string) => d.stats[code as Attribute] ?? 0;
  const best = [...weapon.damage_stats].sort((a, b) => value(b) - value(a))[0];
  const plus = best ? value(best) : 0;
  const die = dieOf(weapon);

  const hit = die && <b className={styles.hit} data-tip={plus ? t('character.hit', { die, value: plus, stat: stat(best) }) : undefined}>{die}{plus > 0 && `+${plus}`}</b>;
  const kinds = die && <small className={styles.kinds}>{weapon.damage_types.map((type) => <span key={type}><NamedIcon name={type} />{damageType(type)}</span>)}</small>;
  const does = <small><GroupNames of={always} /></small>;
  const crit = crits.length > 0 && <small className={styles.crit}><Icon name="spark" /><span>{t('character.crit')}: <GroupNames of={crits} and=" + " /></span></small>;
  const picture = <Slot type="equipment" id={weapon.id} name={weapon.category} size={card ? 'card' : 'row'} />;
  return card
    ? <Card picture={picture} name={name('Equipment', weapon)} facts={<>{hit}{kinds}</>}>{does}{crit}</Card>
    : <>{picture}<strong>{name('Equipment', weapon)}</strong>{does}{hit}{kinds}{crit}</>;
}

function Weapons() {
  const { d, pick } = useSheet();
  const { t } = useLanguage();
  const { name } = useWords();
  const view = useView('weapons');
  const card = view.view === 'cards';
  return (
    <Part title={t('character.weapons')} {...view}>
      {WEAPON_SLOTS.map((slot) => {
        const weapon = d.equipmentIn(slot);
        return (
          <Place key={slot} label={t(slotLabel(slot))} name={weapon && name('Equipment', weapon)} className={card ? `${styles.card} ${styles.weaponCard}` : styles.weapon} bad={weapon && !d.canUse(weapon)} onClick={() => pick({ kind: 'gear', slot })}>
            {weapon && <Weapon of={weapon} card={card} />}
          </Place>
        );
      })}
    </Part>
  );
}

function Vestes() {
  const { d, pick } = useSheet();
  const { t } = useLanguage();
  const { name } = useWords();
  const view = useView('vestes');
  const card = view.view === 'cards';
  return (
    <Part title={t('character.vestes')} {...view}>
      {VESTE_SLOTS.map((slot) => {
        const veste = d.equipmentIn(slot);
        const own = veste && name('Equipment', veste);
        const picture = veste && <Slot type="equipment" id={veste.id} name={veste.category} size={card ? 'card' : 'row'} />;
        return (
          <Place key={slot} label={t(slotLabel(slot))} name={own} className={card ? styles.card : `${styles.entry} ${styles.veste}`} bad={veste && !d.canUse(veste)} onClick={() => pick({ kind: 'gear', slot })}>
            {veste && own && (card ? <Card picture={picture} name={own}><Effects of={veste} /></Card> : <>{picture}<strong>{own}</strong><small><Gist of={veste} /></small></>)}
          </Place>
        );
      })}
    </Part>
  );
}

function Items() {
  const { d, pick } = useSheet();
  const { t } = useLanguage();
  const { name, text } = useWords();
  const view = useView('items');
  const card = view.view === 'cards';
  return (
    <Part title={t('character.items')} {...view}>
      {ITEM_SLOTS.map((slot) => {
        const item = d.itemIn(slot);
        const own = item && name('Items', item);
        const picture = item && <ItemSlot item={item} size={card ? 'card' : 'row'} />;
        const time = item?.cast_time && <CastTime name={item.cast_time} />;
        return (
          <Place key={slot} label={t(slotLabel(slot))} name={own} className={card ? styles.card : `${styles.entry} ${styles.item}`} onClick={() => pick({ kind: 'gear', slot })}>
            {item && own && (card
              ? <Card picture={picture} name={own} facts={time}><p><RichText text={text('Items', item)} numbers={{ level: 1, value: null, of: 'item' }} /></p></Card>
              : <>{picture}<strong>{own}</strong><span className={styles.cell}>{time}</span><Taste text={text('Items', item)} of="item" /></>)}
          </Place>
        );
      })}
    </Part>
  );
}

/** Whatever else they carry: a list that grows. Enter starts another, and erasing an empty one takes it out. */
function Misc() {
  const { sheet: { misc }, set } = useSheet();
  const { t } = useLanguage();
  const list = useRef<HTMLUListElement>(null);
  /** The one to write in once it's on the page. */
  const [next, setNext] = useState<number | null>(null);
  useEffect(() => {
    if (next === null) return;
    list.current?.querySelectorAll('textarea')[next]?.focus();
    setNext(null);
  }, [next]);
  const add = (at: number) => { set((s) => { s.misc.splice(at, 0, ''); }); setNext(at); };
  const remove = (at: number) => { set((s) => { s.misc.splice(at, 1); }); setNext(Math.max(0, at - 1)); };
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key === 'Enter') { e.preventDefault(); add(i + 1); }
    if (e.key === 'Backspace' && !misc[i]) { e.preventDefault(); remove(i); }
  };
  return (
    <>
      {misc.length > 0 && (
        <ul ref={list} className={styles.misc}>
          {misc.map((text, i) => (
            <li key={i}>
              <textarea className={styles.written} rows={1} aria-label={t('character.miscItem', { number: i + 1 })} placeholder={t('character.miscHint')} value={text} onChange={(e) => { const typed = e.target.value.replace(/\n/g, ' '); set((s) => { s.misc[i] = typed; }); }} onKeyDown={(e) => onKey(e, i)} />
              <button type="button" className={styles.close} aria-label={t('character.remove', { name: text || t('character.thisOne') })} onClick={() => remove(i)}>×</button>
            </li>
          ))}
        </ul>
      )}
      <Place label={t('character.add')} onClick={() => add(misc.length)} />
    </>
  );
}

function Purse() {
  const { sheet: { coins }, set } = useSheet();
  const { t } = useLanguage();
  return (
    <div className={styles.purse}>
      {COINS.map((coin) => {
        const name = t(`character.coin.${coin}`);
        return <label key={coin}><Icon name={`${coin}Coin`} size="large" /><Count name={name} value={coins[coin]} onChange={(to) => set((next) => { next.coins[coin] = to; })} />{name}</label>;
      })}
    </div>
  );
}

function Gear() {
  const { t } = useLanguage();
  return (
    <>
      <div className={styles.halves} id="gear"><Weapons /><Vestes /></div>
      <Items />
      <div className={styles.stash}>
        <Part title={t('character.misc')}><Misc /></Part>
        <Part title={t('character.coins')}><Purse /></Part>
      </div>
    </>
  );
}

/* --- Facilidades, Complicações and skills ------------------------------------------ */

function Kind({ kind }: { kind: 'facilidade' | 'complicacao' }) {
  const { d, pick } = useSheet();
  const { t } = useLanguage();
  const { trait, tier, text } = useWords();
  const view = useView(kind);
  const card = view.view === 'cards';
  const levels = d.traits[kind];
  return (
    <Part inside title={t(`character.traits.${kind}`)} className={styles[kind]} {...view}>
      {Array.from({ length: Math.max(TRAIT_LIMITS[kind], levels.length) }, (_, i) => {
        const level = levels[i];
        if (!level) return <Place key={i} label={t(`character.slot.${kind}`)} onClick={() => pick({ kind })} />;
        const pd = <b className={styles.pd} data-kind={kind}>{signedPd(d.pdOf(level))}</b>;
        const own = trait(level);
        return (
          <Place key={i} label="" name={own} className={card ? styles.card : `${styles.entry} ${styles.trait}`} onClick={() => pick({ kind, at: level.id })}>
            {card
              ? <Card picture={pd} name={own} facts={<small>{tier(level)}</small>}><p><RichText text={text('TraitLevels', level)} /></p><Requires of={level} held /></Card>
              : <>{pd}<strong>{own} <small>{tier(level)}</small></strong><Taste text={text('TraitLevels', level)} /><Requires of={level} held /></>}
          </Place>
        );
      })}
    </Part>
  );
}

function Traits() {
  const { d } = useSheet();
  const { t } = useLanguage();
  return (
    <div className={`${styles.window} ${styles.traits}`} id="traits">
      <Budget name={t('character.pd')} bad={d.numbers.PD.value < 0} free={<Total code="PD" />} total={<Total code="PDT" />} />
      <Kind kind="facilidade" />
      <Kind kind="complicacao" />
    </div>
  );
}

function Skills() {
  const { d, pick } = useSheet();
  const { t } = useLanguage();
  const { name, text } = useWords();
  const view = useView('skills', 'cards');
  const card = view.view === 'cards';
  // A place for each skill there's still PD for, and always one.
  const room = Math.max(1, d.numbers.PD.value);
  return (
    <Part id="skills" title={t('character.skills')} left={<PdLeft />} className={styles.skills} {...view}>
      {d.skills.map(({ skill }) => {
        const own = name('Skills', skill);
        const picture = <SkillSlot skill={skill} size={card ? 'card' : 'row'} />;
        const costs = <Costs costs={costsOf(skill)} />;
        const time = skill.cast_time && <CastTime name={skill.cast_time} />;
        return (
          <Place key={skill.id} label="" name={own} className={card ? styles.card : `${styles.entry} ${styles.skill}`} bad={d.missing(skill).length > 0} onClick={() => pick({ kind: 'skill', at: skill.id })}>
            {card
              ? <Card picture={picture} name={own} facts={<>{costs}{time}</>}><p><RichText text={text('Skills', skill)} /></p></Card>
              : <>{picture}<strong>{own}</strong><span className={styles.cell}>{costs}</span><span className={styles.cell}>{time}</span><Taste text={text('Skills', skill)} /></>}
          </Place>
        );
      })}
      <div className={styles.room}>{Array.from({ length: room }, (_, i) => <Place key={i} label={t('character.slot.skill')} onClick={() => pick({ kind: 'skill' })} />)}</div>
    </Part>
  );
}

/* --- the page ---------------------------------------------------------------------- */

/** What to put the keyboard on when going to a part of the sheet. */
const FIRST: Partial<Record<SheetSection, string>> = { about: '[data-name]', attributes: 'button' };
const go = (at: SheetSection) => {
  const part = document.getElementById(at)!;
  part.scrollIntoView({ block: 'start', behavior: 'smooth' });
  part.querySelector<HTMLElement>(FIRST[at] ?? '[data-place]')?.focus({ preventScroll: true });
};

function Missing() {
  const { d } = useSheet();
  const { t } = useLanguage();
  const { problem } = useWords();
  if (!d.problems.length) return null;
  return (
    <section className={`${styles.window} ${styles.missing}`}>
      <h2>{t('character.left')}</h2>
      <ul>{d.problems.map((p, i) => <li key={i}><button type="button" className={styles.link} onClick={() => go(p.at)}>{problem(p, d)}</button></li>)}</ul>
    </section>
  );
}

export const SheetView = () => <><Identity /><Vitals /><Gear /><Traits /><Skills /><Missing /></>;
