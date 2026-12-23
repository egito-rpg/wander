/**
 * One card per content type: how a skill, condition, trait, keyword, weapon or item looks in the
 * compendium, the Editor's preview and the skill tree. Every text goes through the
 * chosen language (hand-written English, then the automatic translation, then
 * Portuguese). Costs, stats, tags and statuses come with their symbols (icons/GameIcons.tsx).
 *
 * Skills and traits also say what inspired them (and, as a joke, what they were "stolen"
 * from: game mechanics can't be stolen). Their designer notes show behind a button, but
 * only where the caller opts in with `notes`, so a page decides whether players see them.
 */
import { Fragment, useState, type ReactNode } from 'react';
import {
  characteristicGroups, costsOf, formatSkillRequirements, inLanguage, itemDc, itemPrice, levelGroups, levelPd, rollAt, signedPd, skillGroups, statGroups, traitKind,
  translateName, type Characteristic, type Condition, type Discipline, type Equipment, type HeldCharacteristic, type Item, type Keyword, type Modifier, type Skill, type Status, type Trait,
} from '@wander/rules';
import { useContent } from '../ContentProvider.tsx';
import { CastTime, Costs, Crest, NamedIcon, StatAbbr, StatIcon, StatRequirements, StatusIcon, Tag } from '../icons/GameIcons.tsx';
import { Icon, Together, Word } from '../icons/Icon.tsx';
import { ItemSlot, SkillSlot, Slot } from '../icons/Slot.tsx';
import { useLanguage } from '../i18n/LanguageProvider.tsx';
import { RichText } from '../RichText.tsx';
import { ScaledNumber, ScaledText } from '../ScaledNumber.tsx';
import { formatMoney } from '../i18n/messages.ts';
import styles from './cards.module.css';

function Card({ slot, title, subtitle, status, children }: { slot: ReactNode; title: string; subtitle: ReactNode; status: Status; children: ReactNode }) {
  const { t } = useLanguage();
  return (
    <article className={styles.card}>
      <header className={styles.header}>
        {slot}
        <h3 className={styles.title}>{title}</h3>
        {status !== 'official' && <span className={styles.badge} data-status={status}><StatusIcon status={status} before /><span className={styles.badgeName}>{t(`status.${status}`)}</span></span>}
        <div className={styles.subtitle}>{subtitle}</div>
      </header>
      {children}
    </article>
  );
}

/** What using a skill takes and what having it requires, as two blocks. A skill that requires nothing has only the first. */
function SkillFacts({ skill }: { skill: Skill }) {
  const content = useContent();
  const { language, t } = useLanguage();
  const costs = costsOf(skill);
  const stats = statGroups(skill);
  const skills = formatSkillRequirements(skillGroups(skill), content, language);
  return (
    <dl className={styles.facts}>
      <div>
        <dt>{t('card.cost')}</dt>
        {skill.cast_time && <dd><CastTime name={skill.cast_time} size="large" /></dd>}
        {costs.length > 0 && <dd><Costs costs={costs} size="large" /></dd>}
        {!skill.cast_time && !costs.length && <dd>{t('card.noCost')}</dd>}
      </div>
      {(stats.length > 0 || skills) && (
        <div>
          <dt>{t('card.requirements')}</dt>
          {stats.length > 0 && <dd><StatRequirements groups={stats} size="large" /></dd>}
          {skills && <dd>{skills}</dd>}
        </div>
      )}
    </dl>
  );
}

function Modifiers({ modifiers }: { modifiers: Modifier[] }) {
  const content = useContent();
  const { language, t } = useLanguage();
  if (!modifiers.length) return null;
  return (
    <ul className={styles.modifiers} aria-label={t('card.modifiers')}>
      {modifiers.map((m, i) => {
        const stat = content.stats.find((s) => s.code === m.stat);
        const name = stat ? (language === 'en' ? stat.abbr_en || stat.abbr_pt : stat.abbr_pt) : m.stat;
        return (
          <li key={i} data-sign={m.value >= 0 ? 'up' : 'down'}>
            <StatIcon code={m.stat} size="text" before /> {name} {m.value >= 0 ? `+${m.value}` : `−${Math.abs(m.value)}`}
            {m.temporary && <span className={styles.note}> ({t('card.temporary')})</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** Opt-in designer notes: whether they're open, and what the card's button does. */
export interface NotesControl {
  open: boolean;
  onToggle: () => void;
}

function Origins({ inspiredBy, stolenFrom }: { inspiredBy: string; stolenFrom: string }) {
  const { t } = useLanguage();
  if (!inspiredBy && !stolenFrom) return null;
  return (
    <dl className={styles.origins}>
      {inspiredBy && <div><dt>{t('card.inspiredBy')}</dt><dd>{inspiredBy}</dd></div>}
      {stolenFrom && <div><dt>{t('card.stolenFrom')}</dt><dd>{stolenFrom}</dd></div>}
    </dl>
  );
}

function Notes({ text, control }: { text: string; control?: NotesControl }) {
  const { t } = useLanguage();
  if (!control || !text.trim()) return null;
  return (
    <div className={styles.notes}>
      <button type="button" className={styles.notesButton} aria-expanded={control.open} onClick={control.onToggle}>
        {t('card.notes')}
      </button>
      {control.open && <div className={styles.notesText}><RichText text={text} /></div>}
    </div>
  );
}

/* --- skill ----------------------------------------------------------------------- */

export function SkillCard({ skill, notes }: { skill: Skill; notes?: NotesControl }) {
  const content = useContent();
  const { language, t } = useLanguage();
  const at = (field: string) => ({ tab: 'Skills' as const, id: skill.id, field });
  const discipline = content.discipline.find((d) => d.id === skill.discipline_id);
  const disciplineName = discipline ? inLanguage(content, language, { tab: 'Disciplines', id: discipline.id, field: 'name' }, discipline.name, discipline.name_en) : skill.discipline_id;
  return (
    <Card
      slot={<SkillSlot skill={skill} size="card" />}
      title={inLanguage(content, language, at('name'), skill.name, skill.name_en)}
      status={skill.status}
      subtitle={<><Crest id={skill.discipline_id} />{disciplineName} · {t('card.level', { level: skill.level ?? '?' })} · <span className={styles.id}>{skill.id}</span></>}
    >
      <SkillFacts skill={skill} />
      {skill.categories.length > 0 && (
        <ul className={styles.tags} aria-label={t('card.categories')}>
          {skill.categories.map((c) => <li key={c}><Tag name={c} /></li>)}
        </ul>
      )}
      <p className={styles.description}>
        <RichText text={inLanguage(content, language, at('description'), skill.description, skill.description_en)} exclude={skill.id} />
      </p>
      <Origins inspiredBy={skill.inspired_by} stolenFrom={skill.stolen_from} />
      <Notes text={skill.notes} control={notes} />
    </Card>
  );
}

/* --- condition ------------------------------------------------------------------- */

export function ConditionCard({ condition }: { condition: Condition }) {
  const content = useContent();
  const { language, t } = useLanguage();
  const at = (field: string) => ({ tab: 'Conditions' as const, id: condition.id, field });
  return (
    <Card slot={<Slot type="condition" id={condition.id} name={condition.name} size="card" />} title={inLanguage(content, language, at('name'), condition.name, condition.name_en)} status={condition.status} subtitle={<span className={styles.id}>{condition.id}</span>}>
      {condition.description && (
        <p className={styles.description}>
          <RichText text={inLanguage(content, language, at('description'), condition.description, condition.description_en)} exclude={condition.id} />
        </p>
      )}
      <Modifiers modifiers={condition.modifiers} />
      {condition.rule_url && <a className={styles.link} href={condition.rule_url} target="_blank" rel="noreferrer">{t('card.rules')}</a>}
    </Card>
  );
}

/* --- trait ----------------------------------------------------------------------- */

export function TraitCard({ trait, notes }: { trait: Trait; notes?: NotesControl }) {
  const content = useContent();
  const { language, t } = useLanguage();
  const name = inLanguage(content, language, { tab: 'Traits', id: trait.id, field: 'name' }, trait.name, trait.name_en);
  const tierName = (tier: string) => translateName(content, 'TraitTiers', tier, language);
  /** "Mau-Cheiro Bom", or just "Bom" when the required level is of this same trait. */
  const levelName = (id: string) => {
    const level = content.traitLevelsById.get(id);
    if (!level) return id;
    if (level.trait_id === trait.id) return tierName(level.tier);
    const other = content.trait.find((x) => x.id === level.trait_id);
    return `${other ? inLanguage(content, language, { tab: 'Traits', id: other.id, field: 'name' }, other.name, other.name_en) : level.trait_id} ${tierName(level.tier)}`;
  };
  return (
    <Card slot={<Slot type="trait" id={trait.id} name={trait.name} size="card" />} title={name} status={trait.status} subtitle={<span className={styles.id}>{trait.id}</span>}>
      <ol className={styles.levels}>
        {trait.levels.map((level) => {
          const pd = levelPd(content, level);
          const kind = traitKind(pd);
          const requires = levelGroups(level).map((group) => group.map(levelName).join(` ${t('card.or')} `));
          return (
            <li key={level.id} className={styles.level} data-kind={kind}>
              <div className={styles.levelHead}>
                {/* "Péssimo (+2 PD)": the PD the level gives, negative when it costs. */}
                <strong>{kind !== 'neutral' && <Icon name={kind === 'complicacao' ? 'down' : 'up'} size="text" before />}{tierName(level.tier)}{pd !== null && ` (${t('trait.pd', { cost: signedPd(pd) })})`}</strong>
                <span className={styles.note}>{t(`trait.${kind}`)}</span>
              </div>
              {requires.length > 0 && <div className={styles.requires}>{t('card.requires', { levels: requires.join(', ') })}</div>}
              <p className={styles.description}>
                <RichText text={inLanguage(content, language, { tab: 'TraitLevels', id: level.id, field: 'description' }, level.description, level.description_en)} />
              </p>
              <Modifiers modifiers={level.modifiers} />
            </li>
          );
        })}
      </ol>
      <Origins inspiredBy={trait.inspired_by} stolenFrom={trait.stolen_from} />
      <Notes text={inLanguage(content, language, { tab: 'Traits', id: trait.id, field: 'notes' }, trait.notes, trait.notes_en)} control={notes} />
    </Card>
  );
}

/* --- keyword --------------------------------------------------------------------- */

export function KeywordCard({ keyword }: { keyword: Keyword }) {
  const { language, t } = useLanguage();
  const en = language === 'en';
  const variants = en && keyword.name_en ? keyword.variants_en : keyword.variants_pt;
  const url = (en && keyword.url_en) || keyword.url_pt;
  return (
    <Card slot={<Slot type="keyword" id={keyword.id} name={keyword.name_pt} size="card" />} title={(en && keyword.name_en) || keyword.name_pt} status={keyword.status} subtitle={<span className={styles.id}>{keyword.id}</span>}>
      {variants.length > 0 && <div className={styles.note}>{t('card.variants', { variants: variants.join(', ') })}</div>}
      <p className={styles.description}>
        <RichText text={(en && keyword.description_en) || keyword.description_pt} exclude={keyword.id} />
      </p>
      {url && <a className={styles.link} href={url} target="_blank" rel="noreferrer">{t('card.rules')}</a>}
    </Card>
  );
}

/* --- equipment ------------------------------------------------------------------- */

const isRolled = (die: string) => die.startsWith('d');

/** "1d8 × 2": one die, its result multiplied by the level. Damage that isn't rolled is just the number. */
const damageAt = (die: string, level: number) => {
  return isRolled(die) ? rollAt(`1${die}`, level) : String(Number(die) * level);
};

/** The level a card shows its numbers at. It has no maximum. */
function LevelStepper({ level, onLevel }: { level: number; onLevel: (level: number) => void }) {
  const { t } = useLanguage();
  return (
    <div>
      <dt>{t('card.equipmentLevel')}</dt>
      <dd className={styles.stepper}>
        <button type="button" aria-label={t('card.levelDown')} disabled={level <= 1} onClick={() => onLevel(level - 1)}>−</button>
        <output aria-live="polite">{level}</output>
        <button type="button" aria-label={t('card.levelUp')} onClick={() => onLevel(level + 1)}>+</button>
      </dd>
    </div>
  );
}

/** What it takes to wield, and what it does, at the level picked in the card. */
function EquipmentFacts({ equipment, level, onLevel }: { equipment: Equipment; level: number; onLevel: (level: number) => void }) {
  const content = useContent();
  const { language, t } = useLanguage();
  const { die, hands, reach, range, damage_stats, damage_types, no_levels } = equipment;
  const stats = statGroups(equipment);
  return (
    <dl className={styles.facts}>
      {!no_levels && <LevelStepper level={level} onLevel={onLevel} />}
      {die && (
        <div>
          <dt>{t('card.damage')}</dt>
          <dd>
            <Together>{no_levels ? damageAt(die, 1) : <ScaledNumber each={damageAt(die, 1)} rolled={isRolled(die)}>{damageAt(die, level)}</ScaledNumber>}</Together>
            {damage_stats.length > 0 && '+'}
            {damage_stats.map((code, i) => <Fragment key={code}>{i > 0 && t('card.or')}<Together><StatIcon code={code} size="large" /><StatAbbr code={code} /></Together></Fragment>)}
          </dd>
          {damage_types.length > 0 && (
            <dd className={styles.damageTypes}>
              {damage_types.map((type) => <Together key={type}><NamedIcon name={type} /><Word>{translateName(content, 'DamageTypes', type, language)}</Word></Together>)}
            </dd>
          )}
        </div>
      )}
      {stats.length > 0 && (
        <div>
          <dt>{t('card.requirements')}</dt>
          <dd><StatRequirements groups={stats} size="large" level={no_levels ? undefined : level} /></dd>
        </div>
      )}
      {hands !== null && <div><dt>{t('card.hands')}</dt><dd>{hands}</dd></div>}
      {reach !== null && <div><dt>{t('card.reach')}</dt><dd>{reach}</dd></div>}
      {range !== null && <div><dt>{t('card.range')}</dt><dd>{range}</dd></div>}
    </dl>
  );
}

/** "Nome. Descrição": the name, then what it does with this equipment's numbers. */
function HeldText({ held: { characteristic: c, value }, level }: { held: HeldCharacteristic; level: number }) {
  const content = useContent();
  const { language } = useLanguage();
  const at = (field: string) => ({ tab: 'Characteristics' as const, id: c.id, field });
  return (
    <>
      <strong>{inLanguage(content, language, at('name'), c.name, c.name_en)}.</strong>{' '}
      <RichText text={inLanguage(content, language, at('description'), c.description, c.description_en)} numbers={{ level, value }} />
    </>
  );
}

/** Its characteristics, the ones that take a Critical Hit under a title of their own. */
function Characteristics({ equipment, level }: { equipment: Equipment; level: number }) {
  const content = useContent();
  const { t } = useLanguage();
  const groups = characteristicGroups(content, equipment);
  const onCrit = (group: HeldCharacteristic[]) => group.some((h) => h.characteristic.on_crit);
  const list = (shown: HeldCharacteristic[][]) => (
    <ul className={styles.characteristics}>
      {shown.map((group, i) => (
        <li key={i}>
          {group.length === 1 ? <HeldText held={group[0]} level={level} /> : (
            <>
              {t('card.oneOf')}
              <ul>{group.map((held) => <li key={held.characteristic.id}><HeldText held={held} level={level} /></li>)}</ul>
            </>
          )}
        </li>
      ))}
    </ul>
  );
  const always = groups.filter((g) => !onCrit(g));
  const crits = groups.filter(onCrit);
  return (
    <>
      {always.length > 0 && list(always)}
      {crits.length > 0 && <><h4 className={styles.crit}><Icon name="spark" size="text" before />{t('card.onCrit')}</h4>{list(crits)}</>}
    </>
  );
}

/** `footer`: what the page adds at the end (the Editor's score). */
export function EquipmentCard({ equipment, notes, footer }: { equipment: Equipment; notes?: NotesControl; footer?: ReactNode }) {
  const content = useContent();
  const { language } = useLanguage();
  const [level, setLevel] = useState(1);
  const at = (field: string) => ({ tab: 'Equipment' as const, id: equipment.id, field });
  const description = inLanguage(content, language, at('description'), equipment.description, equipment.description_en);
  return (
    <Card
      slot={<Slot type="equipment" id={equipment.id} name={equipment.category} size="card" />}
      title={inLanguage(content, language, at('name'), equipment.name, equipment.name_en)}
      status={equipment.status}
      subtitle={<>{translateName(content, 'EquipmentCategories', equipment.category, language)} · <span className={styles.id}>{equipment.id}</span></>}
    >
      <EquipmentFacts equipment={equipment} level={level} onLevel={setLevel} />
      {description && <p className={styles.description}><RichText text={description} exclude={equipment.id} numbers={{ level, value: null }} /></p>}
      <Characteristics equipment={equipment} level={level} />
      <Notes text={equipment.notes} control={notes} />
      {footer}
    </Card>
  );
}

export function CharacteristicCard({ characteristic: c, notes, footer }: { characteristic: Characteristic; notes?: NotesControl; footer?: ReactNode }) {
  const content = useContent();
  const { language, t } = useLanguage();
  const at = (field: string) => ({ tab: 'Characteristics' as const, id: c.id, field });
  return (
    <Card slot={<Slot type="characteristic" id={c.id} name={c.name} size="card" />} title={inLanguage(content, language, at('name'), c.name, c.name_en)} status={c.status} subtitle={<span className={styles.id}>{c.id}</span>}>
      {c.on_crit && <h4 className={styles.crit}><Icon name="spark" size="text" before />{t('card.onCrit')}</h4>}
      <p className={styles.description}>
        <RichText text={inLanguage(content, language, at('description'), c.description, c.description_en)} exclude={c.id} numbers={{ level: 1, value: null }} />
      </p>
      <Notes text={c.notes} control={notes} />
      {footer}
    </Card>
  );
}

/* --- item ------------------------------------------------------------------------ */

/** What it costs, how long it takes to use and what the target rolls, at the level picked in the card. */
function ItemFacts({ item, level, onLevel }: { item: Item; level: number; onLevel: (level: number) => void }) {
  const { language, t } = useLanguage();
  const { cast_time, save_stat, dc_stat } = item;
  const price = itemPrice(item, level);
  return (
    <dl className={styles.facts}>
      <LevelStepper level={level} onLevel={onLevel} />
      {price !== null && (
        <div>
          <dt>{t('card.price')}</dt>
          <dd><Together><Icon name="coin" size="large" /><ScaledText tip={t('card.priceTip', { price: formatMoney(itemPrice(item, 1)!, language) })}>{formatMoney(price, language)}</ScaledText></Together></dd>
        </div>
      )}
      {cast_time && <div><dt>{t('card.useTime')}</dt><dd><CastTime name={cast_time} size="large" /></dd></div>}
      {save_stat && (
        <div>
          <dt>{t('card.save')}</dt>
          <dd><Together><StatIcon code={save_stat} size="large" /><StatAbbr code={save_stat} /></Together></dd>
          <dd className={styles.dc}>
            {t('card.dc')} <ScaledText tip={t('card.dcTip', { dc: itemDc(1) })}>{itemDc(level)}</ScaledText> + {dc_stat ? <Together><StatIcon code={dc_stat} /><StatAbbr code={dc_stat} /></Together> : t('card.weaponStat')}
          </dd>
        </div>
      )}
    </dl>
  );
}

export function ItemCard({ item, notes }: { item: Item; notes?: NotesControl }) {
  const content = useContent();
  const { language, t } = useLanguage();
  const [level, setLevel] = useState(1);
  const at = (field: string) => ({ tab: 'Items' as const, id: item.id, field });
  return (
    <Card slot={<ItemSlot item={item} size="card" />} title={inLanguage(content, language, at('name'), item.name, item.name_en)} status={item.status} subtitle={<span className={styles.id}>{item.id}</span>}>
      <ItemFacts item={item} level={level} onLevel={setLevel} />
      {item.categories.length > 0 && (
        <ul className={styles.tags} aria-label={t('card.categories')}>
          {item.categories.map((c) => <li key={c}><Tag name={c} /></li>)}
        </ul>
      )}
      <p className={styles.description}>
        <RichText text={inLanguage(content, language, at('description'), item.description, item.description_en)} exclude={item.id} numbers={{ level, value: null, of: 'item' }} />
      </p>
      <Origins inspiredBy={item.inspired_by} stolenFrom={item.stolen_from} />
      <Notes text={item.notes} control={notes} />
    </Card>
  );
}

/* --- discipline ------------------------------------------------------------------ */

export function DisciplineCard({ discipline }: { discipline: Discipline }) {
  const content = useContent();
  const { language } = useLanguage();
  const at = (field: string) => ({ tab: 'Disciplines' as const, id: discipline.id, field });
  return (
    <Card slot={<Slot type="discipline" id={discipline.id} name={discipline.name} size="card" />} title={inLanguage(content, language, at('name'), discipline.name, discipline.name_en)} status={discipline.status} subtitle={<><span className={styles.id}>{discipline.id}</span> · {discipline.source}</>}>
      {discipline.description && (
        <p className={styles.description}>
          <RichText text={inLanguage(content, language, at('description'), discipline.description, discipline.description_en)} />
        </p>
      )}
    </Card>
  );
}
