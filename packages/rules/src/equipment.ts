/**
 * What equipment does at each level, and its balance score.
 *
 * Levels: Wander Data stores the numbers of level 1. The die's result (one die, whatever the
 * level), the requirements and every number a text marks multiply by the level. In a text,
 * `[2/nível]` is a number that does (`[1d10/nível]` for a roll), `[X]` the value the equipment gives that characteristic,
 * and `[X/nível]` both at once.
 *
 * Score: what the equipment's features are worth, next to a budget that comes from its
 * requirements. Both sides multiply by the level, so level 1 speaks for all of them. The
 * points live only in Wander Data and in the Editor (`secret` fields and Config), never in
 * a snapshot or in this file.
 */
import { alternatives, statGroups, type Characteristic, type Content, type Equipment } from './domain.ts';

/* --- levels ----------------------------------------------------------------------- */

/** A number in a text at level 1, and whether it multiplies: an amount (null for an X nobody gave a value) or a roll ("1d10"). */
export interface TextNumber {
  amount: number | null;
  roll?: string;
  scales: boolean;
}

// The automatic translation turns "nível" into "level", and may move the spaces.
const NUMBER = /\[\s*(X|\d+d\d+|\d+(?:[.,]\d+)?)\s*(\/\s*(?:n[íi]vel|level))?\s*\]/giu;

/** The text cut where it has numbers. `value` is what X stands for. */
export function splitNumbers(text: string, value: number | null): (string | TextNumber)[] {
  const parts: (string | TextNumber)[] = [];
  let last = 0;
  for (const match of text.matchAll(NUMBER)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const [, written, perLevel] = match;
    const scales = !!perLevel;
    if (/\dd\d/i.test(written)) parts.push({ amount: null, roll: written.toLowerCase(), scales });
    else parts.push({ amount: written.toUpperCase() === 'X' ? value : Number(written.replace(',', '.')), scales });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** A text at level 1 as plain words, for where it can't be more than that. */
export const plainNumbers = (text: string, value: number | null) =>
  splitNumbers(text, value).map((part) => (typeof part === 'string' ? part : part.roll ?? part.amount ?? 'X')).join('');

/** "1d8 × 2": the dice stay the same at any level, and their result multiplies. */
export const rollAt = (roll: string, level: number) => (level === 1 ? roll : `${roll} × ${level}`);

/** What a Damage die rolls: "1d8" for "d8", "3d4" as it is, null for damage that is just a number. */
export const rollOf = (die: string) => (/^\d*d\d+$/.test(die) ? die.replace(/^d/, '1d') : null);

/** An equipment's damage at a level: "3d4 × 2", or the number multiplied when nothing is rolled. */
export function damageAt(die: string, level: number): string {
  const roll = rollOf(die);
  return roll === null ? String(Number(die) * level) : rollAt(roll, level);
}

/** Whether the text has an X, so the equipment has to give it a value. */
export const usesValue = (text: string) => /\[\s*X\s*[\]/]/i.test(text);

/* --- characteristics -------------------------------------------------------------- */

export interface HeldCharacteristic {
  characteristic: Characteristic;
  value: number | null;
}

/** The equipment has every group, and in a group of several, one of them at a time. */
export function characteristicGroups(content: Content, equipment: Equipment): HeldCharacteristic[][] {
  return alternatives(equipment.characteristics, (row): HeldCharacteristic | null => {
    const characteristic = content.characteristic.find((c) => c.id === row.characteristic_id);
    return characteristic ? { characteristic, value: row.value } : null;
  });
}

/* --- score ------------------------------------------------------------------------ */

/** Config keys of the points that don't come from a characteristic or a die. */
export const POINT_SETTINGS = ['points_reach', 'points_ranged', 'points_damage_type', 'points_or', 'points_per_requirement', 'points_tolerance'] as const;
export type PointSetting = (typeof POINT_SETTINGS)[number];

export type ScoreLine = { points: number } & (
  | { kind: 'die' | 'reach' | 'range' | 'types' | 'or' }
  /** One line per group of characteristics, and one for all the crit effects together. */
  | { kind: 'characteristic' | 'crit'; held: HeldCharacteristic[] }
);

export interface EquipmentScore {
  total: number;
  /** What the requirements pay for. */
  budget: number;
  /** Positive when it gives more than it costs. */
  gap: number;
  balanced: boolean;
  lines: ScoreLine[];
  /** What has no points yet, so the total is short: characteristics and dice by name, settings by key. */
  missing: string[];
}

export function equipmentScore(content: Content, equipment: Equipment): EquipmentScore {
  const missing: string[] = [];
  const known = (points: number | null, name: string) => {
    if (points === null && !missing.includes(name)) missing.push(name);
    return points ?? 0;
  };
  const setting = (key: PointSetting) => {
    const raw = content.config[key] ?? '';
    return known(raw === '' || Number.isNaN(Number(raw)) ? null : Number(raw), key);
  };
  const lines: ScoreLine[] = [];

  const die = content.dice.find((d) => d.name === equipment.die);
  if (equipment.die) lines.push({ kind: 'die', points: known(die?.points ?? null, equipment.die) });
  if ((equipment.reach ?? 1) > 1) lines.push({ kind: 'reach', points: setting('points_reach') * (equipment.reach! - 1) });
  if (equipment.range) lines.push({ kind: 'range', points: setting('points_ranged') + setting('points_reach') * (equipment.range - 1) });
  if (equipment.damage_types.length > 1) lines.push({ kind: 'types', points: setting('points_damage_type') * (equipment.damage_types.length - 1) });

  const requirements = statGroups(equipment);
  const choices = requirements.reduce((sum, group) => sum + group.length - 1, 0);
  if (choices) lines.push({ kind: 'or', points: setting('points_or') * choices });

  // Only one of a group's alternatives happens, so the group is worth its best one.
  const crit: HeldCharacteristic[] = [];
  let critSize = 0;
  for (const group of characteristicGroups(content, equipment)) {
    const worth = group.map(({ characteristic: c, value }) => known(c.points, c.name) * (c.points_per_value ? value ?? 1 : 1));
    const best = Math.max(...worth);
    if (group.some(({ characteristic }) => characteristic.on_crit)) {
      crit.push(...group);
      critSize += best;
    } else lines.push({ kind: 'characteristic', held: group, points: best });
  }
  if (crit.length) lines.push({ kind: 'crit', held: crit, points: Math.round(critSize * known(die?.crit_multiplier ?? null, equipment.die || crit[0].characteristic.name)) });

  const total = lines.reduce((sum, line) => sum + line.points, 0);
  const budget = setting('points_per_requirement') * requirements.reduce((sum, group) => sum + Math.min(...group.map((r) => r.value)), 0);
  const gap = total - budget;
  return { total, budget, gap, balanced: Math.abs(gap) <= setting('points_tolerance'), lines, missing };
}
