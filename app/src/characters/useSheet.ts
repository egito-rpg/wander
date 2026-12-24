import { useContext, useState } from 'react';
import { SheetContext } from '../contexts.ts';

export function useSheet() {
  const state = useContext(SheetContext);
  if (!state) throw new Error('useSheet needs a <SheetContext.Provider> above it');
  return state;
}

export type View = 'list' | 'cards';
const isView = (saved: string | null): saved is View => saved === 'list' || saved === 'cards';

/** How the player likes to see a part of the sheet. It's about the reader, not the character, so the browser keeps it. */
export function useView(part: string, first: View = 'list') {
  const key = `wander-sheet-${part}`;
  const [view, setView] = useState<View>(() => {
    try {
      const saved = localStorage.getItem(key);
      return isView(saved) ? saved : first;
    } catch {
      return first;
    }
  });
  const onView = (to: View) => {
    setView(to);
    try {
      localStorage.setItem(key, to);
    } catch {
      // Not remembered, but it still changes.
    }
  };
  return { view, onView };
}
