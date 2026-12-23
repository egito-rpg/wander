/**
 * One control per field type, so the form is generated from the content types:
 * text and links are inputs, rich text a textarea, numbers number inputs, enums and
 * references dropdowns (with type-ahead when there are many options), stats their symbols, tags chips,
 * subtables a list of child rows, modifiers a list of stat changes.
 */
import { Fragment, memo, useId, useState } from 'react';
import { ANY_STAT, englishKey, type Field, type Tables } from '@wander/content';
import { usesValue } from '@wander/rules';
import { NamedIcon, StatPicker, useLanguage } from '@wander/ui';
import type { ChildRow, Children } from '../adapters/sheets/adapter.ts';
import type { CellValue } from '../adapters/sheets/transport.ts';
import { columnsOf, nextChildId, toNumber } from './draft.ts';
import { nextGroup, requirementGroups } from './groups.ts';
import { CREATE_NEW, listOf, QuickCreate } from './QuickCreate.tsx';
import { groupRuns, isLong, MODIFIER_STAT, optionsFor, picksStats, splitTags, type Option } from './options.ts';
import styles from './editor.module.css';

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));
/** A modifier's stat, which isn't a field of a content type. */

/**
 * A long list of choices for type-ahead. Its options come from the cache, so it re-renders
 * only after a new read of the sheet. A datalist can't show group headings, so each
 * option starts with its group ("Nível 2 · ARC-05 · ...").
 */
const OptionList = memo(function OptionList({ id, options }: { id: string; options: Option[] }) {
  const { language } = useLanguage();
  return <datalist id={id}>{options.map((o) => <option key={o.value} value={o.value}>{o.group ? `${o.group[language]} · ${o.label}` : o.label}</option>)}</datalist>;
});

/** The <option>s of a dropdown, under a heading per group when the options have groups. */
export function Options({ options }: { options: Option[] }) {
  const { language } = useLanguage();
  return (
    <>
      {groupRuns(options).map((run, i) => {
        const items = run.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>);
        return run.group ? <optgroup key={i} label={run.group[language]}>{items}</optgroup> : items;
      })}
    </>
  );
}

interface FieldProps {
  field: Field;
  value: CellValue;
  onChange: (value: CellValue) => void;
  tables: Tables;
  problems?: string[];
  compact?: boolean;
}

/** A field's control with its label and problems, as the form shows it. */
export function FieldInput({ field, problems = [], compact, ...control }: FieldProps) {
  const { language } = useLanguage();
  const id = useId();
  return (
    <div className={compact ? styles.fieldCompact : styles.field} data-invalid={problems.length > 0 || undefined}>
      <label htmlFor={id} className={styles.label}>
        {field.label[language]}
        {field.required && <span className={styles.required} aria-hidden> *</span>}
      </label>
      <FieldControl id={id} field={field} compact={compact} {...control} />
      {problems.map((p) => <p key={p} className={styles.problem}>{p}</p>)}
    </div>
  );
}

/** Only the control, for a place that names the field itself (a cell of the sheet view, under its column's header). */
export function FieldControl({ id, field, value, onChange, tables, compact, placeholder, inCell }: Omit<FieldProps, 'problems'> & {
  id: string;
  placeholder?: string;
  /** Over a cell of the sheet view, where picking from a list needs no button to open it. */
  inCell?: boolean;
}) {
  const { language, t } = useLanguage();
  const options = optionsFor(field, tables, language);
  // Fields picking from a list of names (categories, tiers...) can add a new name in place.
  const list = field.type === 'enum' || field.type === 'tags' ? listOf(field.options) : undefined;
  const [creating, setCreating] = useState(false);
  let control;

  if (field.type === 'richtext') {
    control = <textarea id={id} className={styles.textarea} value={text(value)} onChange={(e) => onChange(e.target.value)} rows={compact ? 2 : 5} placeholder={placeholder} />;
  } else if (field.type === 'number') {
    control = <input id={id} className={styles.input} inputMode="decimal" value={text(value)} onChange={(e) => onChange(toNumber(e.target.value))} />;
  } else if (field.type === 'boolean') {
    control = <input id={id} type="checkbox" className={styles.checkbox} checked={value === true} onChange={(e) => onChange(e.target.checked)} />;
  } else if (picksStats(field)) {
    control = (
      <StatPicker
        id={id}
        className={styles.input}
        label={field.label[language]}
        options={options!}
        value={splitTags(text(value))}
        multiple={field.type === 'tags'}
        required={field.required}
        inline={inCell}
        onChange={(codes) => onChange(codes.join(', '))}
      />
    );
  } else if (field.type === 'tags') {
    control = <TagsInput id={id} value={text(value)} options={options} onChange={onChange} canCreate={!!list} onCreate={() => setCreating(true)} />;
  } else if (options && isLong(options)) {
    // Many choices (skills, levels): type to filter.
    const list = `${id}-list`;
    control = (
      <>
        <input id={id} className={styles.input} list={list} value={text(value)} onChange={(e) => onChange(e.target.value.split(' · ')[0])} placeholder={t('editor.choose')} />
        <OptionList id={list} options={options} />
        {/* The field holds only the ID, so say which row it is. */}
        {options.find((o) => o.value === text(value)) && <span className={styles.hint}>{options.find((o) => o.value === text(value))!.label}</span>}
      </>
    );
  } else if (options) {
    control = (
      <select id={id} className={styles.input} value={text(value)} onChange={(e) => (e.target.value === CREATE_NEW ? setCreating(true) : onChange(e.target.value))}>
        <option value="">{field.required ? t('editor.choose') : '—'}</option>
        <Options options={options} />
        {text(value) && !options.some((o) => o.value === text(value)) && <option value={text(value)}>{text(value)} (?)</option>}
        {list && <option value={CREATE_NEW}>+ {t('lists.createNew', { list: list.label.singular[language].toLocaleLowerCase(language === 'pt' ? 'pt-BR' : 'en') })}</option>}
      </select>
    );
  } else {
    control = <input id={id} className={styles.input} type={field.type === 'url' ? 'url' : 'text'} value={text(value)} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />;
  }

  return (
    <>
      {control}
      {creating && list && (
        <QuickCreate
          tab={list.tab}
          onCancel={() => setCreating(false)}
          onCreated={(name) => {
            setCreating(false);
            if (field.type !== 'tags') return onChange(name);
            onChange([...splitTags(text(value)), name].join(', '));
          }}
        />
      )}
    </>
  );
}

/** The English column of a translatable field, with the automatic translation as its placeholder. */
export function EnglishInput({ field, value, auto, onChange }: { field: Field; value: CellValue; auto: string; onChange: (value: CellValue) => void }) {
  const { language, t } = useLanguage();
  const id = useId();
  const long = field.type === 'richtext';
  const props = { id, className: long ? styles.textarea : styles.input, value: text(value), placeholder: auto ? t('editor.autoHint', { text: auto }) : '', onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return (
    <div className={styles.english}>
      <label htmlFor={id} className={styles.label}>{field.label[language]} · {t('editor.english')}</label>
      {long ? <textarea {...props} rows={3} /> : <input {...props} />}
    </div>
  );
}

function TagsInput({ id, value, options, onChange, canCreate, onCreate }: {
  id: string;
  value: string;
  options: Option[] | null;
  onChange: (value: CellValue) => void;
  canCreate?: boolean;
  onCreate?: () => void;
}) {
  const { t } = useLanguage();
  const tags = splitTags(value);
  const set = (next: string[]) => onChange(next.join(', '));
  return (
    <div className={styles.tags}>
      {tags.map((tag) => (
        <span key={tag} className={styles.tag}>
          <NamedIcon name={tag} />{tag}
          <button type="button" aria-label={`${t('editor.removeRow')} ${tag}`} onClick={() => set(tags.filter((x) => x !== tag))}>×</button>
        </span>
      ))}
      {options ? (
        <select id={id} className={styles.tagAdd} value="" onChange={(e) => (e.target.value === CREATE_NEW ? onCreate?.() : e.target.value && set([...tags, e.target.value]))}>
          <option value="">+ {t('editor.addRow')}</option>
          <Options options={options.filter((o) => !tags.includes(o.value))} />
          {canCreate && <option value={CREATE_NEW}>+ {t('lists.createNewTag')}</option>}
        </select>
      ) : (
        <input
          id={id}
          className={styles.tagAdd}
          placeholder={`+ ${t('editor.addRow')}`}
          onKeyDown={(e) => {
            const input = e.currentTarget;
            if ((e.key === 'Enter' || e.key === ',') && input.value.trim()) {
              e.preventDefault();
              set([...tags, input.value.trim()]);
              input.value = '';
            }
          }}
        />
      )}
    </div>
  );
}

/* --- child rows ------------------------------------------------------------------ */

/**
 * A new child row: a level gets its next ID, a requirement a group of its own ("and")
 * unless it's added to an existing group as an alternative.
 */
function newChild(field: Extract<Field, { type: 'subtable' }>, parentId: string, siblings: ChildRow[], group = nextGroup(siblings)): ChildRow {
  const row: ChildRow = Object.fromEntries(columnsOf(field.fields).map((c) => [c, '']));
  if ('group' in row) row.group = group;
  if (field.childIds) {
    row.id = nextChildId(parentId, siblings);
    const nested: Children = {};
    for (const f of field.fields) {
      if (f.type === 'subtable') nested[f.key] = [];
      if (f.type === 'modifiers') nested.modifiers = [];
    }
    row.children = nested;
  }
  return row;
}

export function ChildrenEditor({ fields, parentId, children, onChange, tables, problems }: {
  fields: readonly Field[];
  parentId: string;
  children: Children;
  onChange: (children: Children) => void;
  tables: Tables;
  problems?: string[];
}) {
  const { language, t } = useLanguage();
  return (
    <>
      {fields.map((field) => {
        if (field.type === 'modifiers') {
          return <ModifiersEditor key="modifiers" rows={children.modifiers ?? []} tables={tables} onChange={(rows) => onChange({ ...children, modifiers: rows })} />;
        }
        if (field.type !== 'subtable') return null;
        const rows = children[field.key] ?? [];
        const set = (next: ChildRow[]) => onChange({ ...children, [field.key]: next });
        const view = (i: number) => (
          <ChildRowView
            key={String(rows[i].id ?? i)}
            field={field}
            row={rows[i]}
            tables={tables}
            onChange={(row) => set(rows.map((r, j) => (j === i ? row : r)))}
            onRemove={() => set(rows.filter((_, j) => j !== i))}
          />
        );
        const grouped = field.fields.some((f) => f.key === 'group');
        return (
          <fieldset key={field.key} className={styles.subtable}>
            <legend className={styles.legend}>{field.label[language]}</legend>
            {grouped ? (
              <>
                {requirementGroups(rows).map(({ group, indices }, g) => (
                  <Fragment key={group}>
                    {g > 0 && <span className={styles.joiner}>{t('editor.and')}</span>}
                    <div className={styles.requirementGroup}>
                      {indices.length > 1 && <span className={styles.groupHint}>{t('editor.anyOf')}</span>}
                      {indices.map((i, k) => (
                        <Fragment key={i}>
                          {k > 0 && <span className={styles.joiner}>{t('card.or')}</span>}
                          {view(i)}
                        </Fragment>
                      ))}
                      <button type="button" className={styles.add} onClick={() => set([...rows, newChild(field, parentId, rows, group)])}>+ {t('editor.addAlternative')}</button>
                    </div>
                  </Fragment>
                ))}
                <button type="button" className={styles.add} onClick={() => set([...rows, newChild(field, parentId, rows)])}>
                  + {rows.length === 0 ? t('editor.addRow') : field.addLabel ? field.addLabel[language] : t('editor.addRequirement')}
                </button>
              </>
            ) : (
              <>
                {rows.map((_, i) => view(i))}
                <button type="button" className={styles.add} onClick={() => set([...rows, newChild(field, parentId, rows)])}>+ {t('editor.addRow')}</button>
              </>
            )}
            {problems?.filter((p) => field.fields.some((f) => p.startsWith(f.key))).map((p) => <p key={p} className={styles.problem}>{p}</p>)}
          </fieldset>
        );
      })}
    </>
  );
}

/** One child row's inputs, its own child rows, and its Remove button. The group number is never an input: the boxes show it. */
function ChildRowView({ field, row, tables, onChange, onRemove }: {
  field: Extract<Field, { type: 'subtable' }>;
  row: ChildRow;
  tables: Tables;
  onChange: (row: ChildRow) => void;
  onRemove: () => void;
}) {
  const { t } = useLanguage();
  // Only a characteristic whose text has an X takes a value.
  const characteristic = field.tab === 'EquipmentCharacteristics' ? tables.Characteristics.find((c) => text(c.id) === text(row.characteristic_id)) : undefined;
  const takesValue = usesValue(text(characteristic?.description));
  const problemsOf = (key: string) => (key === 'value' && takesValue && text(row.value) === '' ? [t('editor.needsValue')] : []);
  return (
    <div className={styles.childRow}>
      {row.id && <span className={styles.childId}>{String(row.id)}</span>}
      <div className={styles.childFields}>
        {field.fields.filter((f) => f.type !== 'subtable' && f.type !== 'modifiers' && f.key !== 'group' && (field.tab !== 'EquipmentCharacteristics' || f.key !== 'value' || takesValue || text(row.value) !== '')).map((f) => (
          <div key={f.key} className={f.type === 'richtext' ? styles.childWide : f.type === 'reference' ? styles.childName : undefined}>
            <FieldInput compact field={f} value={(row[f.key] as CellValue) ?? ''} tables={tables} problems={problemsOf(f.key)} onChange={(v) => onChange({ ...row, [f.key]: v })} />
            {f.translatable && (
              <EnglishInput field={f} value={(row[englishKey(f)] as CellValue) ?? ''} auto="" onChange={(v) => onChange({ ...row, [englishKey(f)]: v })} />
            )}
          </div>
        ))}
      </div>
      {field.childIds && row.children && (
        <div className={styles.nested}>
          <ChildrenEditor fields={field.fields} parentId={String(row.id)} children={row.children} tables={tables} onChange={(nested) => onChange({ ...row, children: nested })} />
        </div>
      )}
      <button type="button" className={styles.remove} onClick={onRemove}>{t('editor.removeRow')}</button>
    </div>
  );
}

function ModifiersEditor({ rows, onChange, tables }: { rows: ChildRow[]; onChange: (rows: ChildRow[]) => void; tables: Tables }) {
  const { language, t } = useLanguage();
  const stats = optionsFor(MODIFIER_STAT, tables, language)!.filter((o) => o.value !== ANY_STAT);
  const update = (i: number, row: ChildRow) => onChange(rows.map((r, j) => (j === i ? row : r)));
  return (
    <fieldset className={styles.subtable}>
      <legend className={styles.legend}>{t('card.modifiers')}</legend>
      {rows.map((row, i) => (
        <div key={i} className={styles.modifier}>
          <StatPicker className={styles.input} label={MODIFIER_STAT.label[language]} options={stats} value={splitTags(text(row.stat))} required onChange={([stat]) => update(i, { ...row, stat })} />
          <input className={styles.input} aria-label="value" inputMode="decimal" value={text(row.value)} onChange={(e) => update(i, { ...row, value: toNumber(e.target.value) })} />
          <label className={styles.inline}>
            <input type="checkbox" checked={row.temporary === true} onChange={(e) => update(i, { ...row, temporary: e.target.checked })} /> {t('card.temporary')}
          </label>
          <button type="button" className={styles.remove} onClick={() => onChange(rows.filter((_, j) => j !== i))}>{t('editor.removeRow')}</button>
        </div>
      ))}
      <button type="button" className={styles.add} onClick={() => onChange([...rows, { stat: '', value: '', temporary: false }])}>+ {t('editor.addRow')}</button>
    </fieldset>
  );
}
