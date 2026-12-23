import { describe, expect, test } from 'vitest';
import { CONTENT_TYPES, emptyTables, TABS, validate, type ContentType, type Row, type Tables } from '@wander/content';
import { draftFrom, typeById } from './draft.ts';
import { cellPieces, cellText, pasted, problemsByCell, rowLines, sheetColumns, storedIn, tablePieces, type Piece } from './sheetCells.ts';
import { sheetWidths } from './sheetWidths.ts';

/** What a cell reads, with each symbol as its name in brackets: [ESP]. */
const read = (pieces: Piece[]) => pieces.map((p) => (typeof p === 'string' ? p : `[${p.name}]`)).join('');

const fieldOf = (typeId: string, key: string) => typeById(typeId).fields.find((f) => f.key === key)!;

function tables(): Tables {
  const t = emptyTables();
  t.Disciplines.push({ id: 'RAS', name: 'Rascunho', name_en: 'Sketch', source: 'Wander', status: 'playtest' });
  t.Stats.push({ code: 'ESP' }, { code: 'INF' }, { code: 'FIS' });
  t.TraitTiers.push({ name: 'Ruim', name_en: 'Bad', pd: 1 }, { name: 'Bom', name_en: 'Good', pd: -1 });
  t.Skills.push(
    { id: 'HAB-0001', name: 'Primeira', discipline_id: 'RAS', level: 1, description: 'Uma descrição.', source: 'Wander', status: 'playtest' },
    { id: 'HAB-0002', name: 'Segunda', discipline_id: 'RAS', level: 2, description: 'Outra descrição.', source: 'Wander', status: 'playtest' },
  );
  t.StatRequirements.push(
    { skill_id: 'HAB-0002', group: 1, stat: 'ESP', value: 5 },
    { skill_id: 'HAB-0002', group: 1, stat: 'INF', value: 4 },
    { skill_id: 'HAB-0002', group: 2, stat: 'FIS', value: 3 },
  );
  t.SkillRequirements.push({ skill_id: 'HAB-0002', group: 1, required_skill_id: 'HAB-0001' });
  t.Traits.push({ id: 'FAC-14', name: 'Mau-Cheiro', source: 'Wander', status: 'playtest' });
  t.TraitLevels.push({ id: 'FAC-14.1', trait_id: 'FAC-14', tier: 'Ruim', description: 'Cheira mal.' }, { id: 'FAC-14.2', trait_id: 'FAC-14', tier: 'Bom', description: 'Assusta.' });
  return t;
}

describe('columns', () => {
  test("the name comes first, and each column exists in the type's tab, in both languages", () => {
    for (const type of CONTENT_TYPES as readonly ContentType[]) for (const language of ['pt', 'en'] as const) {
      const columns = sheetColumns(type, language);
      expect([columns[0].key, columns[0].translates], type.id).toContain(type.nameKey);
      for (const c of columns.filter((c) => !c.isTable)) expect(TABS[type.tab] as readonly string[], `${type.id} ${c.key}`).toContain(c.key);
    }
  });

  test('only the language of the page has columns', () => {
    const keys = (language: 'pt' | 'en') => sheetColumns(typeById('keyword'), language).map((c) => c.key);
    expect(keys('pt')).toEqual(['name_pt', 'variants_pt', 'description_pt', 'url_pt', 'category', 'status']);
    expect(keys('en')).toEqual(['name_en', 'variants_en', 'description_en', 'url_en', 'category', 'status']);
  });

  test('both ranges are one column, stored in the field the row or its category uses', () => {
    const columns = sheetColumns(typeById('equipment'), 'pt');
    const keys = columns.map((c) => c.key);
    expect(keys).toContain('range');
    expect(keys).not.toContain('reach');
    const range = columns.find((c) => c.key === 'range')!;
    const rows: Row[] = [{ category: 'Arcos', range: 4 }, { category: 'Espadas', reach: 1 }];
    expect(storedIn(range, rows[1], rows)).toBe('reach');
    expect(storedIn(range, { category: 'Espadas' }, rows)).toBe('reach');
    expect(storedIn(range, { category: 'Arcos', reach: '' }, rows)).toBe('range');
    expect(storedIn(range, { category: 'Novas' }, rows)).toBe('range');
  });
});

describe('what a cell shows', () => {
  test('a reference shows the name, in the language of the page', () => {
    expect(cellText(fieldOf('skill', 'discipline_id'), 'RAS', tables(), 'pt')).toBe('Rascunho');
    expect(cellText(fieldOf('skill', 'discipline_id'), 'RAS', tables(), 'en')).toBe('Sketch');
    expect(cellText(fieldOf('skill', 'discipline_id'), 'XYZ', tables(), 'pt')).toBe('XYZ');
  });

  test('child rows read as one line, with alternatives and groups', () => {
    const t = tables();
    const { children } = draftFrom(typeById('skill'), t, 'HAB-0002');
    expect(read(tablePieces(fieldOf('skill', 'stat_requirements'), children.stat_requirements, t, 'pt'))).toBe('[ESP] 5 ou [INF] 4 e [FIS] 3');
    expect(read(tablePieces(fieldOf('skill', 'skill_requirements'), children.skill_requirements, t, 'pt'))).toBe('Primeira');
    const levels = draftFrom(typeById('trait'), t, 'FAC-14').children.levels;
    expect(read(tablePieces(fieldOf('trait', 'levels'), levels, t, 'pt'))).toBe('Ruim (+1), Bom (−1)');
    expect(read(tablePieces(fieldOf('condition', 'modifiers'), [{ stat: 'FIS', value: 2, temporary: true }], t, 'pt'))).toBe('[FIS] +2 (temporário)');
  });

  test('stats are symbols in a cell and names in a sentence', () => {
    const t = tables();
    Object.assign(t.Stats[2], { name_pt: 'Físico', name_en: 'Physique' });
    const stats = fieldOf('equipment', 'damage_stats');
    expect(read(cellPieces(stats, 'FIS, ESP', t, 'pt'))).toBe('[Físico] [ESP]');
    expect(cellText(stats, 'FIS', t, 'pt')).toBe('Físico');
    expect(cellText(fieldOf('item', 'save_stat'), 'FIS', t, 'en')).toBe('Physique');
  });

  test('categories, times, damage types, disciplines and statuses are symbols, and a name without one stays a name', () => {
    const t = tables();
    t.Categories.push({ name: 'Magia', name_en: 'Magic' }, { name: 'Nova' }, { name: 'Fogo' });
    const shown = (type: string, key: string, value: string, language: 'pt' | 'en' = 'pt') => read(cellPieces(fieldOf(type, key), value, t, language));
    expect(shown('skill', 'categories', 'Magia, Fogo', 'en')).toBe('[Magic] [Fogo]');
    expect(shown('skill', 'categories', 'Magia, Nova, Fogo')).toBe('[Magia], Nova, [Fogo]');
    expect(shown('skill', 'cast_time', 'Ação')).toBe('[Ação]');
    expect(shown('skill', 'discipline_id', 'RAS', 'en')).toBe('[Sketch]');
    expect(shown('skill', 'cost_unit', 'Fadiga')).toBe('[Fadiga]');
    expect(shown('equipment', 'damage_types', 'Corte')).toBe('[Corte]');
    expect(shown('equipment', 'category', 'Escudos')).toBe('[Escudos]');
    expect(shown('equipment', 'status', 'draft')).toBe('[Rascunho]');
    expect(shown('equipment', 'status', 'official')).toBe('Oficial');
    expect(shown('equipment', 'category', '')).toBe('');
  });

  test('a pasted text becomes what the column holds', () => {
    expect(pasted(fieldOf('skill', 'level'), '3\r\n')).toBe(3);
    expect(pasted(fieldOf('skill', 'name'), 'Uma\nlinha\n')).toBe('Uma linha');
    expect(pasted(fieldOf('skill', 'description'), 'Uma\r\nlinha')).toBe('Uma\nlinha');
    expect(pasted(fieldOf('characteristic', 'on_crit'), 'VERDADEIRO')).toBe(true);
  });
});

test('characteristics have a line each, an alternative saying so', () => {
  const t = tables();
  t.Characteristics.push({ id: 'CAR-001', name: 'Pesada' }, { id: 'CAR-002', name: 'Mover' }, { id: 'CAR-003', name: 'Sangrar' });
  const rows = [{ group: 1, characteristic_id: 'CAR-001', value: 2 }, { group: 2, characteristic_id: 'CAR-002' }, { group: 2, characteristic_id: 'CAR-003', value: 1 }];
  expect(rowLines(fieldOf('equipment', 'characteristics'), rows, t, 'pt').map((l) => read(l.pieces))).toEqual(['Pesada 2', 'Mover', 'ou Sangrar 1']);
});

test('a column is as wide as its longest text on one line, up to a limit that names don\'t have', () => {
  // Every letter one px wide.
  const measure = (text: string) => text.length;
  const t = tables();
  t.Skills[0].name = 'Disparo '.repeat(60);
  t.Skills[0].inspired_by = 'Livro '.repeat(60);
  const type = typeById('skill');
  const columns = sheetColumns(type, 'pt');
  const { id, columns: widths } = sheetWidths(type, columns, t, 'pt', measure);
  const of = (key: string) => widths[columns.findIndex((c) => c.key === key)];
  expect(id).toBe('HAB-0001'.length);
  expect(of('name')).toBe('Disparo '.length * 60);
  expect(of('level')).toBe('Nv.'.length);
  expect(of('inspired_by')).toBeLessThan('Livro '.length * 60);
});

test('a problem goes to the cell it is about, one of a child row to the cell that opens it', () => {
  const t = tables();
  t.Skills[0].level = 0;
  t.Skills[1].name = 'Primeira';
  t.StatRequirements[0].stat = 'XYZ';
  t.TraitLevels[1].tier = '';
  const skills = problemsByCell(typeById('skill'), sheetColumns(typeById('skill'), 'pt'), t, validate(t));
  expect([...skills.get('HAB-0001')!.keys()].sort()).toEqual(['level', 'name']);
  expect([...skills.get('HAB-0002')!.keys()].sort()).toEqual(['name', 'stat_requirements']);
  expect([...problemsByCell(typeById('trait'), sheetColumns(typeById('trait'), 'pt'), t, validate(t)).get('FAC-14')!.keys()]).toEqual(['levels']);
});
