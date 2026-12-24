/** The real Supabase client against a stand-in server with one table, which can lose its answers. */
import { createClient } from '@supabase/supabase-js';
import { newSheet, type CharacterSheet } from '@wander/rules';
import { beforeEach, expect, test, vi } from 'vitest';

interface Row { id: string; version: number; sheet: CharacterSheet }
const ID = '00000000-0000-0000-0000-00000000000a';
let row: Row;
/** For each of the next requests: whether it's lost on the way there, or its answer on the way back. */
let network: ('ok' | 'lost' | 'unanswered')[];

const server = async (input: RequestInfo | URL, init?: RequestInit) => {
  const what = network.shift() ?? 'ok';
  if (what === 'lost') throw new TypeError('offline');
  const { searchParams: asked } = new URL(String(input));
  const found = asked.get('id') === `eq.${row.id}` && [null, `eq.${row.version}`].includes(asked.get('version'));
  if (found && init?.method === 'PATCH') row = { ...row, version: row.version + 1, sheet: JSON.parse(String(init.body)).sheet };
  if (what === 'unanswered') throw new TypeError('offline');
  return new Response(JSON.stringify(found ? [row] : []), { status: 200, headers: { 'Content-Type': 'application/json' } });
};
vi.mock('../auth/supabase.ts', () => ({ supabase: createClient('http://wander.test', 'key', { global: { fetch: server }, db: { retry: false } }) }));
vi.mock('../editor/offline.ts', () => ({ offlineAdapter: null }));
const { characterStore, Outdated } = await import('./store.ts');
const store = await characterStore;

const named = (name: string): CharacterSheet => ({ ...newSheet(), about: { name } });
const save = (version: number, name: string) => store.save(ID, version, named(name));

beforeEach(async () => {
  network = [];
  row = { id: ID, version: 1, sheet: named('Ana') };
  // An answered save clears what the last test left waiting.
  await save(1, 'Ana');
  row.version = 1;
});

test('a save goes over the version it was opened with', async () => {
  expect((await store.open(ID))?.sheet).toEqual(named('Ana'));
  expect(await save(1, 'Eva')).toBe(2);
  expect(row.sheet.about.name).toBe('Eva');
});

test("a save from an old version is refused, and what's there stays", async () => {
  row = { ...row, version: 4, sheet: named('Rui') };
  await expect(save(1, 'Eva')).rejects.toThrow(Outdated);
  expect(row.sheet.about.name).toBe('Rui');
});

test('a save that never got there is only a problem with the network', async () => {
  network = ['lost'];
  await expect(save(1, 'Eva')).rejects.not.toThrow(Outdated);
  expect(await save(1, 'Eva')).toBe(2);
});

test("a save whose answer was lost doesn't look like someone else's", async () => {
  network = ['unanswered'];
  await expect(save(1, 'Eva')).rejects.not.toThrow(Outdated);
  // It's there, but the sheet still has version 1. The next check fails too.
  network = ['ok', 'lost'];
  await expect(save(1, 'Eva Reis')).rejects.not.toThrow(Outdated);
  expect(await save(1, 'Eva Reis')).toBe(3);
  expect(row.sheet.about.name).toBe('Eva Reis');
});

test("a character that isn't there opens as nothing", async () => {
  expect(await store.open('00000000-0000-0000-0000-00000000000b')).toBeNull();
});
