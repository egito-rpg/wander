/** The pop-ups that fill a place on the sheet: everything it can hold on one side, and the one being looked at on the other. */
import { useState, type ReactNode } from 'react';
import { costsOf, deriveSheet, fitsIn, planTraitLevel, signedPd, statGroups, takesMorePd, traitKind, type GearSlot, type Skill } from '@wander/rules';
import { Costs, Icon, ItemSlot, RichText, SkillSlot, SkillTree, Slot, StatRequirements, useContent, useLanguage } from '@wander/ui';
import type { Pick } from '../contexts.ts';
import { EquipmentDetail, Gist, ItemDetail, Requires, SkillDetail } from './details.tsx';
import { PdLeft } from './numbers.tsx';
import { Button, Popup } from './parts.tsx';
import styles from './sheet.module.css';
import { useSheet } from './useSheet.ts';
import { useWords } from './useWords.ts';

const matches = (name: string, search: string) => name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());

function Search({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useLanguage();
  return <label className={styles.search}><Icon name="lens" /><input className={styles.input} aria-label={t('character.search')} placeholder={t('character.search')} value={value} onChange={(e) => onChange(e.target.value)} /></label>;
}

/** Why it can't be taken yet, on its line of the list. */
const Locked = ({ children }: { children: ReactNode }) => <span className={`${styles.lineCost} ${styles.locked}`}>{children}<Icon name="padlock" /></span>;
const Nothing = () => <p className={styles.quiet}>{useLanguage().t('character.nothing')}</p>;

/** One line of a list. */
const Line = ({ selected, off, has, onClick, children }: { selected: boolean; off?: boolean; has?: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" role="option" aria-selected={selected} className={styles.line} data-off={off || undefined} data-has={has || undefined} onClick={onClick}>{children}</button>
);

export const slotLabel = (slot: GearSlot) => (slot === 'w1' ? 'character.slot.weapon' : slot === 'w2' ? 'character.slot.offhand' : slot.startsWith('v') ? 'character.slot.veste' : 'character.slot.item');

function GearPicker({ slot }: { slot: GearSlot }) {
  const content = useContent();
  const { sheet, d, set, pick } = useSheet();
  const { t } = useLanguage();
  const { name } = useWords();
  const held = sheet.gear[slot];
  const isItem = slot.startsWith('i');
  // What the character can use comes first, the rest after it with a padlock.
  const fits = content.equipment.filter((e) => fitsIn(slot, e)).sort((a, b) => Number(d.canUse(b)) - Number(d.canUse(a)));
  const [search, setSearch] = useState('');
  const [id, setId] = useState(held ?? (isItem ? content.item : fits)[0]?.id);
  const equipment = isItem ? undefined : content.equipment.find((e) => e.id === id);
  const item = isItem ? content.item.find((i) => i.id === id) : undefined;
  const items = isItem ? content.item.filter((i) => matches(name('Items', i), search)) : [];
  const rows = isItem ? [] : fits.filter((e) => matches(name('Equipment', e), search));

  const put = (to?: string) => {
    set((next) => { if (to) next.gear[slot] = to; else delete next.gear[slot]; });
    pick(null);
  };
  const action = held === id
    ? <Button onClick={() => put()}>{t('character.takeOff')}</Button>
    : <Button main disabled={!!equipment && !d.canUse(equipment)} onClick={() => put(id)}>{t(held ? 'character.replace' : isItem ? 'character.store' : 'character.equip')}</Button>;
  const title = t(slotLabel(slot));
  return (
    <Popup title={title} onClose={() => pick(null)}>
      <Search value={search} onChange={setSearch} />
      <div className={styles.pair}>
        <div className={styles.list} role="listbox" aria-label={title}>
          {items.map((i) => <Line key={i.id} selected={i.id === id} onClick={() => setId(i.id)}><ItemSlot item={i} size="row" /><span className={styles.lineName}>{name('Items', i)}</span></Line>)}
          {rows.map((e) => (
            <Line key={e.id} selected={e.id === id} off={!d.canUse(e)} onClick={() => setId(e.id)}>
              <Slot type="equipment" id={e.id} name={e.category} size="row" />
              <span className={styles.lineName}>{name('Equipment', e)}<small><Gist of={e} /></small></span>
              {!d.canUse(e) && <Locked><StatRequirements groups={statGroups(e)} /></Locked>}
            </Line>
          ))}
          {!items.length && !rows.length && <Nothing />}
        </div>
        <div className={styles.shown}>
          {equipment && <EquipmentDetail key={id} equipment={equipment} action={action} />}
          {item && <ItemDetail item={item} action={action} />}
        </div>
      </div>
    </Popup>
  );
}

const without = (levels: string[], id?: string) => {
  const at = id ? levels.indexOf(id) : -1;
  return at < 0 ? levels : levels.toSpliced(at, 1);
};

function TraitPicker({ kind, at }: { kind: 'facilidade' | 'complicacao'; at?: string }) {
  const content = useContent();
  const { sheet, d: now, set, pick } = useSheet();
  const { t } = useLanguage();
  const { name, text, tier } = useWords();
  // Choosing another one replaces it, so everything is checked as if it was already gone.
  const others = without(sheet.levels, at);
  const d = at ? deriveSheet({ ...sheet, levels: others }, content) : now;
  const traits = content.trait.map((trait) => ({ trait, levels: trait.levels.filter((l) => traitKind(d.pdOf(l)) === kind) })).filter((x) => x.levels.length);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState(at ?? traits[0]?.levels[0]?.id);
  /** The levels to pick one from, when what's picked needs another one with it. */
  const [asking, setAsking] = useState<string[] | null>(null);
  const shown = traits.find((x) => x.levels.some((l) => l.id === picked));
  const level = shown?.levels.find((l) => l.id === picked);

  const has = (id: string) => sheet.levels.includes(id);
  const pdOf = (id: string) => { const l = content.traitLevelsById.get(id); return l ? d.pdOf(l) : 0; };
  const plan = level && planTraitLevel(d.holder, level.id, content);
  const full = !!plan?.unmet.some((u) => u.kind === 'traitLimit');
  const poor = kind === 'facilidade' && !!plan && d.numbers.PD.value + plan.add.reduce((sum, id) => sum + pdOf(id), 0) < 0;
  const look = (id: string) => { setPicked(id); setAsking(null); };
  const keep = (levels: string[]) => { set((next) => { next.levels = levels; }); pick(null); };
  const add = (id: string, picks: string[] = []) => {
    const { add: added, unmet } = planTraitLevel(d.holder, id, content, picks);
    const choice = unmet.find((u) => u.kind === 'choose');
    setAsking(choice?.options ?? null);
    if (!unmet.length) keep([...others, ...added]);
  };
  const rows = traits.filter((x) => matches(name('Traits', x.trait), search));
  const title = t(`character.traits.${kind}`);
  return (
    <Popup title={title} left={<PdLeft />} onClose={() => pick(null)}>
      <Search value={search} onChange={setSearch} />
      <div className={styles.pair}>
        <div className={styles.list} role="listbox" aria-label={title}>
          {rows.map(({ trait, levels }) => (
            <Line key={trait.id} selected={trait === shown?.trait} onClick={() => look((levels.find((l) => has(l.id)) ?? levels[0]).id)}>
              <span className={styles.lineName}>{name('Traits', trait)}</span>
              {levels.filter((l) => has(l.id)).map((l) => <b key={l.id} className={styles.pd} data-kind={kind}>{signedPd(d.pdOf(l))}</b>)}
            </Line>
          ))}
          {!rows.length && <Nothing />}
        </div>
        {shown && level && (
          <div className={`${styles.shown} ${styles.simple}`}>
            <div className={styles.detailHead}>
              <h2>{name('Traits', shown.trait)}</h2>
              {level.id === at
                ? <Button onClick={() => keep(others)}>{t('character.takeOff')}</Button>
                : <Button main disabled={full || poor} onClick={() => add(level.id)}>{t(full ? 'character.noRoom' : poor ? 'character.noPd' : at ? 'character.replace' : 'character.choose')}</Button>}
            </div>
            <div className={styles.scale} role="radiogroup" aria-label={t('character.level')}>
              {shown.levels.map((l) => (
                <button key={l.id} type="button" role="radio" aria-checked={l.id === level.id} aria-label={`${tier(l)}, ${signedPd(d.pdOf(l))} ${t('character.pd')}`} data-kind={kind} onClick={() => look(l.id)}>
                  <b>{signedPd(d.pdOf(l))}</b>{tier(l)}
                </button>
              ))}
            </div>
            {asking
              ? <div className={styles.row}>{t('character.alongWith')} {asking.map((id) => { const other = content.traitLevelsById.get(id); return other && <Button key={id} onClick={() => add(level.id, [id])}>{tier(other)}</Button>; })}</div>
              : <><p><RichText text={text('TraitLevels', level)} /></p><Requires of={level} /></>}
          </div>
        )}
      </div>
    </Popup>
  );
}

function SkillPicker({ at }: { at?: string }) {
  const content = useContent();
  const { sheet, d: now, set, pick } = useSheet();
  const { t } = useLanguage();
  const { name, skillAsks } = useWords();
  // Like in TraitPicker: another one takes its place.
  const d = at ? deriveSheet({ ...sheet, skills: sheet.skills.filter((s) => s.id !== at) }, content) : now;
  const [search, setSearch] = useState('');
  const [discipline, setDiscipline] = useState('');
  const [only, setOnly] = useState(true);
  const [tree, setTree] = useState(false);
  const [picked, setPicked] = useState(at);

  const pdIn = (id: string) => sheet.skills.find((s) => s.id === id)?.pd;
  const open = (skill: Skill) => d.missing(skill).length === 0;
  const found = content.skill.filter((s) => (!only || open(s) || pdIn(s.id)) && matches(name('Skills', s), search));
  const disciplines = content.discipline.filter((x) => found.some((s) => s.discipline_id === x.id));
  // One the filters emptied shows as if none was chosen. The tree always needs one.
  const chosen = disciplines.some((x) => x.id === discipline) ? discipline : '';
  const root = chosen || disciplines[0]?.id;
  const listed = found.filter((s) => !chosen || s.discipline_id === chosen);
  const skill = content.skillsById.get(picked ?? '') ?? listed.find((s) => !pdIn(s.id)) ?? listed[0];
  const pd = skill && pdIn(skill.id);
  const poor = d.numbers.PD.value < 1;

  const view = (to: boolean) => {
    setTree(to);
    if (to && !chosen && skill) setDiscipline(skill.discipline_id);
  };
  const change = (id: string) => {
    setDiscipline(id);
    if (tree) setPicked(found.find((s) => s.discipline_id === id)?.id ?? picked);
  };
  const learn = (id: string) => {
    set((next) => { next.skills = at ? next.skills.map((s) => (s.id === at ? { id, pd: 1 } : s)) : [...next.skills, { id, pd: 1 }]; });
    pick(null);
  };
  const forget = (id: string) => { set((next) => { next.skills = next.skills.filter((s) => s.id !== id); }); pick(null); };
  const invest = (id: string, by: number) => set((next) => { const own = next.skills.find((s) => s.id === id); if (own) own.pd += by; });

  const action = skill && (pd ? (
    <>
      {takesMorePd(skill) && (
        <span className={styles.stepper}>
          <button type="button" aria-label={t('character.lessPd')} disabled={pd <= 1} onClick={() => invest(skill.id, -1)}>−</button>
          <output>{pd} {t('character.pd')}</output>
          <button type="button" aria-label={t('character.morePd')} disabled={now.numbers.PD.value < 1} onClick={() => invest(skill.id, 1)}>+</button>
        </span>
      )}
      <Button onClick={() => forget(skill.id)}>{t('character.takeOff')}</Button>
    </>
  ) : <Button main disabled={!open(skill) || poor} onClick={() => learn(skill.id)}>{t(open(skill) && poor ? 'character.noPd' : at ? 'character.replace' : 'character.learn')}</Button>);
  return (
    <Popup title={t('character.slot.skill')} left={<PdLeft />} onClose={() => pick(null)}>
      <div className={styles.filters}>
        <Search value={search} onChange={setSearch} />
        <span className={styles.select}>
          <select className={styles.input} aria-label={t('character.discipline')} value={tree ? root : chosen} onChange={(e) => change(e.target.value)}>
            {!tree && <option value="">{t('character.allDisciplines')}</option>}
            {disciplines.map((x) => <option key={x.id} value={x.id}>{name('Disciplines', x)}</option>)}
          </select>
          <Icon name="down" />
        </span>
        <label className={styles.check}><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />{t('character.available')}</label>
        <div className={styles.switch} role="group" aria-label={t('character.seeAs')}>
          <button type="button" aria-pressed={!tree} onClick={() => view(false)}><Icon name="list" />{t('character.asList')}</button>
          <button type="button" aria-pressed={tree} onClick={() => view(true)}><Icon name="links" />{t('character.viewTree')}</button>
        </div>
      </div>
      <div className={`${styles.pair} ${tree ? styles.wide : ''}`}>
        {tree && root ? <div className={styles.treeBox}><SkillTree disciplineId={root} taken={sheet.skills.map((s) => s.id)} selected={skill?.id} onSelect={setPicked} follow /></div> : (
          <div className={styles.list} role="listbox" aria-label={t('character.skills')}>
            {listed.map((s) => (
              <Line key={s.id} selected={s.id === skill?.id} off={!open(s)} has={!!pdIn(s.id)} onClick={() => setPicked(s.id)}>
                <SkillSlot skill={s} size="row" />
                <span className={styles.lineName}>{name('Skills', s)}</span>
                {open(s) ? <span className={styles.lineCost}><Costs costs={costsOf(s)} /></span> : <Locked><StatRequirements groups={statGroups(s)} /></Locked>}
              </Line>
            ))}
            {!listed.length && <Nothing />}
          </div>
        )}
        <div className={styles.shown}>{skill && <SkillDetail skill={skill} action={action} needs={!open(skill) && t('character.needs', { what: skillAsks(skill, d) })} />}</div>
      </div>
    </Popup>
  );
}

export function Picker({ what }: { what: Pick }) {
  if (what.kind === 'gear') return <GearPicker slot={what.slot} />;
  if (what.kind === 'skill') return <SkillPicker at={what.at} />;
  return <TraitPicker kind={what.kind} at={what.at} />;
}
