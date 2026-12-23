/**
 * The lists of names that content picks from: skill categories, cast times, cost
 * scales, trait tiers, equipment categories, damage types and dice. They have no ID: a
 * skill stores the Portuguese name itself ("Magia, Arcano"), so the sheet stays readable
 * by hand, and the English comes from the list row's name_en (decided 2026-12-03). Dice
 * are written the same in both languages, so they have no English.
 *
 * Because the name is the key, renaming or deleting a name has to reach every row that
 * uses it. Where it's used comes from the content types (every enum or tags field whose
 * options read the list), so a new field picking from a list is covered without code
 * here. planLookupChange works out those cell changes; the Editor's adapter writes
 * them and the Editor applies the same plan to what it shows.
 */
import { label, type Field, type Label } from './define.ts';
import { CONTENT_TYPES } from './types.ts';
import type { Row, TabName } from './schema.ts';

export type LookupTab = 'Categories' | 'CastTimes' | 'CostScales' | 'TraitTiers' | 'EquipmentCategories' | 'DamageTypes' | 'Dice';

export interface LookupList {
  tab: LookupTab;
  label: { singular: Label; plural: Label };
  /** The list's columns, as form fields. name is the key and comes first. */
  fields: readonly Field[];
}

const name = { key: 'name', type: 'text', required: true, unique: true, translatable: true, label: label('Nome', 'Name') } as const satisfies Field;

export const LOOKUP_LISTS: readonly LookupList[] = [
  { tab: 'Categories', label: { singular: label('Categoria', 'Category'), plural: label('Categorias', 'Categories') }, fields: [name] },
  {
    tab: 'TraitTiers',
    label: { singular: label('Nível de traço', 'Trait tier'), plural: label('Níveis de traço', 'Trait tiers') },
    // What the character gets: Péssimo +2 (a Complicação), Bom -1 (a Facilidade).
    fields: [name, { key: 'pd', type: 'number', integer: true, required: true, label: label('PD ganho (negativo custa)', 'DP gained (negative costs)') }],
  },
  { tab: 'CastTimes', label: { singular: label('Tempo de conjuração', 'Cast time'), plural: label('Tempos de conjuração', 'Cast times') }, fields: [name] },
  { tab: 'CostScales', label: { singular: label('Escala de custo', 'Cost scale'), plural: label('Escalas de custo', 'Cost scales') }, fields: [name] },
  { tab: 'EquipmentCategories', label: { singular: label('Categoria de equipamento', 'Equipment category'), plural: label('Categorias de equipamento', 'Equipment categories') }, fields: [name] },
  { tab: 'DamageTypes', label: { singular: label('Tipo de Dano', 'Damage type'), plural: label('Tipos de Dano', 'Damage types') }, fields: [name] },
  {
    tab: 'Dice',
    label: { singular: label('Dado', 'Die'), plural: label('Dados', 'Dice') },
    // "d8", or a plain number for damage that isn't rolled.
    fields: [
      { ...name, translatable: undefined },
      { key: 'points', type: 'number', secret: true, label: label('Pontos', 'Points') },
      { key: 'crit_multiplier', type: 'number', secret: true, label: label('Multiplicador do crítico', 'Crit multiplier') },
    ],
  },
];

export const lookupList = (tab: string) => LOOKUP_LISTS.find((l) => l.tab === tab);

/** A column that holds names from a list: one name (enum) or several, comma-separated (tags). */
export interface LookupUse {
  tab: TabName;
  column: string;
  multiple: boolean;
  /** For child rows without an ID of their own (a skill's requirements): the column naming their parent. */
  parentKey?: string;
  label: Label;
}

/** Every column, in every content type and its child tables, whose options come from the list. */
export function lookupUses(list: LookupTab): LookupUse[] {
  const uses: LookupUse[] = [];
  const walk = (tab: TabName, fields: readonly Field[], parentKey?: string) => {
    for (const field of fields) {
      if (field.type === 'subtable') walk(field.tab, field.fields, field.parentKey);
      else if ((field.type === 'enum' || field.type === 'tags') && field.options && !Array.isArray(field.options) && (field.options as { tab: TabName }).tab === list) {
        uses.push({ tab, column: field.key, multiple: field.type === 'tags', parentKey, label: field.label });
      }
    }
  };
  for (const type of CONTENT_TYPES) walk(type.tab, type.fields);
  return uses;
}

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim());
/** Names match whatever their capitals, as the rules package matches categories. */
const fold = (value: string) => value.trim().toLocaleLowerCase('pt-BR');
const split = (value: unknown) => text(value).split(',').map((s) => s.trim()).filter(Boolean);

export interface CellEdit {
  tab: TabName;
  /** The row's position in the rows given to planLookupChange. */
  index: number;
  column: string;
  value: string;
  /** Which row it is, for the reader: its ID, or its parent's for a child row without one. */
  owner: string;
  use: LookupUse;
}

export interface LookupPlan {
  edits: CellEdit[];
  /** Positions of the list's Translations rows for the old name: renamed with it, or deleted with it. */
  translations: number[];
}

/**
 * The cells that change when `oldName` in a list becomes `newName`, or goes away when
 * newName is null. A tags column swaps or drops just that name. A one-name column
 * takes the new name, or is emptied when the name is deleted (a required one, like a
 * trait level's tier, then shows up as a problem to fix). Positions are into the rows
 * given, so the adapter passes rows as the sheet has them, blank ones included.
 */
export function planLookupChange(tables: Partial<Record<TabName, Row[]>>, list: LookupTab, oldName: string, newName: string | null): LookupPlan {
  const old = fold(oldName);
  const edits: CellEdit[] = [];
  for (const use of lookupUses(list)) {
    (tables[use.tab] ?? []).forEach((row, index) => {
      const owner = text(row.id) || text(use.parentKey ? row[use.parentKey] : '');
      if (use.multiple) {
        const names = split(row[use.column]);
        if (!names.some((n) => fold(n) === old)) return;
        const next = newName === null ? names.filter((n) => fold(n) !== old) : names.map((n) => (fold(n) === old ? newName : n));
        edits.push({ tab: use.tab, index, column: use.column, value: [...new Set(next)].join(', '), owner, use });
      } else if (fold(text(row[use.column])) === old) {
        edits.push({ tab: use.tab, index, column: use.column, value: newName ?? '', owner, use });
      }
    });
  }
  const translations = (tables.Translations ?? []).flatMap((row, i) => (text(row.table) === list && fold(text(row.id)) === old ? [i] : []));
  return { edits, translations };
}

/**
 * What's wrong with a list row before saving it: an empty or repeated name, or a
 * missing field. `original` is the name it had (null for a new row), so keeping a
 * name isn't a repeat. Returns the problem's field and kind; the Editor words it.
 */
export function lookupProblems(rows: Row[], list: LookupList, values: Row, original: string | null): { field: string; kind: 'required' | 'duplicate' | 'number' }[] {
  const problems: { field: string; kind: 'required' | 'duplicate' | 'number' }[] = [];
  for (const field of list.fields) {
    const value = values[field.key];
    if (field.required && text(value) === '') problems.push({ field: field.key, kind: 'required' });
    else if (field.type === 'number' && text(value) !== '' && (typeof value !== 'number' || (field.integer && !Number.isInteger(value)))) problems.push({ field: field.key, kind: 'number' });
  }
  const wanted = fold(text(values.name));
  if (wanted && rows.some((r) => fold(text(r.name)) === wanted && (original === null || fold(text(r.name)) !== fold(original)))) problems.push({ field: 'name', kind: 'duplicate' });
  return problems;
}
