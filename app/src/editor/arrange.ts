/**
 * "Ordenar por" and "Agrupar por": the filtered rows in the order picked, split under a
 * divider per value. Which fields can be picked is read from the content types.
 *
 * Values picked from a list (categories, status, dice...) go in the list's own order, not
 * alphabetically: melee before ranged, draft before official, d8 before d10. Rows with
 * nothing in the field always come last.
 */
import { CONTENT_TYPES, englishKey, type ContentType, type Field, type Row, type Tables } from '@wander/content';
import type { Language } from '@wander/rules';
import { interpolate, MESSAGES, type IconName } from '@wander/ui';
import type { Filters } from './filters.ts';
import { autoEnglish, splitTags, symbolOf } from './options.ts';
import { cellText } from './sheetCells.ts';

export interface RowGroup {
  /** The value its rows share. '' when they have none, or when nothing is grouped. */
  value: string;
  rows: Row[];
}

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim());
const picksFromList = (f: Field) => f.type === 'enum' || f.type === 'reference' || (f.type === 'tags' && !!f.options);

/** The fields rows can be sorted by: anything but long texts, links, colors and child rows. */
export const sortFields = (type: ContentType) => type.fields.filter((f) => !f.system && (picksFromList(f) || f.type === 'text' || f.type === 'number' || f.type === 'boolean'));

/** The fields rows can be grouped by: the ones where many rows share a value. A keyword's category is typed, not picked. */
export const groupFields = (type: ContentType) => type.fields.filter((f) => !f.system && (picksFromList(f) || f.type === 'boolean' || (f.type === 'number' && f.integer) || f.key === 'category'));

/** A row's value in a field, in the language it's read in. With several tags the first one counts, so a row is never in two groups. */
function valueIn(field: Field, row: Row, type: ContentType, tables: Tables, language: Language): string {
  if (field.type === 'boolean') return String(row[field.key] === true);
  if (field.translatable && language === 'en') return text(row[englishKey(field)]) || autoEnglish(tables, type.tab, text(row.id), field.key) || text(row[field.key]);
  return field.type === 'tags' ? splitTags(text(row[field.key]))[0] ?? '' : text(row[field.key]);
}

/** The values of a field's list, in the list's order. */
function listOrder(field: Field, tables: Tables): string[] {
  if (field.type === 'boolean') return ['true', 'false'];
  if (field.type === 'reference') {
    const type = (CONTENT_TYPES as readonly ContentType[]).find((t) => t.id === field.to);
    return type ? tables[type.tab].map((r) => text(r.id)) : [];
  }
  if ((field.type !== 'enum' && field.type !== 'tags') || !field.options) return [];
  if (Array.isArray(field.options)) return [...field.options];
  const { tab, column } = field.options as { tab: keyof Tables; column: string };
  return tables[tab].map((r) => text(r[column]));
}

/** Compares two values of a field. Nothing comes last, whichever way the rest goes. */
function comparer(field: Field, tables: Tables, descending = false) {
  const places = new Map(listOrder(field, tables).map((value, i) => [value, i]));
  const place = (value: string) => places.get(value) ?? places.size;
  const direction = descending ? -1 : 1;
  return (a: string, b: string) => {
    if (!a || !b) return Number(!a) - Number(!b);
    return direction * (place(a) - place(b) || a.localeCompare(b, 'pt', { numeric: true, sensitivity: 'base' }));
  };
}

/** The rows in their groups. Without a grouping, one group with every row. `language`: the one the view shows the names in. */
export function arrange(type: ContentType, tables: Tables, rows: Row[], { sort, descending, group }: Pick<Filters, 'sort' | 'descending' | 'group'>, language: Language): RowGroup[] {
  const of = (field: Field, row: Row) => valueIn(field, row, type, tables, language);
  const sortField = type.fields.find((f) => f.key === sort);
  let sorted = rows;
  if (sortField) {
    const compare = comparer(sortField, tables, descending);
    sorted = [...rows].sort((a, b) => compare(of(sortField, a), of(sortField, b)));
  } else if (descending) sorted = [...rows].reverse();

  const groupField = type.fields.find((f) => f.key === group);
  if (!groupField) return [{ value: '', rows: sorted }];
  const groups = new Map<string, Row[]>();
  for (const row of sorted) {
    const value = of(groupField, row);
    const own = groups.get(value);
    if (own) own.push(row);
    else groups.set(value, [row]);
  }
  const compare = comparer(groupField, tables);
  return [...groups].map(([value, own]) => ({ value, rows: own })).sort((a, b) => compare(a.value, b.value));
}

/** What a group's divider says: "⚔ Corpo-a-corpo", "Nível 2", "Fonte: vazio". */
export function groupTitle(type: ContentType, group: string, value: string, tables: Tables, language: Language): { icon?: IconName; name: string } | null {
  const field = type.fields.find((f) => f.key === group);
  if (!field) return null;
  const words = MESSAGES[language];
  const label = field.label[language];
  if (!value) return { name: interpolate(words['editor.groupEmpty'], { field: label }) };
  if (field.type === 'boolean') return { name: `${label}: ${words[value === 'true' ? 'editor.yes' : 'editor.no']}` };
  if (field.type === 'number') return { name: `${label} ${cellText(field, Number(value), tables, language)}` };
  return { icon: symbolOf(field, value), name: cellText(field, value, tables, language) };
}
