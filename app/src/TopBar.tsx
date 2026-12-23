/**
 * The bar on every page: the app's name, links, the theme and language toggles,
 * sign-in and Aparência. The Editor link only shows for admins. Hiding it is a convenience: what keeps
 * Wander Data safe is the sheet's own sharing, and the Editor checks the flag again.
 */
import { NavLink } from 'react-router';
import { AppearanceMenu, Icon, LanguageToggle, ThemeToggle, useLanguage } from '@wander/ui';
import { useAuth } from './auth/AuthProvider.tsx';
import { GoogleButton } from './auth/GoogleButton.tsx';
import styles from './TopBar.module.css';

export function TopBar() {
  const { t } = useLanguage();
  const { loading, session, profile, error, signOut } = useAuth();
  return (
    <header className={styles.bar}>
      <NavLink to="/" className={styles.brand}>Wander</NavLink>
      <nav className={styles.nav}>
        {import.meta.env.DEV && <NavLink to="/gallery"><Icon name="picture" size="large" />{t('nav.gallery')}</NavLink>}
        {profile?.is_admin && <NavLink to="/editor"><Icon name="quill" size="large" />{t('nav.editor')}</NavLink>}
        <NavLink to="/credits"><Icon name="person" size="large" />{t('nav.credits')}</NavLink>
      </nav>
      <div className={styles.end}>
        <ThemeToggle />
        <LanguageToggle />
        {!loading && (session ? (
          <button type="button" className={styles.button} onClick={signOut} title={profile?.display_name || session.user.email || undefined}>
            {profile?.display_name && <span className={styles.who}>{profile.display_name} · </span>}
            {t('auth.signOut')}
          </button>
        ) : (
          <GoogleButton />
        ))}
        <AppearanceMenu className={styles.button} />
      </div>
      {error && <p className={styles.error} role="alert">{t('auth.error', { message: error })}</p>}
    </header>
  );
}
