import { describe, expect, test } from 'vitest';
import { emptyTables, type Tables } from '@wander/content';
import { typeById } from './draft.ts';
import { editChildren, editValue, mergeEdits, NO_EDITS, stillUnsaved, withoutRows } from './edits.ts';

const skill = typeById('skill');

function tables(): Tables {
  const t = emptyTables();
  t.Skills.push(
    { id: 'HAB-0001', name: 'Primeira', level: 1, status: 'playtest' },
    { id: 'HAB-0002', name: 'Segunda', level: 2, cost_value: 0, status: 'playtest' },
  );
  t.StatRequirements.push({ skill_id: 'HAB-0001', group: 1, stat: 'ESP', value: 5 }, { skill_id: 'HAB-0002', group: 1, stat: 'FIS', value: 3 });
  return t;
}

describe('unsaved cells', () => {
  test('only the changed cells are kept, across several rows', () => {
    const t = tables();
    let edits = editValue(NO_EDITS, skill, t, 'HAB-0001', 'name', 'Uma');
    edits = editValue(edits, skill, t, 'HAB-0002', 'level', 3);
    expect([...edits]).toEqual([
      ['HAB-0001', { values: { name: 'Uma' }, children: {} }],
      ['HAB-0002', { values: { level: 3 }, children: {} }],
    ]);
    const merged = mergeEdits(t, skill, edits);
    expect(merged.Skills.map((r) => [r.name, r.level, r.status])).toEqual([['Uma', 1, 'playtest'], ['Segunda', 3, 'playtest']]);
    expect(t.Skills[0].name).toBe('Primeira');
  });

  test('typing the saved value back leaves nothing to save', () => {
    const t = tables();
    const edits = editValue(NO_EDITS, skill, t, 'HAB-0001', 'name', 'Uma');
    expect(editValue(edits, skill, t, 'HAB-0001', 'name', 'Primeira').size).toBe(0);
    expect(editValue(NO_EDITS, skill, t, 'HAB-0001', 'cast_time', '').size).toBe(0);
  });

  test('a zero is not an empty cell', () => {
    const t = tables();
    expect(editValue(NO_EDITS, skill, t, 'HAB-0002', 'cost_value', '').get('HAB-0002')!.values).toEqual({ cost_value: '' });
    expect(editValue(NO_EDITS, skill, t, 'HAB-0001', 'cost_value', 0).get('HAB-0001')!.values).toEqual({ cost_value: 0 });
  });

  test('an unchecked box is the same as an empty cell', () => {
    const t = emptyTables();
    t.Characteristics.push({ id: 'CAR-001', name: 'Pesada' });
    expect(editValue(NO_EDITS, typeById('characteristic'), t, 'CAR-001', 'on_crit', false).size).toBe(0);
  });

  test("changing one row's requirements leaves the others' alone", () => {
    const t = tables();
    const edits = editChildren(NO_EDITS, skill, t, 'HAB-0001', 'stat_requirements', [{ group: 1, stat: 'INF', value: 4 }]);
    expect(mergeEdits(t, skill, edits).StatRequirements).toEqual([
      { skill_id: 'HAB-0002', group: 1, stat: 'FIS', value: 3 },
      { skill_id: 'HAB-0001', group: 1, stat: 'INF', value: 4 },
    ]);
    expect(editChildren(edits, skill, t, 'HAB-0001', 'stat_requirements', [{ group: 1, stat: 'ESP', value: 5 }]).size).toBe(0);
  });

  test('a new read of the sheet shows through the cells nobody edited', () => {
    const edits = editValue(NO_EDITS, skill, tables(), 'HAB-0001', 'name', 'Uma');
    const fresh = tables();
    fresh.Skills[0].level = 9;
    expect(mergeEdits(fresh, skill, edits).Skills[0]).toMatchObject({ name: 'Uma', level: 9 });
  });

  test('after a save, only what was typed meanwhile is left', () => {
    const t = tables();
    const sent = editValue(NO_EDITS, skill, t, 'HAB-0001', 'name', 'Uma');
    const typed = editValue(sent, skill, t, 'HAB-0002', 'name', 'Duas');
    expect([...stillUnsaved(typed, skill, mergeEdits(t, skill, sent)).keys()]).toEqual(['HAB-0002']);
  });

  test('rows deleted for good take their edits with them', () => {
    const t = tables();
    const edits = editValue(editValue(NO_EDITS, skill, t, 'HAB-0001', 'name', 'Uma'), skill, t, 'HAB-0002', 'name', 'Duas');
    expect([...withoutRows(edits, ['HAB-0001']).keys()]).toEqual(['HAB-0002']);
  });
});
