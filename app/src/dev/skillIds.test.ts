import { describe, expect, test } from 'vitest';
import { emptyTables } from '@wander/content';
import { planSkillIds, skillIdColumns } from './skillIds.ts';

function tables() {
  const t = emptyTables();
  t.Disciplines.push({ id: 'FOG' }, { id: 'CAI' });
  t.Skills.push({ id: 'FOG-01' }, { id: 'CAI-12' }, { id: '' }, { id: 'FOG-02' });
  t.SkillRequirements.push({ skill_id: 'FOG-02', group: 1, required_skill_id: 'FOG-01' }, { skill_id: 'CAI-12', group: 1, required_skill_id: 'XYZ-99' });
  t.StatRequirements.push({ skill_id: 'CAI-12', group: 1, stat: 'ESP', value: 5 });
  t.Translations.push({ table: 'Skills', id: 'CAI-12', field: 'name' }, { table: 'Traits', id: 'FOG-01', field: 'name' });
  t.Config.push({ key: 'next_id_FOG', value: 3 }, { key: 'next_id_CAI', value: 13 }, { key: 'next_id_FAC', value: 22 }, { key: 'req_display', value: 'emoji' });
  return t;
}

describe('moving skills to permanent IDs', () => {
  test('every column holding a skill ID is found from the content types', () => {
    expect(skillIdColumns()).toEqual([
      { tab: 'StatRequirements', column: 'skill_id' },
      { tab: 'SkillRequirements', column: 'skill_id' },
      { tab: 'SkillRequirements', column: 'required_skill_id' },
    ]);
  });

  test('skills are numbered in sheet order, and every reference follows', () => {
    const plan = planSkillIds(tables());
    expect([...plan.mapping]).toEqual([['FOG-01', 'HAB-0001'], ['CAI-12', 'HAB-0002'], ['FOG-02', 'HAB-0003']]);
    const at = (tab: string) => plan.edits.filter((e) => e.tab === tab).map((e) => [e.index, e.column, e.value]);
    expect(at('Skills')).toEqual([[0, 'id', 'HAB-0001'], [1, 'id', 'HAB-0002'], [3, 'id', 'HAB-0003']]);
    expect(at('SkillRequirements')).toEqual([[0, 'skill_id', 'HAB-0003'], [1, 'skill_id', 'HAB-0002'], [0, 'required_skill_id', 'HAB-0001']]);
    expect(at('StatRequirements')).toEqual([[0, 'skill_id', 'HAB-0002']]);
    // Only the Skills tab's Translations rows: a trait that happened to share the text keeps its row.
    expect(at('Translations')).toEqual([[0, 'id', 'HAB-0002']]);
  });

  test('discipline counters go, one skill counter takes over, other counters stay', () => {
    expect(planSkillIds(tables()).config).toEqual({ set: { next_id_HAB: 4 }, remove: ['next_id_FOG', 'next_id_CAI'] });
  });

  test('a reference to a skill that does not exist is reported and left alone', () => {
    expect(planSkillIds(tables()).dangling).toEqual([{ tab: 'SkillRequirements', column: 'required_skill_id', value: 'XYZ-99' }]);
  });

  test('it refuses to run twice or over duplicate IDs', () => {
    const t = tables();
    t.Skills.push({ id: 'HAB-0001' });
    expect(() => planSkillIds(t)).toThrow('run already');
    const d = tables();
    d.Skills.push({ id: 'FOG-01' });
    expect(() => planSkillIds(d)).toThrow('two Skills rows');
  });
});
