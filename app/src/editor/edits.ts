/**
 * The sheet view's unsaved cells, as pure functions. Only what changed is kept, per row:
 * a cell of a row nobody else touched, never a copy of the whole row. So a new read of
 * the sheet shows through everywhere else, and a save sends nothing but the edits.
 */
import type { ContentType, Tables } from '@wander/content';
import type { ChildRow, Children, RowValues } from '../adapters/sheets/adapter.ts';
import type { CellValue } from '../adapters/sheets/transport.ts';
import { draftFrom, mergeDraft } from './draft.ts';

export interface RowEdit {
  /** The changed columns. */
  values: RowValues;
  /** The changed child tables, whole (a skill's requirements, a trait's levels). */
  children: Children;
}

/** Unsaved changes by row ID. A row whose cells are all back to what's saved isn't in it. */
export type Edits = ReadonlyMap<string, RowEdit>;

export const NO_EDITS: Edits = new Map();
const NO_EDIT: RowEdit = { values: {}, children: {} };

/** An empty cell and an unchecked box are the same thing. */
const sameCell = (a: CellValue, b: CellValue) => a === b || (!a && !b && a !== 0 && b !== 0);
const sameRows = (a: ChildRow[], b: ChildRow[]) => JSON.stringify(a) === JSON.stringify(b);

/** `edit` without the parts that match what's saved. */
function changedOnly(type: ContentType, tables: Tables, id: string, edit: RowEdit): RowEdit {
  const saved = draftFrom(type, tables, id);
  return {
    values: Object.fromEntries(Object.entries(edit.values).filter(([column, value]) => !sameCell(value, saved.values[column] ?? ''))),
    children: Object.fromEntries(Object.entries(edit.children).filter(([key, rows]) => !sameRows(rows, saved.children[key] ?? []))),
  };
}

function withRow(edits: Edits, type: ContentType, tables: Tables, id: string, edit: RowEdit): Edits {
  const changed = changedOnly(type, tables, id, edit);
  const next = new Map(edits);
  if (Object.keys(changed.values).length || Object.keys(changed.children).length) next.set(id, changed);
  else next.delete(id);
  return next;
}

/** One cell changed. */
export function editValue(edits: Edits, type: ContentType, tables: Tables, id: string, column: string, value: CellValue): Edits {
  const edit = edits.get(id) ?? NO_EDIT;
  return withRow(edits, type, tables, id, { ...edit, values: { ...edit.values, [column]: value } });
}

/** One child table of a row changed. */
export function editChildren(edits: Edits, type: ContentType, tables: Tables, id: string, key: string, rows: ChildRow[]): Edits {
  const edit = edits.get(id) ?? NO_EDIT;
  return withRow(edits, type, tables, id, { ...edit, children: { ...edit.children, [key]: rows } });
}

/** What's still unsaved after `tables` were saved: a cell typed while the save was running stays. */
export function stillUnsaved(edits: Edits, type: ContentType, tables: Tables): Edits {
  return [...edits].reduce<Edits>((left, [id, edit]) => withRow(left, type, tables, id, edit), edits);
}

/** `edits` without these rows (deleted for good). */
export const withoutRows = (edits: Edits, ids: string[]): Edits => new Map([...edits].filter(([id]) => !ids.includes(id)));

/** The Tables as they'd be with every edit saved. */
export function mergeEdits(tables: Tables, type: ContentType, edits: Edits): Tables {
  return [...edits].reduce((merged, [id, { values, children }]) => mergeDraft(merged, type, { values: { ...values, id }, children }), tables);
}
