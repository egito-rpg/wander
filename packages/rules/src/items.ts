/**
 * What an item's level changes besides the numbers its text marks (splitNumbers, in
 * equipment.ts): what it costs and how hard it is to resist.
 */
import type { Item } from './domain.ts';

/** How many times more an item costs with each level. */
const PRICE_GROWTH = 10;
/** What a DC has before the level and the user's stat. */
const BASE_DC = 10;
const SILVER_PER_GOLD = 100;

/** In Pratas. Null while the item has no price. */
export const itemPrice = (item: Pick<Item, 'price'>, level: number) => (item.price === null ? null : item.price * PRICE_GROWTH ** (level - 1));

/** The DC of the item's Test, still without the user's stat: 11 at level 1, 12 at level 2. */
export const itemDc = (level: number) => BASE_DC + level;

/** Pratas as whole Ouros and the Pratas left over. */
export const splitMoney = (silver: number) => ({ gold: Math.floor(silver / SILVER_PER_GOLD), silver: silver % SILVER_PER_GOLD });
