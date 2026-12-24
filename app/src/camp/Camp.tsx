/**
 * The top of every page: a pixel camp with the top bar over it. It fills the window at first
 * and shrinks to a strip as the page scrolls, with the content rising under it. Every visit
 * gets a different camp, by day in the light theme and at dusk in the dark one.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { useLanguage, useTheme } from '@wander/ui';
import { sceneFor } from './backgrounds.ts';
import { newWorld, playCamp, type Stage } from './play.ts';
import { rollCamp, type Camp } from './roll.ts';
import { StageContext } from '../contexts.ts';
import { LoadingScreen } from './Loading.tsx';
import { lessMotion, scrollToContent } from './scroll.ts';
import styles from './Camp.module.css';

/** The place and season of the last visit, so two in a row are never the same. */
const LAST_KEY = 'wander-last-camp';

function lastCamp() {
  try {
    return localStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
}

function useCamp(): Camp {
  const [camp] = useState(() => rollCamp(lastCamp()));
  useEffect(() => {
    try {
      localStorage.setItem(LAST_KEY, `${camp.place}-${camp.season}`);
    } catch {
      // The next visit may repeat it.
    }
  }, [camp]);
  return camp;
}

function Scene({ camp, stage }: { camp: Camp; stage: Stage }) {
  const { theme } = useTheme();
  const canvas = useRef<HTMLCanvasElement>(null);
  // One world per visit, so changing the theme changes the light and nothing starts over.
  const world = useRef(newWorld());
  const playing = useRef<ReturnType<typeof playCamp>>(null);
  const time = theme === 'dark' ? 'dusk' : 'day';
  useLayoutEffect(() => {
    playing.current = playCamp(canvas.current!, camp, time, lessMotion(), world.current);
    return () => playing.current!.stop();
  }, [camp, time]);
  useLayoutEffect(() => playing.current!.show(stage), [stage]);

  // The page goes on with the scene's ground below it, and with its sky above it.
  useLayoutEffect(() => {
    const { ground, sky } = sceneFor(camp, time);
    const { style } = document.documentElement;
    style.setProperty('--color-bg', ground);
    style.setProperty('--camp-sky', sky);
    return () => {
      style.removeProperty('--color-bg');
      style.removeProperty('--camp-sky');
    };
  }, [camp, time]);

  return <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />;
}

/** The camp, with `bar` over it, and the page under it. */
export function CampPage({ bar, children }: { bar: ReactNode; children: ReactNode }) {
  const { t } = useLanguage();
  const camp = useCamp();
  const { pathname } = useLocation();
  const arrival = useNavigationType();
  const [stage, setStage] = useState<Stage>('camp');
  const ready = stage === 'camp';
  // A link to another page starts at its content. Opening the site starts at the big camp.
  useEffect(() => {
    if (arrival === 'PUSH' && ready) scrollToContent();
  }, [arrival, pathname, ready]);
  return (
    <div className={styles.world} data-page={pathname.slice(1)} data-playing={typeof stage === 'object' || undefined}>
      <div className={styles.hero} data-camp>
        <div className={styles.scene}><Scene camp={camp} stage={stage} /></div>
        {bar}
        <button type="button" className={styles.down} aria-label={t('camp.down')} onClick={scrollToContent} />
      </div>
      <div className={styles.content}>
        <StageContext value={setStage}>{children}</StageContext>
        {stage === 'walk' && <LoadingScreen />}
      </div>
    </div>
  );
}
