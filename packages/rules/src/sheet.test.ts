import { describe, expect, test } from 'vitest';
import { emptyTables, STATS } from '@wander/content';
import { loadContent } from './domain.ts';
import { ATTRIBUTES, deriveSheet, fromDice, newSheet, readSheet, takesMorePd, withFatigue, xpFor, type CharacterSheet } from './sheet.ts';

/** Made-up things with the IDs the sheet knows, plus some it doesn't. */
function content() {
  const t = emptyTables();
  t.Stats.push(...STATS.map((s) => ({ ...s })));
  t.TraitTiers.push({ name: 'Bom', pd: -1 }, { name: 'Ótimo', pd: -2 }, { name: 'Ruim', pd: 1 });
  const skill = (id: string, extra = {}) => ({ id, name: id, discipline_id: 'ARC', level: 1, status: 'playtest', ...extra });
  t.Skills.push(skill('HAB-0008', { description: 'Cresce por PD investido.' }), skill('HAB-0211'), skill('HAB-9001'));
  t.StatRequirements.push({ skill_id: 'HAB-9001', group: 1, stat: 'QUA', value: 4 });
  t.Traits.push({ id: 'FAC-17', name: 'Rio', status: 'playtest' });
  t.TraitLevels.push({ id: 'FAC-17.4', trait_id: 'FAC-17', tier: 'Ótimo' }, { id: 'FAC-17.2', trait_id: 'FAC-17', tier: 'Ruim' });
  const worn = [['EQP-901', 'Lança', 'À Distância', '', 0], ['EQP-902', 'Vara', 'Especiais', 'CAR-027', 5], ['EQP-903', 'Capa', 'Vestes', 'CAR-031', 10], ['EQP-904', 'Bolsa', 'Vestes', 'CAR-032', 1], ['EQP-905', 'Anel', 'Vestes', 'CAR-033', 1]] as const;
  for (const id of ['CAR-027', 'CAR-031', 'CAR-032', 'CAR-033']) t.Characteristics.push({ id, name: id, description: '+[X]', status: 'playtest' });
  for (const [id, name, category, characteristic_id, value] of worn) {
    t.Equipment.push({ id, name, category, status: 'playtest' });
    if (characteristic_id) t.EquipmentCharacteristics.push({ equipment_id: id, group: 1, characteristic_id, value });
  }
  t.EquipmentRequirements.push({ equipment_id: 'EQP-901', group: 1, stat: 'FIS', value: 3 }, { equipment_id: 'EQP-901', group: 1, stat: 'TEC', value: 3 });
  return loadContent(t);
}
const data = content();
const sheet = (change: Partial<CharacterSheet>, points: Partial<CharacterSheet['values']['points']> = {}) => {
  const blank = newSheet();
  return { ...blank, ...change, values: { ...blank.values, points: { ...blank.values.points, ...points } } };
};
const derive = (...args: Parameters<typeof sheet>) => deriveSheet(sheet(...args), data);
const values = (total: { terms: { value: number }[] }) => total.terms.map((term) => term.value);

describe('a number', () => {
  test('starts from what everyone has and follows the attributes', () => {
    const { numbers, hasMana } = derive({}, { FIS: 4, ESP: 2 });
    expect([numbers.VIG.value, numbers.VID.value, numbers.ESPE.value, numbers.DES.value, numbers.POD.value]).toEqual([14, 3, 2, 3, 6]);
    expect(numbers.VIG.bonus).toBe(0);
    expect(hasMana).toBe(false);
  });

  test('follows the equipment, and keeps what the player added by hand', () => {
    const { numbers } = derive({ gear: { v1: 'EQP-903', v2: 'EQP-905' }, adjust: { VIG: -2, FIS: 1 } }, { FIS: 4 });
    expect(values(numbers.VIG)).toEqual([10, 5, 10, -2]);
    expect(numbers.VIG).toMatchObject({ value: 23, bonus: 8 });
    expect(numbers.ESPE.value).toBe(1);
    // Poder and XP go by what was bought.
    expect(numbers.POD.value).toBe(4);
    expect(numbers.XP.value).toBe(50 - xpFor(4));
  });

  test('never goes under 0', () => expect(derive({ adjust: { VID: -9 } }).numbers.VID.value).toBe(0));
});

describe('Mana', () => {
  test('adds up from a weapon and a trait level, which gives half of the final Esperança, rounded down', () => {
    const { numbers, hasMana } = derive({ gear: { w1: 'EQP-902', v1: 'EQP-905' }, levels: ['FAC-17.4', 'FAC-17.4'] }, { ESP: 4 });
    expect(values(numbers.MANA)).toEqual([5, 2]);
    expect(numbers.MANA.value).toBe(7);
    expect(hasMana).toBe(true);
  });

  test('comes from the skill for each PD in it, unless a mana crystal is in hand', () => {
    const skills = [{ id: 'HAB-0008', pd: 2 }];
    expect(derive({ skills }).numbers.MANA.value).toBe(4);
    expect(derive({ skills, gear: { w1: 'EQP-901' } }).numbers.MANA.value).toBe(4);
    expect(derive({ skills, gear: { w2: 'EQP-902' } }).numbers.MANA.value).toBe(5);
  });
});

test('Deslocamento from a skill can depend on an attribute', () => {
  const skills = [{ id: 'HAB-0211', pd: 1 }];
  expect(derive({ skills }, { TEC: 7 }).numbers.DES.value).toBe(5);
  expect(derive({ skills }, { TEC: 7 }).numbers.DES.terms).toHaveLength(2);
  expect(derive({ skills, adjust: { TEC: 1 } }, { TEC: 7 }).numbers.DES.value).toBe(7);
});

test('PD comes from Conhecimento, Complicações and equipment, and pays for the rest', () => {
  const { numbers } = derive({ levels: ['FAC-17.4', 'FAC-17.2'], gear: { v1: 'EQP-904' }, skills: [{ id: 'HAB-0008', pd: 2 }, { id: 'HAB-0000', pd: 1 }], adjust: { CON: 5 } }, { CON: 4 });
  expect(values(numbers.PDT)).toEqual([4, 1, 1]);
  // The skill that isn't in the content takes nothing.
  expect(values(numbers.PD)).toEqual([6, -2, -2]);
});

test('only a skill that says so takes more than 1 PD', () => {
  const text = (description: string) => takesMorePd({ ...data.skill[0], description });
  expect([text('Cresce por PD investido.'), text('Para cada Ponto de Disciplina investido, +1.'), text('Custa PD.')]).toEqual([true, true, false]);
});

test('rolled attributes take the 50 XP', () => {
  const { numbers } = deriveSheet({ ...newSheet(), method: 'rolled', dice: [[1, 1]] }, data);
  expect(numbers.XP.value).toBe(0);
});

test('what is left to do says where', () => {
  expect(derive({}).problems.map((p) => p.kind)).toEqual(['name', 'xpLeft', 'weapon']);
  const { problems, canUse } = derive({ about: { name: 'Ana' }, xp: 6, gear: { w1: 'EQP-901' }, skills: [{ id: 'HAB-9001', pd: 1 }] }, { CON: 3 });
  expect(problems.map((p) => p.kind)).toEqual(['pdLeft', 'skill', 'equipment']);
  expect(canUse(data.equipment.find((e) => e.id === 'EQP-902')!)).toBe(true);
});

test('past Vigor, Fadiga becomes a Ferida and starts over', () => {
  const now = { fatigue: 9, wounds: 1, spentMotivation: 0, burnedMana: 2 };
  expect(withFatigue(now, 10, 10, 3)).toEqual({ ...now, fatigue: 10 });
  expect(withFatigue(now, 11, 10, 3)).toEqual({ ...now, fatigue: 0, wounds: 2 });
  expect(withFatigue({ ...now, wounds: 3 }, 11, 10, 3).wounds).toBe(3);
});

test('dice give their lowest, best first', () => {
  expect(ATTRIBUTES.map((a) => fromDice([[2, 5], [6, 6], [1, 4], [3, 3], [4, 5], [2, 2], [6, 5]])[a])).toEqual([6, 5, 4, 3, 2, 2, 1]);
});

test('an older sheet gets what was added since', () => {
  const { coins: _, ...older } = newSheet();
  expect(readSheet({ ...older, now: { fatigue: 3 } as CharacterSheet['now'] })).toEqual({ ...newSheet(), now: { fatigue: 3, wounds: 0, spentMotivation: 0, burnedMana: 0 } });
});
