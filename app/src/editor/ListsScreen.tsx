/**
 * The Lists screen: the names skills and traits pick from (categories, trait tiers,
 * cast times, cost scales), each a name with its English and nothing else, plus a
 * tier's PD. Create, rename and delete here. A rename or delete reaches every row that
 * uses the name (lookups.ts in @wander/content), and a delete asks first, listing them.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { LOOKUP_LISTS, lookupProblems, planLookupChange, type LookupList, type Row, type Tables } from '@wander/content';
import { compareTiers, signedPd } from '@wander/rules';
import { useLanguage } from '@wander/ui';
import type { RowValues } from '../adapters/sheets/adapter.ts';
import type { CellValue } from '../adapters/sheets/transport.ts';
import { EnglishInput, FieldInput } from './fields.tsx';
import { problemText, useLookupActions } from './QuickCreate.tsx';
import styles from './editor.module.css';

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim());

/** A list's rows in the order dropdowns show them: tiers worst to best, the rest alphabetical. */
function ordered(tables: Tables, list: LookupList): Row[] {
  const rows = tables[list.tab].filter((r) => text(r.name));
  if (list.tab === 'TraitTiers') {
    const pd = (r: Row) => (typeof r.pd === 'number' ? r.pd : null);
    return [...rows].sort((a, b) => compareTiers({ name: text(a.name), pd: pd(a) }, { name: text(b.name), pd: pd(b) }));
  }
  return [...rows].sort((a, b) => text(a.name).localeCompare(text(b.name), 'pt', { sensitivity: 'base' }));
}

export function ListsScreen({ tables }: { tables: Tables }) {
  const { language, t } = useLanguage();
  const [tab, setTab] = useState(LOOKUP_LISTS[0].tab);
  const [editing, setEditing] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const list = LOOKUP_LISTS.find((l) => l.tab === tab)!;
  const rows = useMemo(() => ordered(tables, list), [tables, list]);
  // How many rows use each name, for the list and the rename note.
  const uses = useMemo(() => new Map(rows.map((r) => [text(r.name), planLookupChange(tables, tab, text(r.name), null).edits.length])), [tables, tab, rows]);
  const auto = (name: string) => text(tables.Translations.find((r) => text(r.table) === tab && text(r.id) === name && text(r.field) === 'name')?.auto_en);
  const choose = (next: typeof tab) => {
    setTab(next);
    setEditing(null);
    setCreating(false);
  };

  return (
    <section className={styles.lists}>
      <p className={styles.muted}>{t('lists.hint')}</p>
      <div className={styles.listPicker} role="group" aria-label={t('editor.lists')}>
        {LOOKUP_LISTS.map((l) => (
          <button key={l.tab} type="button" aria-pressed={l.tab === tab} onClick={() => choose(l.tab)}>{l.label.plural[language]}</button>
        ))}
      </div>
      <div className={styles.bulkRow}>
        <button type="button" className={styles.add} onClick={() => { setCreating(true); setEditing(null); }} disabled={creating}>
          + {t('editor.newOf', { type: list.label.singular[language] })}
        </button>
        <span className={styles.muted}>{t('editor.count', { count: rows.length })}</span>
      </div>
      {creating && <RowForm key={`new-${tab}`} list={list} tables={tables} row={null} uses={0} auto="" onDone={() => setCreating(false)} />}
      <ul className={styles.lookupRows}>
        {rows.map((r) => {
          const name = text(r.name);
          const n = uses.get(name) ?? 0;
          if (editing === name) return <li key={name}><RowForm list={list} tables={tables} row={r} uses={n} auto={auto(name)} onDone={() => setEditing(null)} /></li>;
          const en = text(r.name_en) || auto(name);
          return (
            <li key={name} className={styles.lookupRow}>
              <div className={styles.lookupName}>
                <strong>{name}{typeof r.pd === 'number' && ` (${t('trait.pd', { cost: signedPd(r.pd) })})`}</strong>
                {en && en !== name && <span className={styles.muted}> · {en}</span>}
                <span className={styles.lookupUses}>{n ? t('lists.uses', { count: n }) : t('lists.unused')}</span>
              </div>
              <button type="button" className={styles.secondary} onClick={() => { setEditing(name); setCreating(false); }}>{t('editor.edit')}</button>
              <button type="button" className={styles.remove} onClick={() => setDeleting(name)}>{t('lists.delete')}</button>
            </li>
          );
        })}
      </ul>
      {deleting !== null && <DeleteDialog list={list} tables={tables} name={deleting} onClose={() => setDeleting(null)} />}
    </section>
  );
}

/** One list row being created (row null) or changed. */
function RowForm({ list, tables, row, uses, auto, onDone }: { list: LookupList; tables: Tables; row: Row | null; uses: number; auto: string; onDone: () => void }) {
  const { language, t } = useLanguage();
  const { create, update } = useLookupActions();
  const original = row ? text(row.name) : null;
  const [values, setValues] = useState<Row>(() => ({ name: '', name_en: '', ...row }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const problems = lookupProblems(tables[list.tab], list, values, original);
  const nameField = list.fields.find((f) => f.key === 'name')!;
  const renaming = original !== null && text(values.name) !== original;
  // Only what changed is written, so a tier's PD edit leaves its name (and every row using it) alone.
  const changed = Object.fromEntries(Object.entries(values).filter(([k, v]) => !row || v !== row[k])) as RowValues;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const clean = { ...changed, ...('name' in changed ? { name: text(values.name) } : {}) };
      if (original === null) await create(list.tab, { ...values, name: text(values.name) } as RowValues);
      else if (Object.keys(clean).length) await update(list.tab, original, clean);
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <form className={styles.lookupForm} onSubmit={(e) => { e.preventDefault(); if (!problems.length) void save(); }}>
      <div className={styles.fields}>
        {list.fields.map((f) => (
          <div key={f.key}>
            <FieldInput field={f} value={(values[f.key] as CellValue) ?? ''} tables={tables} onChange={(v) => setValues({ ...values, [f.key]: v })}
              problems={problems.filter((p) => p.field === f.key && (original !== null || text(values[f.key]) !== '' || p.kind !== 'required')).map((p) => problemText(t, list, language, p))} />
            {f.key === 'name' && <EnglishInput field={nameField} value={(values.name_en as CellValue) ?? ''} auto={auto} onChange={(v) => setValues({ ...values, name_en: v })} />}
          </div>
        ))}
      </div>
      {renaming && uses > 0 && <p className={styles.muted}>{t('lists.renameNote', { count: uses })}</p>}
      {error && <p className={styles.problem}>{t('editor.error', { message: error })}</p>}
      <div className={styles.bulkRow}>
        <button type="button" className={styles.secondary} onClick={onDone} disabled={busy}>{t('editor.cancel')}</button>
        <button type="submit" className={styles.primary} disabled={busy || problems.length > 0 || (original !== null && !Object.keys(changed).length)}>
          {busy ? t('editor.saving') : original === null ? t('lists.create') : t('editor.save')}
        </button>
      </div>
    </form>
  );
}

/** Asks before deleting a name, listing every row that loses it. */
function DeleteDialog({ list, tables, name, onClose }: { list: LookupList; tables: Tables; name: string; onClose: () => void }) {
  const { language, t } = useLanguage();
  const { remove } = useLookupActions();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const { edits } = planLookupChange(tables, list.tab, name, null);
  const skillName = (id: string) => text(tables.Skills.find((r) => text(r.id) === id)?.name);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await remove(list.tab, name);
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className={styles.dialog} onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}>
      <p className={styles.dialogMessage}>{t('lists.confirmDelete', { name, list: list.label.plural[language] })}</p>
      {edits.length ? (
        <>
          <p className={styles.problem}>{t('lists.deleteUses', { count: edits.length })}</p>
          <ul className={styles.dialogList}>
            {edits.map((e, i) => <li key={i}>{e.owner}{skillName(e.owner) && ` · ${skillName(e.owner)}`} ({e.use.label[language]})</li>)}
          </ul>
        </>
      ) : <p className={styles.muted}>{t('lists.unused')}</p>}
      {error && <p className={styles.problem}>{t('editor.error', { message: error })}</p>}
      <div className={styles.dialogActions}>
        <button type="button" className={styles.secondary} onClick={onClose} disabled={busy}>{t('editor.cancel')}</button>
        <button type="button" className={styles.danger} onClick={confirm} disabled={busy}>{busy ? t('editor.saving') : t('lists.delete')}</button>
      </div>
    </dialog>
  );
}
