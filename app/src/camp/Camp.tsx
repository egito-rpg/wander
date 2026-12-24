/**
 * The top of every page: a pixel camp with the top bar over it. It fills the window at first
 * and shrinks to a strip as the page scrolls, with the content rising under it. Every visit
 * gets a different camp, by day in the light theme and at dusk in the dark one.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { useLanguage, useTheme } from '@wander/ui';
import { sceneFor } from './backgrounds.ts';
import { playCamp } from './play.ts';
import { rollCamp, type Camp } from './roll.ts';
import { LoadingContext } from '../contexts.ts';
import { LoadingScreen } from './Loading.tsx';
import { lessMotion, scrollToContent } from './scroll.ts';
import { leaveBehind, setOut } from './traveler.ts';
import styles from './Camp.module.css';

/** The place and season of the last visit, so two in a row are never the same. */
const LAST_KEY = 'wander-last-camp';
/** People start in the middle of what they're doing, not all in their first pose. */
const FIRST_TICK = 37;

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

function Scene({ camp, loading }: { camp: Camp; loading: boolean }) {
  const { theme } = useTheme();
  const canvas = useRef<HTMLCanvasElement>(null);
  // One clock per visit, so changing the theme changes the light and nothing starts over.
  const clock = useRef({ tick: FIRST_TICK, traveler: { x: null, followed: false } });
  const time = theme === 'dark' ? 'dusk' : 'day';
  useEffect(() => playCamp(canvas.current!, camp, time, lessMotion(), clock.current), [camp, time]);

  useLayoutEffect(() => {
    if (!loading || lessMotion()) return;
    const picture = canvas.current!, { traveler } = clock.current;
    setOut(picture, traveler);
    return () => leaveBehind(picture, traveler);
  }, [loading]);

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
  const [loading, setLoading] = useState(false);
  // A link to another page starts at its content. Opening the site starts at the big camp.
  useEffect(() => {
    if (arrival === 'PUSH' && !loading) scrollToContent();
  }, [arrival, pathname, loading]);
  return (
    <div className={styles.world} data-page={pathname.slice(1)}>
      <div className={styles.hero} data-camp>
        <div className={styles.scene}><Scene camp={camp} loading={loading} /></div>
        {bar}
        <button type="button" className={styles.down} aria-label={t('camp.down')} onClick={scrollToContent} />
      </div>
      <div className={styles.content}>
        <LoadingContext value={setLoading}>{children}</LoadingContext>
        {loading && <LoadingScreen />}
      </div>
    </div>
  );
}
