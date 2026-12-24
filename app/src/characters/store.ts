/**
 * Where characters are kept: the `characters` table and its private bucket of images
 * (egito-backend). Row Level Security limits both to the person's own.
 */
import { readSheet, type CharacterSheet } from '@wander/rules';
import { supabase } from '../auth/supabase.ts';
import { offlineAdapter } from '../editor/offline.ts';

export interface SavedCharacter {
  id: string;
  /** Goes up with each save. */
  version: number;
  sheet: CharacterSheet;
}

/** The character was saved somewhere else since it was opened here, or deleted. */
export class Outdated extends Error {}

export interface CharacterStore {
  /** Last changed first. */
  list(): Promise<SavedCharacter[]>;
  /** Null when there's no such character, or it's someone else's. */
  open(id: string): Promise<SavedCharacter | null>;
  create(sheet: CharacterSheet): Promise<SavedCharacter>;
  /** Saves over `version` and returns the new one. */
  save(id: string, version: number, sheet: CharacterSheet): Promise<number>;
  /** The character and its images. */
  remove(id: string): Promise<void>;
  addPicture(id: string, image: Blob): Promise<string>;
  picture(path: string): Promise<Blob>;
  /** Deletes the images that were replaced, except recent ones: another tab could still undo back to them. */
  clearPictures(id: string, keep: string | undefined): Promise<void>;
}

const BUCKET = 'characters';
const DAY = 24 * 60 * 60 * 1000;
const table = () => supabase.from('characters');
const files = () => supabase.storage.from(BUCKET);

interface Row { id: string; version: number; sheet: Partial<CharacterSheet> }
const read = ({ id, version, sheet }: Row): SavedCharacter => ({ id, version, sheet: readSheet(sheet) });

/** A request's answer, or its error thrown. */
async function answer<T>(request: PromiseLike<{ data: T; error: Error | { message: string } | null }>): Promise<NonNullable<T>> {
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return data!;
}

async function folderOf(id: string) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('signed out');
  return `${data.session.user.id}/${id}`;
}
const imagesOf = async (folder: string) => (await answer(files().list(folder, { limit: 1000 }))).map(({ name, created_at }) => ({ path: `${folder}/${name}`, created: Date.parse(created_at ?? '') }));

/** What was sent for a character since the last save that got an answer. */
const unanswered = new Map<string, Set<string>>();

export const supabaseStore: CharacterStore = {
  list: async () => (await answer(table().select('id, version, sheet').order('updated_at', { ascending: false }).returns<Row[]>())).map(read),
  open: async (id) => {
    const [row] = await answer(table().select('id, version, sheet').eq('id', id).returns<Row[]>());
    return row ? read(row) : null;
  },
  create: async (sheet) => read(await answer(table().insert({ sheet }).select('id, version, sheet').single<Row>())),
  save: async (id, version, sheet) => {
    const sent = unanswered.get(id) ?? new Set();
    unanswered.set(id, new Set([...sent, JSON.stringify(sheet)]));
    const [saved] = await answer(table().update({ sheet }).eq('id', id).eq('version', version).select('version').returns<{ version: number }[]>());
    if (saved) {
      unanswered.delete(id);
      return saved.version;
    }
    // One of its own saves may have arrived without its answer making it back. Then this one goes over it.
    const [now] = await answer(table().select('id, version, sheet').eq('id', id).returns<Row[]>());
    if (now && now.version > version && sent.has(JSON.stringify(now.sheet))) return supabaseStore.save(id, now.version, sheet);
    throw new Outdated();
  },
  remove: async (id) => {
    const images = await imagesOf(await folderOf(id));
    if (images.length) await answer(files().remove(images.map((image) => image.path)));
    await answer(table().delete().eq('id', id).select('id'));
  },
  addPicture: async (id, image) => (await answer(files().upload(`${await folderOf(id)}/${crypto.randomUUID()}`, image, { contentType: image.type, cacheControl: '31536000' }))).path,
  picture: (path) => answer(files().download(path)),
  clearPictures: async (id, keep) => {
    const old = (await imagesOf(await folderOf(id))).filter(({ path, created }) => path !== keep && created < Date.now() - DAY);
    if (old.length) await answer(files().remove(old.map((image) => image.path)));
  },
};

/** /characters?offline keeps them in this browser, without an account. Never in the published site, like the Editor's (editor/offline.ts). */
const allowed = import.meta.env.DEV || import.meta.env.VITE_OFFLINE_BUILD === 'true';
export const characterStore: Promise<CharacterStore> = allowed && offlineAdapter ? import('./offlineStore.ts').then((m) => m.offlineStore) : Promise.resolve(supabaseStore);
