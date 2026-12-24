/** A game's loading screen: someone walks to the camp under a small window that says it's loading. */
import { useContext, useLayoutEffect } from 'react';
import { useLanguage } from '@wander/ui';
import { LoadingContext } from '../contexts.ts';
import styles from './Loading.module.css';

/** What a page shows while it loads. The screen itself belongs to the camp (CampPage), so it goes on without a break when one wait ends and the next one starts. */
export function Loading() {
  const setLoading = useContext(LoadingContext);
  useLayoutEffect(() => {
    setLoading(true);
    return () => setLoading(false);
  }, [setLoading]);
  return null;
}

export function LoadingScreen() {
  const { t } = useLanguage();
  return (
    <main className={styles.screen} data-title-screen>
      <section className={styles.window} role="status">
        <h1>{t('loading')}</h1>
        <div className={styles.gems} aria-hidden="true"><span /><span /><span /><span /><span /></div>
      </section>
    </main>
  );
}
