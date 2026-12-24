/** What the sheet is now and every version before it, for undoing. */
export interface History<T> {
  now: T;
  past: T[];
  /** When the last change was made. */
  at: number;
}

/** Changes this close together, like the letters of a name, are undone together. */
const ONE_CHANGE = 800;

export const start = <T>(now: T): History<T> => ({ now, past: [], at: 0 });

/** `edit` changes a copy. One that changes nothing isn't a change. */
export function changed<T>(history: History<T>, edit: (copy: T) => void, at: number): History<T> {
  const next = structuredClone(history.now);
  edit(next);
  if (JSON.stringify(next) === JSON.stringify(history.now)) return history;
  return { now: next, past: at - history.at < ONE_CHANGE ? history.past : [...history.past, history.now], at };
}

export const undone = <T>(history: History<T>): History<T> => (history.past.length ? { now: history.past.at(-1)!, past: history.past.slice(0, -1), at: 0 } : history);
