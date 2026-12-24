/**
 * What stands before a page that needs an admin or Wander Data: a window that says what's
 * missing, until there's nothing missing.
 */
import { useMemo, type ReactNode } from 'react';
import type { Tables } from '@wander/content';
import { loadContent, type LoadOptions } from '@wander/rules';
import { ContentProvider, useLanguage } from '@wander/ui';
import { askGoogle } from '../adapters/sheets/connection.ts';
import { useAuth } from '../auth/AuthProvider.tsx';
import { GoogleButton } from '../auth/GoogleButton.tsx';
import { TitleScreen } from '../camp/TitleScreen.tsx';
import { useEditorData } from './EditorData.tsx';
import { offlineAdapter } from './offline.ts';
import styles from './editor.module.css';

export const Door = ({ children }: { children: ReactNode }) => <main className={styles.workspace}><section className={styles.door}>{children}</section></main>;

const PAGES = {
  editor: { icon: 'quill', title: 'nav.editor', signIn: 'editor.signIn', soon: 'editor.soon' },
  characters: { icon: 'mask', title: 'nav.characters', signIn: 'characters.signIn', soon: 'characters.soon' },
} as const;

/**
 * Asks someone signed out to sign in, and tells someone who isn't an admin that the page is coming.
 * The routes that use it are marked `signsIn` in App.tsx, so the top bar leaves the sign-in button to it.
 */
export function AdminsOnly({ page, children }: { page: keyof typeof PAGES; children: ReactNode }) {
  const { t } = useLanguage();
  const { loading, session, profile } = useAuth();
  // Offline mode only touches what's in this browser, so it needs no account.
  if (offlineAdapter) return children;
  if (loading || (session && !profile)) return null;
  const { icon, title, signIn, soon } = PAGES[page];
  if (!session) return <TitleScreen icon={icon} title={t(title)} text={t(signIn)}><GoogleButton /></TitleScreen>;
  if (!profile?.is_admin) return <TitleScreen icon={icon} title={t('soon.title')} text={t(soon)} />;
  return children;
}

/** Shows `children` once Wander Data is loaded, with its content around them. Goes inside an EditorDataProvider. */
export function WithContent({ includeDeleted = false, children }: LoadOptions & { children: (tables: Tables) => ReactNode }) {
  const { t } = useLanguage();
  const { tables, connected, error, reload } = useEditorData();
  const content = useMemo(() => tables && loadContent(tables, { includeDeleted }), [tables, includeDeleted]);
  if (tables && content) return <ContentProvider content={content}>{children(tables)}</ContentProvider>;
  return (
    <Door>
      {!connected ? (
        <>
          <p>{t('editor.connectHint')}</p>
          <button type="button" className={styles.primary} onClick={askGoogle}>{t('editor.connect')}</button>
        </>
      ) : error ? (
        <>
          <p className={styles.problem}>{t('editor.error', { message: error })}</p>
          <button type="button" className={styles.primary} onClick={reload}>{t('editor.retry')}</button>
        </>
      ) : (
        <p>{t('editor.loading')}</p>
      )}
    </Door>
  );
}
