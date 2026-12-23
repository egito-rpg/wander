import { describe, expect, test } from 'vitest';
import { lookupList, lookupProblems, lookupUses, planLookupChange } from './lookups.ts';
import { emptyTables } from './schema.ts';

function tables() {
  const t = emptyTables();
  t.Categories.push({ name: 'Magia' }, { name: 'Arcano' });
  t.Skills.push(
    { id: 'ARC-01', categories: 'Magia, Arcano', cast_time: '1 Ação' },
    { id: 'ARC-02', categories: 'Arcano' },
    { id: 'ARC-03', categories: 'magia' },
  );
  t.SkillRequirements.push({ skill_id: 'ARC-02', group: 1, required_categories: 'Magia' }, { skill_id: 'ARC-03', group: 1, required_skill_id: 'ARC-01' });
  t.TraitLevels.push({ id: 'FAC-01.1', trait_id: 'FAC-01', tier: 'Ruim' });
  t.Translations.push({ table: 'Categories', id: 'Magia', field: 'name' }, { table: 'Skills', id: 'ARC-01', field: 'name' });
  return t;
}

describe('lists of names', () => {
  test('uses are found from the content types, child tables included', () => {
    expect(lookupUses('Categories').map((u) => `${u.tab}.${u.column}`)).toEqual(['SkillRequirements.required_categories', 'Skills.categories', 'Items.categories']);
    expect(lookupUses('TraitTiers').map((u) => `${u.tab}.${u.column}`)).toEqual(['TraitLevels.tier']);
  });

  test('a rename reaches every row using the name, whatever its capitals, and its Translations row', () => {
    const plan = planLookupChange(tables(), 'Categories', 'Magia', 'Magias');
    expect(plan.edits.map((e) => [e.tab, e.index, e.value, e.owner])).toEqual([
      ['SkillRequirements', 0, 'Magias', 'ARC-02'],
      ['Skills', 0, 'Magias, Arcano', 'ARC-01'],
      ['Skills', 2, 'Magias', 'ARC-03'],
    ]);
    expect(plan.translations).toEqual([0]);
  });

  test('a delete drops the name from tags and empties a one-name column', () => {
    expect(planLookupChange(tables(), 'Categories', 'Arcano', null).edits.map((e) => [e.index, e.value])).toEqual([[0, 'Magia'], [1, '']]);
    expect(planLookupChange(tables(), 'TraitTiers', 'Ruim', null).edits.map((e) => [e.tab, e.value, e.owner])).toEqual([['TraitLevels', '', 'FAC-01.1']]);
  });

  test('a rename onto a name the row already has leaves it once', () => {
    expect(planLookupChange(tables(), 'Categories', 'Magia', 'Arcano').edits[0].value).toBe('Arcano');
  });

  test('a new or renamed row needs a name of its own and a whole PD', () => {
    const t = tables();
    const tiers = lookupList('TraitTiers')!;
    const categories = lookupList('Categories')!;
    expect(lookupProblems(t.Categories, categories, { name: 'magia' }, null)).toEqual([{ field: 'name', kind: 'duplicate' }]);
    expect(lookupProblems(t.Categories, categories, { name: 'Magia' }, 'Magia')).toEqual([]);
    expect(lookupProblems([], tiers, { name: 'Bom', pd: '' }, null)).toEqual([{ field: 'pd', kind: 'required' }]);
    expect(lookupProblems([], tiers, { name: 'Bom', pd: 1.5 }, null)).toEqual([{ field: 'pd', kind: 'number' }]);
  });
});
