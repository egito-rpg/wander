/** Characters kept in this browser, for trying the sheet without an account (?offline). */
import { readSheet, type CharacterSheet } from '@wander/rules';
import { Outdated, type CharacterStore, type SavedCharacter } from './store.ts';

const KEY = 'wander-offline-characters';
interface Kept { characters: SavedCharacter[]; pictures: Record<string, string> }

const load = (): Kept => JSON.parse(localStorage.getItem(KEY) ?? '{"characters":[],"pictures":{}}');
const keep = (kept: Kept) => localStorage.setItem(KEY, JSON.stringify(kept));
const read = (saved: SavedCharacter): SavedCharacter => ({ ...saved, sheet: readSheet(saved.sheet) });

const asText = (image: Blob) => new Promise<string>((done, fail) => {
  const reader = new FileReader();
  reader.onload = () => done(String(reader.result));
  reader.onerror = () => fail(reader.error);
  reader.readAsDataURL(image);
});

export const offlineStore: CharacterStore = {
  list: async () => load().characters.map(read),
  open: async (id) => { const found = load().characters.find((c) => c.id === id); return found ? read(found) : null; },
  create: async (sheet) => {
    const kept = load(), made = { id: crypto.randomUUID(), version: 1, sheet };
    keep({ ...kept, characters: [made, ...kept.characters] });
    return made;
  },
  save: async (id: string, version: number, sheet: CharacterSheet) => {
    const kept = load();
    if (kept.characters.find((c) => c.id === id)?.version !== version) throw new Outdated();
    keep({ ...kept, characters: [{ id, version: version + 1, sheet }, ...kept.characters.filter((c) => c.id !== id)] });
    return version + 1;
  },
  remove: async (id) => { const kept = load(); keep({ characters: kept.characters.filter((c) => c.id !== id), pictures: Object.fromEntries(Object.entries(kept.pictures).filter(([path]) => !path.startsWith(id))) }); },
  addPicture: async (id, image) => {
    const path = `${id}/${crypto.randomUUID()}`, text = await asText(image), kept = load();
    keep({ ...kept, pictures: { ...kept.pictures, [path]: text } });
    return path;
  },
  picture: async (path) => (await fetch(load().pictures[path])).blob(),
  clearPictures: async () => {},
};
