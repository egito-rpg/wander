import { describe, expect, test } from 'vitest';
import { emptyTables, STATS, visibleTables, type Tables } from '@wander/content';
import { loadContent } from './domain.ts';
import { characteristicGroups, damageAt, equipmentScore, rollAt, rollOf, splitNumbers, usesValue } from './equipment.ts';
import { checkSkill } from './requirements.ts';

/** One made-up weapon that uses every kind of cost: 14 total for a budget of 12. */
function data(): Tables {
  const t = emptyTables();
  t.Stats.push(...STATS.map((s) => ({ ...s })));
  t.Dice.push({ name: 'd8', points: 10, crit_multiplier: 0.9 });
  t.Characteristics.push(
    { id: 'CAR-001', name: 'Afiada', points: 3, description: 'Soma [1/nível] ao Dano.', status: 'alpha' },
    { id: 'CAR-002', name: 'Rasgar', on_crit: true, points: 1, points_per_value: true, description: 'Causa [X] de Sangramento.', status: 'alpha' },
    { id: 'CAR-003', name: 'Tombar', on_crit: true, points: 1, description: 'Derruba o Alvo.', status: 'alpha' },
    { id: 'CAR-004', name: 'Duas Mãos', points: -6, description: 'Só com as duas mãos.', status: 'alpha' },
  );
  t.Equipment.push({ id: 'EQP-001', name: 'Garfo', category: 'Talheres', die: 'd8', damage_stats: 'FIS, TEC', damage_types: 'Corte, Perfuração', reach: 2, status: 'alpha' });
  t.EquipmentRequirements.push(
    { equipment_id: 'EQP-001', group: 1, stat: 'FIS', value: 3 },
    { equipment_id: 'EQP-001', group: 1, stat: 'TEC', value: 3 },
    { equipment_id: 'EQP-001', group: 2, stat: 'SEN', value: 1 },
  );
  t.EquipmentCharacteristics.push(
    { equipment_id: 'EQP-001', group: 1, characteristic_id: 'CAR-001' },
    { equipment_id: 'EQP-001', group: 2, characteristic_id: 'CAR-002', value: 3 },
    { equipment_id: 'EQP-001', group: 2, characteristic_id: 'CAR-003' },
    { equipment_id: 'EQP-001', group: 3, characteristic_id: 'CAR-004' },
  );
  const settings = { reach: 2, ranged: 3, damage_type: 0.5, or: 1.5, per_requirement: 3, tolerance: 2 };
  t.Config.push(...Object.entries(settings).map(([key, value]) => ({ key: `points_${key}`, value })));
  return t;
}
const score = (t: Tables) => {
  const content = loadContent(t);
  return equipmentScore(content, content.equipment[0]);
};

describe('numbers in a text', () => {
  test('the marked ones are cut out, with whether they multiply by the level', () => {
    expect(splitNumbers('Soma [1/nível] ou [X], até [X / nível]m.', 2)).toEqual([
      'Soma ', { amount: 1, scales: true }, ' ou ', { amount: 2, scales: false }, ', até ', { amount: 2, scales: true }, 'm.',
    ]);
  });

  test('the automatic English is read too, and other brackets are left alone', () => {
    expect(splitNumbers('Adds [ 1.5 / level ] [note]', null)).toEqual(['Adds ', { amount: 1.5, scales: true }, ' [note]']);
  });

  test('a roll keeps its dice, and only its result multiplies', () => {
    expect(splitNumbers('Causa [2d6/nível] de Dano.', null)).toEqual(['Causa ', { amount: null, roll: '2d6', scales: true }, ' de Dano.']);
    expect([rollAt('2d6', 1), rollAt('2d6', 3)]).toEqual(['2d6', '2d6 × 3']);
  });

  test('a weapon rolls one die or several, and only the result multiplies', () => {
    expect([damageAt('d8', 1), damageAt('d8', 2), damageAt('3d4', 1), damageAt('3d4', 2)]).toEqual(['1d8', '1d8 × 2', '3d4', '3d4 × 2']);
    expect([damageAt('1', 3), rollOf('1')]).toEqual(['3', null]);
  });

  test('only a text with an X takes a value', () => {
    expect([usesValue('[X/nível]'), usesValue('[ x ]m'), usesValue('[2/nível]'), usesValue('X')]).toEqual([true, true, false, false]);
  });
});

describe('the score', () => {
  test('adds each feature, and only the best of the crit effects to pick from', () => {
    const { lines, total, budget, gap, balanced, missing } = score(data());
    expect(lines.map((l) => [l.kind, l.points])).toEqual([['die', 10], ['reach', 2], ['types', 0.5], ['or', 1.5], ['characteristic', 3], ['characteristic', -6], ['crit', 3]]);
    expect({ total, budget, gap, balanced, missing }).toEqual({ total: 14, budget: 12, gap: 2, balanced: true, missing: [] });
  });

  test('range costs its own price plus the reach', () => {
    const t = data();
    Object.assign(t.Equipment[0], { reach: '', range: 4 });
    expect(score(t).lines.find((l) => l.kind === 'range')?.points).toBe(9);
  });

  test('says what has no points yet instead of counting it as free', () => {
    const t = data();
    t.Characteristics[0].points = '';
    t.Config = t.Config.filter((r) => r.key !== 'points_reach');
    expect(score(t).missing).toEqual(['points_reach', 'Afiada']);
  });

  test('no audience gets the points', () => {
    for (const audience of ['alpha', 'patreon', 'public'] as const) {
      const { tables } = visibleTables(data(), audience);
      const columns = [...tables.Characteristics, ...tables.Dice].flatMap((row) => Object.keys(row));
      expect(columns.filter((c) => /points|multiplier/.test(c))).toEqual([]);
      expect(tables.Config).toEqual([]);
    }
    expect(visibleTables(data(), 'alpha').tables.EquipmentCharacteristics).toHaveLength(4);
  });
});

test('characteristics sharing a group are alternatives', () => {
  const content = loadContent(data());
  expect(characteristicGroups(content, content.equipment[0]).map((g) => g.map((h) => h.characteristic.name))).toEqual([['Afiada'], ['Rasgar', 'Tombar'], ['Duas Mãos']]);
});

test('"Qualquer" is met by any attribute, never by a resource', () => {
  const t = data();
  t.Skills.push({ id: 'HAB-0001', name: 'Comer', status: 'alpha' });
  t.StatRequirements.push({ skill_id: 'HAB-0001', group: 1, stat: 'QUA', value: 4 });
  const content = loadContent(t);
  const unmet = (stats: Record<string, number>) => checkSkill({ stats, skill_ids: [], trait_level_ids: [] }, content.skill[0], content).length;
  expect([unmet({ INS: 4 }), unmet({ INS: 3, VID: 20 })]).toEqual([0, 1]);
});
