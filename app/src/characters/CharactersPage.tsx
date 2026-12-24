/** /characters: everyone the player has made. */
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { newSheet } from '@wander/rules';
import { useLanguage } from '@wander/ui';
import { AdminsOnly, Door } from '../editor/Door.tsx';
import door from '../editor/editor.module.css';
import { savesDone } from './autosave.ts';
import { Portrait } from './Portrait.tsx';
import styles from './sheet.module.css';
import { characterStore, type SavedCharacter } from './store.ts';

function Characters() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  // Keeps ?offline from page to page.
  const { search } = useLocation();
  const [characters, setCharacters] = useState<SavedCharacter[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Asks the server for something, and shows what went wrong if it does. */
  const attempt = async (what: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await what();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };
  const load = () => attempt(async () => {
    await savesDone();
    setCharacters(await (await characterStore).list());
  });
  useEffect(() => { void load(); }, []);

  const create = () => attempt(async () => {
    const sheet = newSheet();
    sheet.about.class = t('character.firstClass');
    const { id } = await (await characterStore).create(sheet);
    await navigate({ pathname: `/characters/${id}`, search });
  });
  const remove = (id: string, name: string) => {
    if (!window.confirm(t('characters.confirmDelete', { name }))) return;
    void attempt(async () => {
      await (await characterStore).remove(id);
      setCharacters((now) => now && now.filter((c) => c.id !== id));
    });
  };

  const problem = error && <p className={door.problem} role="alert">{t('editor.error', { message: error })}</p>;
  if (!characters) return <Door>{problem || <p>{t('characters.loading')}</p>}{problem && <button type="button" className={door.primary} onClick={load}>{t('editor.retry')}</button>}</Door>;
  return (
    <main className={styles.page}>
      <section className={`${styles.window} ${styles.part}`}>
        <header><h2>{t('nav.characters')}</h2></header>
        {problem}
        <div className={styles.cast}>
          {characters.map(({ id, sheet: { about, picture } }) => {
            const name = about.name?.trim() || t('characters.unnamed');
            return (
              <div key={id} className={styles.character}>
                <Link to={{ pathname: `/characters/${id}`, search }}>
                  <Portrait picture={picture} />
                  <strong>{name}</strong>
                  <span>{about.title?.trim() || about.class}</span>
                </Link>
                <button type="button" className={styles.close} aria-label={t('characters.delete', { name })} data-tip={t('characters.delete', { name })} disabled={busy} onClick={() => remove(id, name)}>×</button>
              </div>
            );
          })}
          <button type="button" className={`${styles.place} ${styles.newCharacter}`} data-empty disabled={busy} onClick={create}><b aria-hidden>+</b>{t('characters.new')}</button>
        </div>
      </section>
    </main>
  );
}

export const CharactersPage = () => <AdminsOnly page="characters"><Characters /></AdminsOnly>;
