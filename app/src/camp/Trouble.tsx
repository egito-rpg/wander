/** Something went wrong and there's nothing else to show: the traveler is on their knees, and there's a game to play with them in the meantime. */
import { useCallback, useState } from 'react';
import { useLanguage } from '@wander/ui';
import buttons from '../editor/editor.module.css';
import { Runner } from './Runner.tsx';
import styles from './Runner.module.css';
import { TitleScreen } from './TitleScreen.tsx';
import { useStage } from './useStage.ts';

export function Trouble({ message, onRetry }: { message: string; onRetry: () => void }) {
  const [plays, setPlays] = useState(false);
  const leave = useCallback(() => setPlays(false), []);
  return plays ? <Runner onLeave={leave} /> : <Broken message={message} onRetry={onRetry} onPlay={() => setPlays(true)} />;
}

function Broken({ message, onRetry, onPlay }: { message: string; onRetry: () => void; onPlay: () => void }) {
  const { t } = useLanguage();
  useStage('kneel');
  return (
    <TitleScreen icon="dizzy" title={t('trouble.title')} text={message}>
      <div className={styles.buttons}>
        <button type="button" className={buttons.primary} onClick={onRetry}>{t('editor.retry')}</button>
        <button type="button" className={`${buttons.secondary} ${styles.play}`} onClick={onPlay}>{t('game.play')}</button>
      </div>
    </TitleScreen>
  );
}
