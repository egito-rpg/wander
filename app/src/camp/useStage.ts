import { useContext, useLayoutEffect } from 'react';
import { StageContext } from '../contexts.ts';
import type { Stage } from './play.ts';

/** Puts something on the camp's stage for as long as the component is on the page. When another one takes its place, the stage goes straight from one to the other. */
export function useStage(stage: Stage) {
  const setStage = useContext(StageContext);
  useLayoutEffect(() => {
    setStage(stage);
    return () => setStage('camp');
  }, [setStage, stage]);
}
