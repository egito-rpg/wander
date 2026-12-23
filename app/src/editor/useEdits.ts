/**
 * The sheet view's unsaved cells and their undo steps. A step is remembered when a cell
 * starts being edited, not per letter, so Ctrl+Z takes back a whole cell.
 */
import { useMemo, useRef, useState } from 'react';
import type { ContentType, Tables } from '@wander/content';
import { NO_EDITS, stillUnsaved, withoutRows, type Edits } from './edits.ts';

export function useEdits() {
  const [edits, setEdits] = useState(NO_EDITS);
  const latest = useRef(edits);
  latest.current = edits;
  const steps = useRef<Edits[]>([]);

  const actions = useMemo(() => ({
    change: (update: (edits: Edits) => Edits) => setEdits(update),
    /** Call before a change that Ctrl+Z should take back. */
    remember: () => { steps.current.push(latest.current); },
    undo: () => {
      let step = steps.current.pop();
      // A cell opened and left as it was made a step with nothing to take back.
      while (step && step === latest.current) step = steps.current.pop();
      if (step) setEdits(step);
    },
    /** Escape: the cell being edited goes back to how it was when it was opened. */
    cancel: () => {
      const step = steps.current.pop();
      if (step) setEdits(step);
    },
    /** "Descartar". It can be undone, unlike leaving the sheet. */
    discard: () => {
      steps.current.push(latest.current);
      setEdits(NO_EDITS);
    },
    reset: () => {
      steps.current = [];
      setEdits(NO_EDITS);
    },
    /** After a save. The steps before it are gone: they were edits to rows that have changed since. */
    saved: (type: ContentType, tables: Tables) => {
      steps.current = [];
      setEdits((now) => stillUnsaved(now, type, tables));
    },
    drop: (ids: string[]) => {
      steps.current = [];
      setEdits((now) => withoutRows(now, ids));
    },
  }), []);
  return { edits, actions };
}

export type EditActions = ReturnType<typeof useEdits>['actions'];
