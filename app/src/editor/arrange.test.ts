import { expect, test } from 'vitest';
import { CONTENT_TYPES, emptyTables, type ContentType, type Tables } from '@wander/content';
import { arrange, groupFields, groupTitle, sortFields } from './arrange.ts';
import { typeById } from './draft.ts';
import { NO_FILTERS, validFilters, type Filters } from './filters.ts';

function tables(): Tables {
  const t = emptyTables();
  t.EquipmentCategories.push({ name: 'Corpo-a-corpo', name_en: 'Melee' }, { name: 'À Distância', name_en: 'Ranged' }, { name: 'Escudos', name_en: 'Shields' });
  t.Dice.push({ name: 'd8' }, { name: 'd10' });
  t.Categories.push({ name: 'Fogo', name_en: 'Fire' }, { name: 'Magia', name_en: 'Magic' });
  t.Equipment.push(
    { id: 'EQP-001', name: 'Escudo', category: 'Escudos', status: 'official' },
    { id: 'EQP-002', name: 'Arco', category: 'À Distância', die: 'd10', range: 2, status: 'draft' },
    { id: 'EQP-003', name: 'Machado', category: 'Corpo-a-corpo', die: 'd8', range: 1, status: 'alpha' },
    { id: 'EQP-004', name: 'Ábaco', category: 'Corpo-a-corpo', die: 'd10', range: 10, status: 'draft' },
    { id: 'EQP-005', name: 'Sem nada', status: 'draft' },
  );
  return t;
}
const equipment = typeById('equipment');
const groups = (f: Partial<Filters>, t = tables(), type: ContentType = equipment) =>
  arrange(type, t, t[type.tab], { ...NO_FILTERS, ...f }, 'pt').map((g) => [g.value, ...g.rows.map((r) => Number(String(r.id).slice(4)))]);
const order = (f: Partial<Filters>) => groups(f)[0].slice(1);

test("the sheet's order, or its reverse, when nothing is picked", () => {
  expect(groups({})).toEqual([['', 1, 2, 3, 4, 5]]);
  expect(order({ descending: true })).toEqual([5, 4, 3, 2, 1]);
});

test('names sort alphabetically, numbers by size, lists in their own order', () => {
  expect(order({ sort: 'name' })).toEqual([4, 2, 1, 3, 5]);
  expect(order({ sort: 'range' })).toEqual([3, 2, 4, 1, 5]);
  expect(order({ sort: 'die' })).toEqual([3, 2, 4, 1, 5]);
  expect(order({ sort: 'status' })).toEqual([2, 4, 5, 3, 1]);
});

test('names sort as they read in the language of the page', () => {
  const t = tables();
  t.Equipment[0].name_en = 'Shield';
  t.Equipment[1].name_en = 'Bow';
  const names = (language: 'pt' | 'en') => arrange(equipment, t, t.Equipment.slice(0, 3), { ...NO_FILTERS, sort: 'name' }, language)[0].rows.map((r) => r.id);
  expect(names('pt')).toEqual(['EQP-002', 'EQP-001', 'EQP-003']);
  expect(names('en')).toEqual(['EQP-002', 'EQP-003', 'EQP-001']);
});

test('rows with nothing in the field are last both ways', () => {
  expect(order({ sort: 'range', descending: true })).toEqual([4, 2, 3, 1, 5]);
});

test("groups follow the list's order, and the rows inside follow the sort", () => {
  expect(groups({ group: 'category', sort: 'name' })).toEqual([['Corpo-a-corpo', 4, 3], ['À Distância', 2], ['Escudos', 1], ['', 5]]);
});

test('a row with several tags is only in the group of its first one', () => {
  const t = tables();
  t.Items.push({ id: 'ITE-001', categories: 'Magia, Fogo' }, { id: 'ITE-002', categories: 'Fogo' }, { id: 'ITE-003' });
  expect(groups({ group: 'categories' }, t, typeById('item'))).toEqual([['Fogo', 2], ['Magia', 1], ['', 3]]);
});

test('a divider says the value with its symbol, in the language of the page', () => {
  const t = tables();
  const title = (group: string, value: string, language: 'pt' | 'en' = 'pt') => groupTitle(equipment, group, value, t, language);
  expect(title('category', 'Corpo-a-corpo', 'en')).toEqual({ icon: 'sword', name: 'Melee' });
  expect(title('range', '2')).toEqual({ name: 'Alcance à Distância 2' });
  expect(groupTitle(typeById('characteristic'), 'on_crit', 'true', t, 'en')!.name).toMatch(/: Yes$/);
  expect(title('category', '')).toEqual({ name: 'Categoria: vazio' });
  expect(title('', '')).toBeNull();
});

test('every type can be sorted by name and grouped by status', () => {
  for (const type of CONTENT_TYPES as readonly ContentType[]) {
    expect(sortFields(type).map((f) => f.key), type.id).toContain(type.nameKey);
    expect(groupFields(type).map((f) => f.key), type.id).toContain('status');
  }
});

test('saved filters come back, without what is gone', () => {
  const t = tables();
  const saved = { ...NO_FILTERS, search: 'arco', category: 'Escudos', sort: 'name', descending: true, group: 'category' };
  expect(validFilters(equipment, t, JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  expect(validFilters(equipment, t, { category: 'Renomeada', status: 'deleted', tag: 'Fogo', sort: 'level', group: 'name', search: 3 })).toEqual(NO_FILTERS);
  for (const nothing of [undefined, null, 'x', 4]) expect(validFilters(equipment, t, nothing)).toEqual(NO_FILTERS);
});

test("the Trash drops the status filter, which has no dropdown there", () => {
  expect(validFilters(equipment, tables(), { trash: true, status: 'draft' })).toEqual({ ...NO_FILTERS, trash: true });
});
