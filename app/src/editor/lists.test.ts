import { describe, expect, test } from 'vitest';
import { emptyTables } from '@wander/content';
import { applyLookupChange } from './lists.ts';

function tables() {
  const t = emptyTables();
  t.Categories.push({ name: 'Magia', name_en: 'Magic' }, { name: 'Arcano', name_en: '' });
  t.Skills.push({ id: 'ARC-01', categories: 'Magia, Arcano' });
  t.Translations.push({ table: 'Categories', id: 'Magia', field: 'name', auto_en: 'Magic' });
  return t;
}

describe('a list change on screen', () => {
  test('a new name joins its list', () => {
    expect(applyLookupChange(tables(), 'Categories', null, { name: ' Fogo ', name_en: '' }).Categories.at(-1)).toEqual({ name: 'Fogo', name_en: '' });
  });

  test('a rename follows into skills and the Translations row, without touching the old tables', () => {
    const before = tables();
    const after = applyLookupChange(before, 'Categories', 'Magia', { name: 'Magias', name_en: 'Magic' });
    expect(after.Categories[0]).toEqual({ name: 'Magias', name_en: 'Magic' });
    expect(after.Skills[0].categories).toBe('Magias, Arcano');
    expect(after.Translations[0].id).toBe('Magias');
    expect(before.Skills[0].categories).toBe('Magia, Arcano');
  });

  test('a delete drops the name everywhere', () => {
    const after = applyLookupChange(tables(), 'Categories', 'Magia', null);
    expect(after.Categories.map((r) => r.name)).toEqual(['Arcano']);
    expect(after.Skills[0].categories).toBe('Arcano');
    expect(after.Translations).toEqual([]);
  });
});
