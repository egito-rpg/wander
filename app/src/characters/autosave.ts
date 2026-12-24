/**
 * Saves by itself a moment after the last change. One save at a time, always of the newest
 * version, and one that fails is tried again until it works.
 */
import { Outdated } from './store.ts';

export type SaveState = 'saved' | 'saving' | 'retrying' | 'outdated';

const WAIT = 700;
const RETRY = 4000;

export interface Autosave<T> {
  change: (value: T) => void;
  /** Saves what's waiting now, for when the page is about to go away. */
  flush: () => void;
}

/** Saves still on their way, from a sheet that was just closed too. */
const inFlight = new Set<Promise<void>>();
const track = (saving: Promise<void>) => {
  inFlight.add(saving);
  void saving.then(() => inFlight.delete(saving));
};
/** Waits for them, so what's read next has the last change in it. */
export const savesDone = () => Promise.all(inFlight);

export function createAutosave<T>(write: (value: T) => Promise<void>, report: (state: SaveState) => void): Autosave<T> {
  let waiting: { value: T } | null = null;
  let busy = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const later = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(send, ms);
  };
  async function saveAll() {
    let sent = waiting;
    try {
      while (waiting) {
        sent = waiting;
        waiting = null;
        await write(sent.value);
      }
      report('saved');
    } catch (error) {
      // Saving over someone else's changes would lose them, so this waits for the person.
      stopped = error instanceof Outdated;
      report(stopped ? 'outdated' : 'retrying');
      waiting ??= sent;
      if (!stopped) later(RETRY);
    }
    busy = false;
  }
  function send() {
    clearTimeout(timer);
    if (busy || stopped || !waiting) return;
    busy = true;
    track(saveAll());
  }
  return {
    change: (value) => {
      waiting = { value };
      if (stopped) return;
      report('saving');
      if (!busy) later(WAIT);
    },
    flush: send,
  };
}
