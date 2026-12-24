/**
 * The app's React contexts, each created once, in a file that imports no data. Vite's
 * React plugin re-runs a whole file that exports a hook (useAuth, useEditorData) when
 * it or anything it imports changes, and a context created in such a file would be
 * created again, leaving components holding the old one without a provider.
 */
import type { Session } from '@supabase/supabase-js';
import { createContext } from 'react';
import type { Tables } from '@wander/content';
import type { CharacterSheet, DerivedSheet, GearSlot } from '@wander/rules';
import type { SheetsAdapter } from './adapters/sheets/adapter.ts';
import type { GoogleCredential } from './auth/google.ts';
import type { Stage } from './camp/play.ts';

export interface Profile {
  display_name: string;
  is_admin: boolean;
  language: 'pt' | 'en' | null;
  theme: 'dark' | 'light' | null;
}

export interface AuthState {
  /** Still finding out whether someone is signed in. */
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  error: string | null;
  /** Starts a session from Google's button. False if Supabase refused it, with the reason in `error`. */
  signIn: (credential: GoogleCredential) => Promise<boolean>;
  signOut: () => Promise<void>;
}

export interface EditorDataState {
  adapter: SheetsAdapter;
  tables: Tables | null;
  /** False when this account has to agree on Google's page first. */
  connected: boolean;
  error: string | null;
  reload: () => Promise<Tables | null>;
  /** Re-reads the sheet without a loading state (after a save). */
  refresh: () => Promise<void>;
  /** Shows these tables right away (the result of a save, before the re-read). */
  apply: (tables: Tables) => void;
}

/** A place on the character sheet being filled. `at` is what it holds now, which the choice replaces. */
export type Pick = { kind: 'gear'; slot: GearSlot } | { kind: 'facilidade' | 'complicacao' | 'skill'; at?: string };

export interface SheetState {
  /** The character's ID. */
  id: string;
  sheet: CharacterSheet;
  /** Everything that follows from the sheet. */
  d: DerivedSheet;
  /** Changes a copy of the sheet, which then takes its place. */
  set: (edit: (sheet: CharacterSheet) => void) => void;
  pick: (what: Pick | null) => void;
}

/** Changes what happens at the camp over the page (camp/useStage.ts). */
export const StageContext = createContext<(stage: Stage) => void>(() => {});
export const AuthContext = createContext<AuthState | null>(null);
export const EditorDataContext = createContext<EditorDataState | null>(null);
export const SheetContext = createContext<SheetState | null>(null);
