import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('../auth/supabase.ts', () => ({ supabase: {} }));
vi.mock('../editor/offline.ts', () => ({ offlineAdapter: null }));
const { createAutosave, savesDone } = await import('./autosave.ts');
const { Outdated } = await import('./store.ts');
const { changed, start, undone } = await import('./history.ts');

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** An autosave whose saves end when the test says so. */
function setup() {
  const sent: { value: string; done: () => void; fail: (e: Error) => void }[] = [];
  const states: string[] = [];
  const save = createAutosave<string>((value) => new Promise((done, fail) => sent.push({ value, done, fail })), (state) => states.push(state));
  return { save, sent, states, values: () => sent.map((s) => s.value) };
}

describe('autosave', () => {
  test('saves once typing pauses, only the last version', async () => {
    const { save, sent, states, values } = setup();
    save.change('A');
    await vi.advanceTimersByTimeAsync(300);
    save.change('An');
    await vi.advanceTimersByTimeAsync(699);
    expect(values()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(values()).toEqual(['An']);
    sent[0].done();
    await vi.advanceTimersByTimeAsync(0);
    expect(states.at(-1)).toBe('saved');
  });

  test('a change during a save goes right after it, never at the same time', async () => {
    const { save, sent, states, values } = setup();
    save.change('1');
    save.flush();
    save.change('2');
    save.change('3');
    await vi.advanceTimersByTimeAsync(5000);
    expect(values()).toEqual(['1']);
    sent[0].done();
    await vi.advanceTimersByTimeAsync(0);
    expect(values()).toEqual(['1', '3']);
    expect(states).not.toContain('saved');
    sent[1].done();
  });

  test('one that fails is tried again, with whatever changed since', async () => {
    const { save, sent, states, values } = setup();
    save.change('1');
    save.flush();
    sent[0].fail(new Error('offline'));
    await vi.advanceTimersByTimeAsync(4000);
    expect(values()).toEqual(['1', '1']);
    expect(states.at(-1)).toBe('retrying');
    save.change('2');
    sent[1].fail(new Error('offline'));
    await vi.advanceTimersByTimeAsync(4000);
    expect(values()).toEqual(['1', '1', '2']);
    sent[2].done();
  });

  test('stops when the character changed somewhere else', async () => {
    const { save, sent, states, values } = setup();
    save.change('1');
    save.flush();
    sent[0].fail(new Outdated());
    await vi.advanceTimersByTimeAsync(0);
    save.change('2');
    save.flush();
    await vi.advanceTimersByTimeAsync(9000);
    expect(values()).toEqual(['1']);
    expect(states.at(-1)).toBe('outdated');
  });

  test('with nothing to save, closing the page saves nothing', () => {
    const { save, values } = setup();
    save.flush();
    expect(values()).toEqual([]);
  });

  test('the next page waits for every save on its way, even one that fails', async () => {
    const { save, sent } = setup();
    save.change('1');
    save.flush();
    save.change('2');
    const waited = vi.fn();
    void savesDone().then(waited);
    sent[0].done();
    await vi.advanceTimersByTimeAsync(0);
    expect(waited).not.toHaveBeenCalled();
    sent[1].fail(new Error('offline'));
    await vi.advanceTimersByTimeAsync(0);
    expect(waited).toHaveBeenCalled();
  });
});

describe('undo', () => {
  const set = (name: string) => (sheet: { name: string }) => { sheet.name = name; };
  test('takes back changes made together at once, and others one by one', () => {
    let history = start({ name: '' });
    for (const [name, at] of [['A', 5000], ['An', 5200], ['Ana', 5400], ['Eva', 9000]] as const) history = changed(history, set(name), at);
    history = undone(history);
    expect(history.now.name).toBe('Ana');
    history = undone(history);
    expect(history.now.name).toBe('');
    expect(undone(history)).toBe(history);
  });

  test('a change to the same thing is no change', () => {
    const history = start({ name: 'Ana' });
    expect(changed(history, set('Ana'), 5000)).toBe(history);
  });
});
