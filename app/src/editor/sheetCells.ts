/**
 * What the sheet view shows: a type's fields as columns, a value as what its cell
 * reads, and which cell a validation problem belongs to. Pure functions, read from the
 * content types, so a new type gets its sheet without code here.
 */
import { englishKey, type ContentType, type Field, type Problem, type Row, type TabName, type Tables } from '@wander/content';
import type { Language } from '@wander/rules';
import { formatNumber, MESSAGES, type IconName } from '@wander/ui';
import type { ChildRow } from '../adapters/sheets/adapter.ts';
import type { CellValue } from '../adapters/sheets/transport.ts';
import { toNumber } from './draft.ts';
import { requirementGroups } from './groups.ts';
import { autoEnglish, MODIFIER_STAT, optionsFor, showsSymbols, splitTags, symbolOf } from './options.ts';

export interface Column {
  /** The column in Wander Data, or the child table's key. */
  key: string;
  field: Field;
  /** For an English column: the Portuguese one it translates. */
  translates?: string;
  /** Child rows (requirements, levels, modifiers): the cell sums them up and opens them. */
  isTable: boolean;
  /** Other fields shown in this column: a row fills in only one of them (see storedIn). */
  shares?: string[];
}

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));
const isTable = (field: Field) => field.type === 'subtable' || field.type === 'modifiers';

/** The form's fields as columns, in its order. A text with an English version is in the language of the page. */
export function sheetColumns(type: ContentType, language: Language): Column[] {
  const shown = type.fields.filter((f) => !f.system && f.sheetColumn === undefined && (f.language ?? language) === language);
  return shown.map((field): Column => {
    if (field.translatable && language === 'en') {
      const key = englishKey(field);
      return { key, field: { ...field, key, required: false, translatable: undefined } as Field, translates: field.key, isTable: false };
    }
    const sharing = type.fields.filter((f) => f.sheetColumn === field.key);
    if (!sharing.length) return { key: field.key, field, isTable: isTable(field) };
    // Its tooltip names every field it shows. The header stays the column's own.
    const all = [...sharing, field];
    const label = { pt: all.map((f) => f.label.pt).join(' / '), en: all.map((f) => f.label.en).join(' / ') };
    return { key: field.key, field: { ...field, label }, isTable: false, shares: sharing.map((f) => f.key) };
  });
}

/**
 * Which of a column's fields a row uses: the one it has filled in, else the one the others of its
 * category do (a new bow gets a range, a new sword a melee reach).
 */
export function storedIn(column: Column, row: Row, rows: Row[]): string {
  if (!column.shares) return column.key;
  const filled = (r: Row) => [column.key, ...column.shares!].find((key) => text(r[key]) !== '');
  const own = filled(row);
  if (own) return own;
  const alike = rows.find((r) => r.category === row.category && filled(r));
  return (alike && filled(alike)) ?? column.key;
}

/** What an empty English cell stands for on the cards: its automatic translation, else the Portuguese. */
export const untranslated = (tables: Tables, type: ContentType, row: Row, column: Column) =>
  (column.translates ? autoEnglish(tables, type.tab, text(row.id).trim(), column.translates) || text(row[column.translates]) : '');

/** A part of what a cell reads: words, or a name drawn as its symbol. */
export type Piece = string | { icon: IconName; name: string };

const joined = (parts: Piece[][], by: string) => parts.filter((p) => p.length).flatMap((p, i) => (i ? [by, ...p] : p));

/** A plain value in words: a dropdown's label, a row's name, a number in the language's format. */
export function cellText(field: Field, value: unknown, tables: Tables, language: Language): string {
  const raw = text(value);
  if (raw === '') return '';
  if (typeof value === 'number') return formatNumber(value, language);
  const nameOf = (one: string) => {
    const option = optionsFor(field, tables, language)?.find((o) => o.value === one);
    return option ? option.name ?? option.label : one;
  };
  if (field.type === 'tags' && field.options) return splitTags(raw).map(nameOf).join(', ');
  return field.type === 'enum' || field.type === 'reference' ? nameOf(raw) : raw;
}

/** One picked value: its symbol, or its name when it has none. */
function symbolOrName(field: Field, value: string, tables: Tables, language: Language): Piece {
  const name = cellText(field, value, tables, language);
  const icon = symbolOf(field, value);
  return icon ? { icon, name } : name;
}

/** A plain value as its cell shows it: symbols for what has them (stats, categories, disciplines...), else its words. */
export function cellPieces(field: Field, value: unknown, tables: Tables, language: Language): Piece[] {
  if (showsSymbols(field)) {
    const names = field.type === 'tags' ? splitTags(text(value)) : [text(value)].filter(Boolean);
    const pieces = names.map((name) => symbolOrName(field, name, tables, language));
    // Symbols stand side by side. A name next to anything needs its comma.
    return pieces.flatMap((p, i) => (i ? [typeof p === 'string' || typeof pieces[i - 1] === 'string' ? ', ' : ' ', p] : [p]));
  }
  const words = cellText(field, value, tables, language);
  return words ? [words] : [];
}

/** One child row. A long text or a table inside a table is only shown when the cell is opened. */
const rowPieces = (fields: readonly Field[], row: ChildRow, tables: Tables, language: Language) =>
  joined(fields.filter((f) => f.key !== 'group' && f.type !== 'richtext' && !isTable(f)).map((f) => cellPieces(f, row[f.key], tables, language)), ' ');

/** Child rows with a line each: "Pesada 2", then "ou Trespassar" for an alternative to the line above. */
export function rowLines(field: Field, rows: ChildRow[], tables: Tables, language: Language): { row: ChildRow; pieces: Piece[] }[] {
  if (field.type !== 'subtable') return [];
  return requirementGroups(rows).flatMap(({ indices }) =>
    indices.map((at, i) => ({ row: rows[at], pieces: [...(i ? [`${MESSAGES[language]['card.or']} `] : []), ...rowPieces(field.fields, rows[at], tables, language)] })));
}

/** Child rows in one line: "🔥 5 ou 💬 5 e 💪 3", "Ruim (+1), Bom (−1)", "💬 −1 (temporário)". */
export function tablePieces(field: Field, rows: ChildRow[], tables: Tables, language: Language): Piece[] {
  const words = MESSAGES[language];
  if (field.type === 'modifiers') {
    return joined(rows.map((r) => {
      const amount = typeof r.value === 'number' ? formatNumber(r.value, language, true) : text(r.value);
      return joined([r.stat ? [symbolOrName(MODIFIER_STAT, text(r.stat), tables, language)] : [], amount ? [amount] : [], r.temporary === true ? [`(${words['card.temporary']})`] : []], ' ');
    }), ', ');
  }
  if (field.type !== 'subtable') return [];
  const line = (row: ChildRow) => rowPieces(field.fields, row, tables, language);
  if (!field.fields.some((f) => f.key === 'group')) return joined(rows.map(line), ', ');
  return joined(requirementGroups(rows).map(({ indices }) => joined(indices.map((i) => line(rows[i])), ` ${words['card.or']} `)), ` ${words['editor.and']} `);
}

const tabsUnder = (field: Field): TabName[] => (field.type === 'subtable' ? [field.tab, ...field.fields.flatMap(tabsUnder)] : []);

/** The field a problem belongs to. One about the row as a whole goes with its name. */
function fieldOf(type: ContentType, problem: Problem): string {
  if (problem.table === 'Modifiers') {
    const own = type.fields.find((f) => f.type === 'modifiers');
    return (own ?? type.fields.find((f) => f.type === 'subtable' && f.fields.some((x) => x.type === 'modifiers')))?.key ?? type.nameKey;
  }
  if (problem.table !== type.tab) return type.fields.find((f) => tabsUnder(f).includes(problem.table))?.key ?? type.nameKey;
  // A problem's detail starts with its column ("level must be...").
  const column = problem.detail.split(' ')[0];
  return type.fields.some((f) => f.key === column) ? column : type.nameKey;
}

/** Problems of a type's rows, by row ID and then by column. One about a field with no column goes with the name, the first one. */
export function problemsByCell(type: ContentType, columns: Column[], tables: Tables, problems: Problem[]): Map<string, Map<string, string[]>> {
  const columnOf = (key: string) => (columns.find((c) => c.key === key || c.translates === key || c.shares?.includes(key)) ?? columns[0]).key;
  const tabs = new Set<TabName>([type.tab, ...type.fields.flatMap(tabsUnder)]);
  const ids = new Set(tables[type.tab].map((r) => text(r.id)));
  const out = new Map<string, Map<string, string[]>>();
  for (const problem of problems) {
    if (!tabs.has(problem.table) && problem.table !== 'Modifiers') continue;
    // A child row with its own ID (FAC-14.2) belongs to the row its ID starts with.
    const id = ids.has(problem.id) ? problem.id : problem.id.split('.')[0];
    if (!ids.has(id)) continue;
    const cells = out.get(id) ?? out.set(id, new Map()).get(id)!;
    const key = columnOf(fieldOf(type, problem));
    cells.set(key, [...(cells.get(key) ?? []), problem.detail]);
  }
  return out;
}

/** A pasted text as the field's value. */
export function pasted(field: Field, raw: string): CellValue {
  // A cell copied from a spreadsheet ends with a line break.
  const value = raw.replace(/\r\n/g, '\n').replace(/\n$/, '');
  if (field.type === 'number') return toNumber(value);
  if (field.type === 'boolean') return ['true', 'verdadeiro'].includes(value.trim().toLowerCase());
  return field.type === 'richtext' ? value : value.replace(/\s*\n\s*/g, ' ').trim();
}
