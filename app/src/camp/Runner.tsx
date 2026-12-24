/** The game with the traveler, played over the page: the controls, the score and what shows when it ends. Its rules are in game.ts. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLanguage } from '@wander/ui';
import buttons from '../editor/editor.module.css';
import { newGame, type Game } from './game.ts';
import styles from './Runner.module.css';
import { TitleScreen } from './TitleScreen.tsx';
import { useStage } from './useStage.ts';

const BEST_KEY = 'wander-best-run';
function bestRun() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}
function keepBestRun(score: number) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // It only counts until the page closes.
  }
}

export function Runner({ onLeave }: { onLeave: () => void }) {
  /** `round` counts the games, so each one starts with a new score window. */
  const [{ game, round }, setPlay] = useState(() => ({ game: newGame(), round: 0 }));
  return <Run key={round} game={game} onAgain={() => setPlay({ game: newGame(), round: round + 1 })} onLeave={onLeave} />;
}

const JUMP = ['Space', 'ArrowUp', 'KeyW'],
  DUCK = ['ArrowDown', 'KeyS'];

/** Jumps with a key, a click or a tap, and ducks with a key. Buttons and links keep working as usual. */
function useControls(game: Game, onLeave: () => void) {
  useEffect(() => {
    const isControl = (e: Event) => e.target instanceof Element && !!e.target.closest('a, button, input, select, dialog');
    const onKey = (e: KeyboardEvent) => {
      if (isControl(e) || game.over) return;
      const down = e.type === 'keydown';
      if (down && e.key === 'Escape') onLeave();
      if (DUCK.includes(e.code)) game.duck(down);
      else if (!JUMP.includes(e.code)) return;
      else if (!down) game.release();
      else if (!e.repeat) game.press();
      // These would also scroll the page.
      e.preventDefault();
    };
    const onPress = (e: PointerEvent) => {
      if (!isControl(e)) game.press();
    };
    const { release } = game;
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('pointerdown', onPress);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('pointerdown', onPress);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [game, onLeave]);
}

const digits = (score: number) => String(score).padStart(5, '0');

function Run({ game, onAgain, onLeave }: { game: Game; onAgain: () => void; onLeave: () => void }) {
  const { t } = useLanguage();
  const score = useSyncExternalStore(game.subscribe, () => game.score);
  const over = useSyncExternalStore(game.subscribe, () => game.over);
  const [best] = useState(bestRun);
  const again = useRef<HTMLButtonElement>(null);
  useStage(game);
  useControls(game, onLeave);
  useEffect(() => {
    if (!over) return;
    if (game.score > best) keepBestRun(game.score);
    // Once the buttons are there. They take a moment, or a jump pressed too late would start the next game.
    const timer = setTimeout(() => again.current?.focus(), 900);
    return () => clearTimeout(timer);
  }, [over, game, best]);

  if (over)
    return (
      <TitleScreen icon={score > best ? 'medal' : 'dizzy'} title={score > best ? t('game.record') : t('game.over')} text={score > best ? digits(score) : `${digits(score)} · ${t('game.best')} ${digits(best)}`}>
        <div className={`${styles.buttons} ${styles.late}`}>
          <button ref={again} type="button" className={buttons.primary} onClick={onAgain}>{t('game.again')}</button>
          <button type="button" className={buttons.secondary} onClick={onLeave}>{t('game.back')}</button>
        </div>
      </TitleScreen>
    );
  return (
    <main className={styles.screen} data-title-screen>
      <section className={styles.score}>
        <strong>{digits(score)}</strong>
        {best > 0 && <span>{t('game.best')} {digits(best)}</span>}
        {score < 25 && <p><span className={styles.keys}>{t('game.keys')}</span><span className={styles.touch}>{t('game.touch')}</span></p>}
      </section>
    </main>
  );
}
