/**
 * Writing a list of names (categories, tiers, cast times, cost scales) from the Editor:
 * the actions the Lists screen and the form share, and the small "create a new one"
 * row a dropdown opens in place, so a skill can get a new category without leaving it.
 *
 * Each action writes to the sheet straight away (it isn't part of the open draft), shows
 * the result from what it wrote, and reads the sheet again in the background.
 */
import { useState } from 'react';
import { lookupList, lookupProblems, type LookupList, type LookupTab, type Row } from '@wander/content';
import { useLanguage, type MessageKey } from '@wander/ui';
import type { RowValues } from '../adapters/sheets/adapter.ts';
import { useEditorData } from './EditorData.tsx';
import { applyLookupChange } from './lists.ts';
import styles from './editor.module.css';

export function useLookupActions() {
  const { adapter, tables, apply, refresh } = useEditorData();
  const after = (tab: LookupTab, original: string | null, values: Row | null) => {
    if (tables) apply(applyLookupChange(tables, tab, original, values));
    void refresh();
  };
  return {
    create: async (tab: LookupTab, values: RowValues) => {
      await adapter.createLookup(tab, values);
      after(tab, null, values);
    },
    update: async (tab: LookupTab, original: string, values: RowValues) => {
      await adapter.updateLookup(tab, original, values);
      after(tab, original, values);
    },
    remove: async (tab: LookupTab, name: string) => {
      await adapter.deleteLookup(tab, name);
      after(tab, name, null);
    },
  };
}

/** The message for one of lookupProblems' results. */
export function problemText(t: (key: MessageKey, vars?: Record<string, string | number>) => string, list: LookupList, language: 'pt' | 'en', problem: { field: string; kind: string }) {
  const field = list.fields.find((f) => f.key === problem.field)?.label[language] ?? problem.field;
  return t(problem.kind === 'duplicate' ? 'lists.duplicate' : problem.kind === 'number' ? 'lists.number' : 'lists.required', { field });
}

/** The value a dropdown uses for its "create a new one" option. No real name starts with a NUL. */
export const CREATE_NEW = '\u0000new';

/** The list a field picks from, when it's one the Editor can add to. */
export const listOf = (options: unknown) => (options && typeof options === 'object' && 'tab' in options ? lookupList(String((options as { tab: string }).tab)) : undefined);

/**
 * A new name for a list, typed in place of the dropdown that opened it: its name, plus
 * any other required column (a tier's PD). onCreated gets the name once it's saved.
 */
export function QuickCreate({ tab, onCreated, onCancel }: { tab: LookupTab; onCreated: (name: string) => void; onCancel: () => void }) {
  const { language, t } = useLanguage();
  const { tables } = useEditorData();
  const { create } = useLookupActions();
  const list = lookupList(tab)!;
  const extra = list.fields.filter((f) => f.key !== 'name' && f.required);
  const [values, setValues] = useState<Row>({ name: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const problems = lookupProblems(tables?.[tab] ?? [], list, values, null);

  async function submit() {
    if (problems.length || busy) return;
    setBusy(true);
    setError(null);
    try {
      const name = String(values.name).trim();
      await create(tab, { ...values, name } as RowValues);
      onCreated(name);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const number = (raw: string) => (raw.trim() === '' ? '' : Number.isNaN(Number(raw.replace(',', '.'))) ? raw : Number(raw.replace(',', '.')));
  const touched = String(values.name ?? '').trim() !== '';
  return (
    <div className={styles.quickCreate} onKeyDown={(e) => {
      // Enter here must not submit the form around it, nor Escape close anything else.
      if (e.key === 'Enter') { e.preventDefault(); void submit(); }
      if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
    }}>
      <input className={styles.input} autoFocus aria-label={list.label.singular[language]} placeholder={list.label.singular[language]}
        value={String(values.name ?? '')} onChange={(e) => setValues({ ...values, name: e.target.value })} />
      {extra.map((f) => (
        <input key={f.key} className={styles.input} inputMode="decimal" aria-label={f.label[language]} placeholder={f.label[language]}
          value={String(values[f.key] ?? '')} onChange={(e) => setValues({ ...values, [f.key]: f.type === 'number' ? number(e.target.value) : e.target.value })} />
      ))}
      <button type="button" className={styles.primary} onClick={submit} disabled={busy || problems.length > 0}>{busy ? t('editor.saving') : t('lists.create')}</button>
      <button type="button" className={styles.secondary} onClick={onCancel} disabled={busy}>{t('editor.cancel')}</button>
      {touched && problems.map((p) => <p key={p.field + p.kind} className={styles.problem}>{problemText(t, list, language, p)}</p>)}
      {error && <p className={styles.problem}>{t('editor.error', { message: error })}</p>}
    </div>
  );
}
