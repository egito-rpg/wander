/**
 * A row's framed symbol, like an item in an inventory. Skills have a picture of their own,
 * disciplines their color, and the other types one color each.
 */
import type { CSSProperties } from 'react';
import type { Item, Skill } from '@wander/rules';
import { Icon } from './Icon.tsx';
import { disciplineIcon, iconOf } from './meanings.ts';
import type { IconName } from './sheet.ts';
import { pictureOf, PICTURES } from './skillPictures.ts';
import styles from './Slot.module.css';

/** Where it goes: a row of the Editor's list, a card's header, or a box of the skill tree. */
export type SlotSize = 'row' | 'card' | 'node';
const ICON_SIZE = { row: 'large', card: 'huge', node: 'small' } as const;

/** One of the pictures in skills.png, counted from 0. */
export function PictureSlot({ picture, size, sparkle }: { picture: number; size: SlotSize; sparkle?: boolean }) {
  return <span className={`${styles.slot} ${styles.picture}`} style={{ '--picture': `${(picture / (PICTURES - 1)) * 100}%` } as CSSProperties} data-size={size} data-sparkle={sparkle || undefined} aria-hidden="true" />;
}

export function SkillSlot({ skill, size, sparkle }: { skill: Pick<Skill, 'id' | 'categories' | 'discipline_id'>; size: SlotSize; sparkle?: boolean }) {
  return <PictureSlot picture={pictureOf(skill)} size={size} sparkle={sparkle} />;
}

const symbolOf = (type: string, id: string, name: string): { icon: IconName; color: string } => {
  if (type === 'discipline') return disciplineIcon(id) ?? { icon: 'book', color: '#4d5170' };
  if (type === 'condition') return { icon: iconOf(name) ?? 'pain', color: '#7d3a44' };
  if (type === 'keyword') return { icon: iconOf(name) ?? 'book', color: '#3f6f93' };
  if (type === 'equipment') return { icon: iconOf(name) ?? 'sword', color: '#5c6070' };
  if (type === 'characteristic') return { icon: 'gear', color: '#50675a' };
  if (type === 'item') return { icon: iconOf(name) ?? 'potion', color: '#3d7a78' };
  return { icon: 'scales', color: '#6b5a50' };
};

/** `type` is the content type's ID, and `name` the Portuguese one, which the symbols go by (for equipment, its category's). */
export function Slot({ type, id, name, size, sparkle }: { type: string; id: string; name: string; size: SlotSize; sparkle?: boolean }) {
  const { icon, color } = symbolOf(type, id, name);
  return <span className={styles.slot} style={{ '--tint': color } as CSSProperties} data-size={size} data-sparkle={sparkle || undefined} aria-hidden="true"><Icon name={icon} size={ICON_SIZE[size]} /></span>;
}

/** An item goes by the first of its tags that has a symbol, and by a potion without one. */
export function ItemSlot({ item: { id, categories }, size, sparkle }: { item: Pick<Item, 'id' | 'categories'>; size: SlotSize; sparkle?: boolean }) {
  return <Slot type="item" id={id} name={categories.find((name) => iconOf(name)) ?? ''} size={size} sparkle={sparkle} />;
}
