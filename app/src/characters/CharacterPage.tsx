/** /characters/:id: one character's sheet, which saves by itself. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useBlocker, useParams } from 'react-router';
import { deriveSheet, type CharacterSheet } from '@wander/rules';
import { Icon, useContent, useLanguage } from '@wander/ui';
import { SheetContext, type Pick } from '../contexts.ts';
import { AdminsOnly, Door, WithContent } from '../editor/Door.tsx';
import { EditorDataProvider } from '../editor/EditorData.tsx';
import door from '../editor/editor.module.css';
import { createAutosave, savesDone, type SaveState } from './autosave.ts';
import { changed, start, undone } from './history.ts';
import { PdNews } from './numbers.tsx';
import { Button } from './parts.tsx';
import { Picker } from './pickers.tsx';
import styles from './sheet.module.css';
import { SheetView } from './SheetView.tsx';
import { characterStore, type SavedCharacter } from './store.ts';
import { Tips } from './tips.tsx';

/** Its changes, sent as they happen. `state` is how the last one went. */
function useSaved({ id, sheet: saved, version: opened }: SavedCharacter) {
  const { t } = useLanguage();
  const [history, setHistory] = useState(() => start(saved));
  const [state, setState] = useState<SaveState>('saved');
  const version = useRef(opened);
  const [autosave] = useState(() => createAutosave<CharacterSheet>(async (sheet) => { version.current = await (await characterStore).save(id, version.current, sheet); }, setState));

  const sent = useRef(saved);
  const sheet = history.now;
  useEffect(() => {
    if (sent.current === sheet) return;
    sent.current = sheet;
    autosave.change(sheet);
  }, [autosave, sheet]);

  // A phone can close a page it hid without another word.
  useEffect(() => {
    const onHide = () => { if (document.hidden) autosave.flush(); };
    document.addEventListener('visibilitychange', onHide);
    return () => { document.removeEventListener('visibilitychange', onHide); autosave.flush(); };
  }, [autosave]);
  useEffect(() => {
    if (state === 'saved') return;
    const onLeave = (e: BeforeUnloadEvent) => { autosave.flush(); e.preventDefault(); };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [autosave, state]);
  // Going to another page of the site saves on the way out, unless saving isn't working.
  const stuck = state === 'retrying' || state === 'outdated';
  const blocker = useBlocker(({ currentLocation, nextLocation }) => stuck && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm(t('character.leave'))) blocker.proceed();
    else blocker.reset();
  }, [blocker, t]);

  const set = useCallback((edit: (sheet: CharacterSheet) => void) => { const at = Date.now(); setHistory((h) => changed(h, edit, at)); }, []);
  const undo = useCallback(() => setHistory(undone), []);
  return { sheet, set, undo: history.past.length ? undo : null, state };
}

const STATE_TEXT = { saved: 'character.saved', saving: 'character.saving', retrying: 'character.retrying', outdated: 'character.outdated' } as const;

function OpenSheet({ character, onReload }: { character: SavedCharacter; onReload: () => void }) {
  const content = useContent();
  const { t } = useLanguage();
  const { id } = character;
  const { sheet, set, undo, state } = useSaved(character);
  const [picking, pick] = useState<Pick | null>(null);
  const d = useMemo(() => deriveSheet(sheet, content), [sheet, content]);
  const value = useMemo(() => ({ id, sheet, d, set, pick }), [id, sheet, d, set]);

  useEffect(() => {
    if (!undo || picking) return;
    const onKey = (e: KeyboardEvent) => {
      // A text being typed has its own undo.
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z' || (e.target as Element).closest('input, textarea')) return;
      e.preventDefault();
      undo();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [undo, picking]);

  return (
    <SheetContext.Provider value={value}>
      <main className={styles.page}>
        <SheetView />
        <div className={styles.dock}>
          <PdNews />
          {(undo || state !== 'saved') && (
            <div className={`${styles.window} ${styles.saved}`} data-state={state}>
              <span role="status"><Icon name="floppy" />{t(STATE_TEXT[state])}</span>
              {state === 'outdated' ? <Button onClick={onReload}>{t('character.reload')}</Button> : undo && <Button icon="undo" onClick={undo}>{t('character.undo')}</Button>}
            </div>
          )}
        </div>
      </main>
      {picking && <Picker what={picking} />}
      <Tips />
    </SheetContext.Provider>
  );
}

function Character({ id }: { id: string }) {
  const { t } = useLanguage();
  /** Null when there isn't one. */
  const [character, setCharacter] = useState<SavedCharacter | null>();
  const [error, setError] = useState<string | null>(null);
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    let gone = false;
    void (async () => {
      try {
        // Coming back to a sheet right after leaving it.
        await savesDone();
        const store = await characterStore;
        const found = await store.open(id);
        if (gone) return;
        setCharacter(found);
        // Only tidying, so it can wait for another day.
        if (found) store.clearPictures(id, found.sheet.picture?.path).catch(() => {});
      } catch (e) {
        if (!gone) setError((e as Error).message);
      }
    })();
    return () => { gone = true; };
  }, [id, asked]);
  const reload = () => { setCharacter(undefined); setError(null); setAsked(asked + 1); };

  if (character) return <OpenSheet key={asked} character={character} onReload={reload} />;
  if (error) return <Door><p className={door.problem}>{t('editor.error', { message: error })}</p><button type="button" className={door.primary} onClick={reload}>{t('editor.retry')}</button></Door>;
  if (character === null) return <Door><p>{t('characters.missing')}</p><Link to="/characters">{t('characters.back')}</Link></Door>;
  return <Door><p>{t('characters.loading')}</p></Door>;
}

export function CharacterPage() {
  const { id = '' } = useParams();
  return (
    <AdminsOnly page="characters">
      <EditorDataProvider>
        <WithContent>{() => <Character key={id} id={id} />}</WithContent>
      </EditorDataProvider>
    </AdminsOnly>
  );
}
