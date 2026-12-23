/**
 * The search, filters, sorting and grouping the Editor's views share, so switching views
 * keeps what you were looking at. Sorting and grouping happen in arrange.ts.
 */
import { englishKey, type ContentType, type Row, type Tables } from '@wander/content';
import { groupFields, sortFields } from './arrange.ts';
import { autoEnglish, optionsFor } from './options.ts';

export interface Filters {
  search: string;
  status: string;
  source: string;
  discipline: string;
  category: string;
  /** One of the row's tags. */
  tag: string;
  /** Show the Trash (deleted rows) instead of the live ones. */
  trash: boolean;
  /** The field the rows are sorted by. '' is the sheet's order. */
  sort: string;
  descending: boolean;
  /** The field the rows are grouped by, or ''. */
  group: string;
}

export const NO_FILTERS: Filters = { search: '', status: '', source: '', discipline: '', category: '', tag: '', trash: false, sort: '', descending: false, group: '' };

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim());
const fold = (value: unknown) => text(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** The rows of a type that pass the filters, in sheet order. Search matches the ID or the name in either language, ignoring case and accents. */
export function filterRows(type: ContentType, tables: Tables, f: Filters): Row[] {
  const has = (key: string) => type.fields.some((field) => field.key === key);
  const q = fold(f.search);
  const english = englishKey(type.fields.find((field) => field.key === type.nameKey)!);
  return tables[type.tab].filter((r) => {
    if (!text(r.id)) return false;
    if (has('status') && (r.status === 'deleted') !== f.trash) return false;
    if (f.status && r.status !== f.status) return false;
    if (f.source && r.source !== f.source) return false;
    if (f.discipline && r.discipline_id !== f.discipline) return false;
    if (f.category && r.category !== f.category) return false;
    if (f.tag && !text(r.categories).split(',').some((name) => name.trim() === f.tag)) return false;
    return !q || [r.id, r[type.nameKey], r[english], autoEnglish(tables, type.tab, text(r.id), type.nameKey)].some((name) => fold(name).includes(q));
  });
}

/**
 * Filters saved in an earlier visit, without what the type no longer has: a renamed category
 * or a deleted discipline would hide every row, with nothing in its dropdown to say why.
 */
export function validFilters(type: ContentType, tables: Tables, saved: unknown): Filters {
  const from = Object(saved) as Partial<Record<keyof Filters, unknown>>;
  const picked = (value: unknown, key: string) => {
    const field = type.fields.find((f) => f.key === key);
    const known = field && optionsFor(field, tables, 'pt')?.some((o) => o.value === value && value !== 'deleted');
    return known ? text(value) : '';
  };
  const fieldIn = (value: unknown, fields: { key: string }[]) => (fields.some((f) => f.key === value) ? text(value) : '');
  const trash = from.trash === true && type.fields.some((f) => f.key === 'status');
  return {
    search: typeof from.search === 'string' ? from.search : '',
    // Everything in the Trash has the same status, so there's no dropdown for it there.
    status: trash ? '' : picked(from.status, 'status'),
    source: picked(from.source, 'source'),
    discipline: picked(from.discipline, 'discipline_id'),
    category: picked(from.category, 'category'),
    tag: picked(from.tag, 'categories'),
    trash,
    sort: fieldIn(from.sort, sortFields(type)),
    descending: from.descending === true,
    group: fieldIn(from.group, groupFields(type)),
  };
}

/** How many of the dropdown filters are set (search and Trash aren't counted). */
export const activeFilters = (f: Filters) => [f.discipline, f.category, f.tag, f.status, f.source].filter(Boolean).length;
