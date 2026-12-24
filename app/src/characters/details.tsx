/**
 * What a player needs to read about one thing: its name, its numbers, what it does. The full
 * cards (IDs, tags, levels, labels on everything) are for the compendium and the Editor.
 */
import { Fragment, useState, type ReactNode } from 'react';
import { characteristicGroups, costsOf, levelGroups, plainNumbers, rollOf, type Equipment, type HeldCharacteristic, type Item, type Skill, type TraitLevel } from '@wander/rules';
import { CastTime, Costs, Icon, ItemSlot, NamedIcon, RichText, SkillSlot, Slot, useContent, useLanguage } from '@wander/ui';
import { StatIcon } from './parts.tsx';
import styles from './sheet.module.css';
import { useSheet } from './useSheet.ts';
import { useWords } from './useWords.ts';

function Detail({ picture, name, action, facts, needs, children }: { picture: ReactNode; name: string; action?: ReactNode; facts?: ReactNode; needs?: ReactNode; children?: ReactNode }) {
  return (
    <article className={styles.simple}>
      <div className={styles.detailHead}>{picture}<h2>{name}</h2>{action}</div>
      {facts && <div className={styles.facts}>{facts}</div>}
      {needs && <div className={`${styles.facts} ${styles.needs}`}><Icon name="padlock" />{needs}</div>}
      {children}
    </article>
  );
}

export const dieOf = (equipment: Equipment) => rollOf(equipment.die) ?? equipment.die;

/** What sets a piece of equipment apart from the others in a list: a weapon's damage, or what a Veste does. */
export function Gist({ of: equipment }: { of: Equipment }) {
  const content = useContent();
  const { text } = useWords();
  if (equipment.category !== 'Vestes') return equipment.category === 'Escudos' ? null : dieOf(equipment);
  const first = characteristicGroups(content, equipment)[0]?.[0];
  return first ? plainNumbers(text('Characteristics', first.characteristic), first.value) : null;
}

type Groups = HeldCharacteristic[][];
/** What it always does, and what it only does on a Critical Hit. */
export const byMoment = (groups: Groups) => {
  const onCrit = (group: HeldCharacteristic[]) => group.some((held) => held.characteristic.on_crit);
  return { always: groups.filter((group) => !onCrit(group)), crits: groups.filter(onCrit) };
};

/** "Puxar, Sangrar ou Desarmar": one of these is chosen. */
function Either<T>({ of: group, children }: { of: T[]; children: (one: T, i: number) => ReactNode }) {
  const { t } = useLanguage();
  return group.map((one, i) => <Fragment key={i}>{i > 0 && (i < group.length - 1 ? ', ' : ` ${t('card.or')} `)}{children(one, i)}</Fragment>);
}

/** The names of what a weapon does. Pointing at one says what it is (tips.tsx). */
export function GroupNames({ of: groups, and = ', ' }: { of: Groups; and?: string }) {
  const { name } = useWords();
  return groups.map((group, i) => (
    <Fragment key={i}>
      {i > 0 && and}
      <Either of={group}>{({ characteristic, value }) => <span className={styles.explained} data-characteristic={characteristic.id} data-value={value ?? undefined}>{name('Characteristics', characteristic)}</span>}</Either>
    </Fragment>
  ));
}

/**
 * The names of the Facilidades and Complicações a level requires. Pointing at one says what it does (tips.tsx).
 * Where any of a few will do, `held` leaves only what the character has, if it has one.
 */
export function Requires({ of: level, held }: { of: TraitLevel; held?: boolean }) {
  const content = useContent();
  const { sheet } = useSheet();
  const { t } = useLanguage();
  const { trait, tier } = useWords();
  const groups = levelGroups(level).map((group) => {
    const own = held ? group.filter((id) => sheet.levels.includes(id)) : [];
    return (own.length ? own : group).map((id) => content.traitLevelsById.get(id)).filter((found) => found !== undefined);
  }).filter((group) => group.length);
  if (!groups.length) return null;
  return (
    <small className={styles.requires}>
      {t('character.requires')} {groups.map((group, i) => (
        <Fragment key={i}>
          {i > 0 && ', '}
          {/* "Identidade Bom ou Péssimo": levels of one trait say its name once. */}
          <Either of={group}>{(other, at) => <span className={styles.explained} data-level={other.id} tabIndex={0}>{other.trait_id !== group[at - 1]?.trait_id && `${trait(other)} `}{tier(other)}</span>}</Either>
        </Fragment>
      ))}
    </small>
  );
}

function Effect({ of: { characteristic, value } }: { of: HeldCharacteristic }) {
  return <p><RichText text={useWords().text('Characteristics', characteristic)} numbers={{ level: 1, value }} /></p>;
}
/** Everything a piece of equipment does, in full. */
export const Effects = ({ of }: { of: Equipment }) => characteristicGroups(useContent(), of).flat().map((held) => <Effect key={held.characteristic.id} of={held} />);

export function EquipmentDetail({ equipment, action }: { equipment: Equipment; action?: ReactNode }) {
  const content = useContent();
  const { d } = useSheet();
  const { t } = useLanguage();
  const { name, stat, damageType, asks } = useWords();
  const [open, setOpen] = useState('');
  const groups = characteristicGroups(content, equipment);
  const { always, crits } = byMoment(groups);
  const all = groups.flat();
  // With only one, its text shows from the start.
  const alone = all.length === 1;
  const shown = alone ? all[0] : all.find((held) => held.characteristic.id === open);
  const { die, category, damage_stats, damage_types } = equipment;

  const names = (of: Groups) => (
    <dd>
      <div className={styles.names}>
        {of.map((group, i) => (
          <span key={i}>
            <Either of={group}>
              {({ characteristic: c }) => (alone
                ? <strong>{name('Characteristics', c)}</strong>
                : <button type="button" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? '' : c.id)}>{name('Characteristics', c)}</button>)}
            </Either>
          </span>
        ))}
      </div>
      {shown && of.some((group) => group.includes(shown)) && <Effect of={shown} />}
    </dd>
  );
  return (
    <Detail
      picture={<Slot type="equipment" id={equipment.id} name={category} size="card" />} name={name('Equipment', equipment)} action={action}
      needs={!d.canUse(equipment) && t('character.needs', { what: asks(d.unmetStats(equipment)) })}
    >
      <dl className={styles.lines}>
        {die && (
          <>
            <dt>{t('character.damage')}</dt>
            <dd className={styles.deals}>
              <b>{dieOf(equipment)}</b>
              {damage_stats.length > 0 && <> + {damage_stats.map((code, i) => <Fragment key={code}>{i > 0 && t('card.or')}<span><StatIcon code={code} />{stat(code)}</span></Fragment>)}</>}
            </dd>
          </>
        )}
        {damage_types.length > 0 && (
          <>
            <dt>{t('character.damageType')}</dt>
            <dd className={styles.deals}>{damage_types.map((type) => <span key={type} className={styles.kind}><NamedIcon name={type} />{damageType(type)}</span>)}</dd>
          </>
        )}
        {always.length > 0 && <><dt>{t(category === 'Vestes' ? 'character.effect' : 'character.always')}</dt>{names(always)}</>}
        {crits.length > 0 && <><dt className={styles.crit}><Icon name="spark" />{t('character.onCrit')}</dt>{names(crits)}</>}
      </dl>
    </Detail>
  );
}

export function ItemDetail({ item, action }: { item: Item; action?: ReactNode }) {
  const { name, text } = useWords();
  return (
    <Detail picture={<ItemSlot item={item} size="card" />} name={name('Items', item)} action={action} facts={item.cast_time && <CastTime name={item.cast_time} />}>
      <p><RichText text={text('Items', item)} numbers={{ level: 1, value: null, of: 'item' }} /></p>
    </Detail>
  );
}

export function SkillDetail({ skill, action, needs }: { skill: Skill; action?: ReactNode; needs?: ReactNode }) {
  const { name, text } = useWords();
  const costs = costsOf(skill);
  return (
    <Detail
      picture={<SkillSlot skill={skill} size="card" />} name={name('Skills', skill)} action={action} needs={needs}
      facts={(skill.cast_time || costs.length > 0) && <>{skill.cast_time && <CastTime name={skill.cast_time} />}<Costs costs={costs} /></>}
    >
      <p><RichText text={text('Skills', skill)} /></p>
    </Detail>
  );
}
