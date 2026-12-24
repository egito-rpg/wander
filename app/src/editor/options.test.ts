import { expect, test } from 'vitest';
import { emptyTables, STATS } from '@wander/content';
import { MODIFIER_STAT, optionsFor } from './options.ts';

test("attributes are listed in the character sheet's order, whatever the sheet's rows say", () => {
  const tables = emptyTables();
  tables.Stats.push(...[...STATS].reverse().map((s) => ({ ...s })));
  expect(optionsFor(MODIFIER_STAT, tables, 'pt')!.slice(0, 7).map((o) => o.label)).toEqual(['Físico', 'Técnica', 'Sentidos', 'Conhecimento', 'Influência', 'Instinto', 'Espírito']);
});
