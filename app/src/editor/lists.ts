/**
 * The Lists screen's view of a change, applied to the tables on screen: the same plan
 * the adapter writes (planLookupChange), so what the Editor shows right after a save is
 * what the sheet now holds. The sheet is read again afterwards for what it computes
 * itself (the automatic English of a new name).
 */
import { planLookupChange, type LookupTab, type Row, type TabName, type Tables } from '@wander/content';

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim());

/**
 * A list row created (original null), changed (renamed rows follow), or deleted (values
 * null, and rows using the name drop it).
 */
export function applyLookupChange(tables: Tables, tab: LookupTab, original: string | null, values: Row | null): Tables {
  const next: Tables = { ...tables };
  if (original === null) {
    if (values) next[tab] = [...tables[tab], { ...values, name: text(values.name) }];
    return next;
  }
  const name = values ? text(values.name ?? original) : null;
  const plan = planLookupChange(tables, tab, original, name);
  const changed = new Map<TabName, Row[]>();
  const rowsOf = (t: TabName) => changed.get(t) ?? (changed.set(t, [...tables[t]]), changed.get(t)!);
  if (name !== original) {
    for (const edit of plan.edits) {
      const rows = rowsOf(edit.tab);
      rows[edit.index] = { ...rows[edit.index], [edit.column]: edit.value };
    }
  }
  const doomed = new Set(plan.translations);
  if (name === null) changed.set('Translations', tables.Translations.filter((_, i) => !doomed.has(i)));
  else changed.set('Translations', tables.Translations.map((r, i) => (doomed.has(i) ? { ...r, id: name } : r)));
  changed.set(
    tab,
    values ? tables[tab].map((r) => (text(r.name) === original ? { ...r, ...values, name: name! } : r)) : tables[tab].filter((r) => text(r.name) !== original),
  );
  for (const [t, rows] of changed) next[t] = rows;
  return next;
}
