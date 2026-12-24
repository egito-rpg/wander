/**
 * A character's sheet: what the player chose (CharacterSheet, which is what gets saved) and
 * everything that follows from it (deriveSheet). Numbers come with the terms they're made
 * of, so the page can show the equation, and nothing here is text: the page has the words.
 */
import { ANY_STAT } from '@wander/content';
import { levelGroups, levelPd, statGroups, type Content, type Equipment, type Item, type Skill, type StatRequirement, type TraitLevel } from './domain.ts';
import { characteristicGroups } from './equipment.ts';
import { checkSkill, traitKind, type Character } from './requirements.ts';

/** The order they have everywhere. Each one sits over what it feeds. */
export const ATTRIBUTES = ['FIS', 'TEC', 'SEN', 'CON', 'INF', 'INS', 'ESP'] as const;
export type Attribute = (typeof ATTRIBUTES)[number];
export type AttributeValues = Record<Attribute, number>;

/** Bought with XP, one of the ready-made sets, or rolled. Each keeps its own values, so trying another loses nothing. */
export type AttributeMethod = 'points' | 'ready' | 'rolled';

const spread = (values: number[]) => Object.fromEntries(ATTRIBUTES.map((a, i) => [a, values[i] ?? 0])) as AttributeValues;

export const READY_VALUES = {
  specialist: spread([6, 5, 3, 3, 1, 1, 0]),
  competent: spread([5, 5, 4, 3, 2, 1, 0]),
  generalist: spread([4, 4, 3, 3, 3, 3, 3]),
};

export const COINS = ['copper', 'silver', 'gold', 'platinum'] as const;
export type Coin = (typeof COINS)[number];

export const WEAPON_SLOTS = ['w1', 'w2'] as const;
export const VESTE_SLOTS = ['v1', 'v2', 'v3', 'v4'] as const;
export const ITEM_SLOTS = ['i1', 'i2', 'i3', 'i4', 'i5'] as const;
export type GearSlot = (typeof WEAPON_SLOTS | typeof VESTE_SLOTS | typeof ITEM_SLOTS)[number];

const UNARMED = 'EQP-001';
/** What a slot takes. A shield only goes in the second hand, and bare hands aren't something to equip. */
export const fitsIn = (slot: GearSlot, { id, category }: Equipment) =>
  slot.startsWith('v') ? category === 'Vestes' : category !== 'Vestes' && id !== UNARMED && (slot === 'w2' || category !== 'Escudos');

/** The player's image, and the part of it that shows. x and y are percentages, so it looks the same at any size. */
export interface Picture {
  path: string;
  /** Width over height. */
  ratio: number;
  zoom: number;
  x: number;
  y: number;
}

export const ABOUT = ['name', 'title', 'race', 'class', 'dream', 'goal', 'gender', 'pronouns', 'age', 'height', 'weight', 'description'] as const;
export type About = (typeof ABOUT)[number];

/** A resource's maximum, an attribute or Deslocamento: what the player can type over. */
export type Field = Attribute | 'VIG' | 'VID' | 'ESPE' | 'DES' | 'MANA';

export interface CharacterSheet {
  about: Partial<Record<About, string>>;
  picture: Picture | null;
  xp: number;
  method: AttributeMethod;
  values: Record<AttributeMethod, AttributeValues>;
  dice: [number, number][];
  /** In the order they were learned, with the PD put into each. */
  skills: { id: string; pd: number }[];
  /** Trait level IDs. The same one can be there twice. */
  levels: string[];
  gear: Partial<Record<GearSlot, string>>;
  /** What the player added to a number by hand, on top of what the sheet works out, so it keeps following the equipment. */
  adjust: Partial<Record<Field, number>>;
  /** Spent and suffered during play. */
  now: { fatigue: number; wounds: number; spentMotivation: number; burnedMana: number };
  coins: Record<Coin, number>;
  /** Whatever else they carry, in the player's words. */
  misc: string[];
}

const STARTING_XP = 50;

export const newSheet = (): CharacterSheet => ({
  about: {}, picture: null, xp: STARTING_XP, method: 'points',
  values: { points: spread([]), ready: { ...READY_VALUES.competent }, rolled: spread([]) }, dice: [],
  skills: [], levels: [], gear: {}, adjust: {}, now: { fatigue: 0, wounds: 0, spentMotivation: 0, burnedMana: 0 },
  coins: { copper: 0, silver: 50, gold: 0, platinum: 0 }, misc: [],
});

/** A saved sheet, with whatever has been added to sheets since then. */
export function readSheet(saved: Partial<CharacterSheet>): CharacterSheet {
  const blank = newSheet();
  return { ...blank, ...saved, values: { ...blank.values, ...saved.values }, now: { ...blank.now, ...saved.now }, coins: { ...blank.coins, ...saved.coins } };
}

/** Raising an attribute to N costs N, so having N cost all the steps up to it. */
export const xpFor = (value: number) => (value * (value + 1)) / 2;

/** The lowest die of each pair, best first. */
export const fromDice = (dice: [number, number][]) => spread(dice.map((pair) => Math.min(...pair)).sort((a, b) => b - a));

/** Only skills that say so take more than 1 PD. */
export const takesMorePd = (skill: Skill) => /(PD|Pontos? de Disciplina) investido/i.test(skill.description);

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));

/** Past Vigor, Fadiga turns into a Ferida and starts over. */
export const withFatigue = (now: CharacterSheet['now'], fatigue: number, vigor: number, life: number): CharacterSheet['now'] =>
  fatigue > vigor ? { ...now, fatigue: 0, wounds: clamp(now.wounds + 1, life) } : { ...now, fatigue: Math.max(0, fatigue) };

/* --- what changes a number --------------------------------------------------------- */

/** Where a part of a number comes from. */
export type TermSource =
  | { kind: 'default' | 'points' | 'ready' | 'rolled' | 'adjust' | 'total' | 'attributes' | 'facilidade' | 'complicacao' | 'skills' }
  | { kind: 'stat'; code: string }
  | { kind: 'equipment'; equipment: Equipment }
  | { kind: 'skill'; skill: Skill }
  | { kind: 'trait'; level: TraitLevel };
export interface Term { from: TermSource; value: number }
export interface Total {
  terms: Term[];
  value: number;
  /** How much of it isn't what everyone has. */
  bonus: number;
}

/** PD is what's free, PDT all there is, POD is Poder. */
export type Numbers = Record<Field | 'PD' | 'PDT' | 'XP' | 'POD', Total>;

const MANA_CRYSTAL = 'CAR-027';
/** The characteristics that add their X to a number, by ID, since names can change. */
const CHARACTERISTIC_BONUS: Record<string, Field | 'PDT'> = { [MANA_CRYSTAL]: 'MANA', 'CAR-031': 'VIG', 'CAR-032': 'PDT', 'CAR-033': 'ESPE', 'CAR-034': 'DES' };

/** What a bonus can depend on. */
interface Holder { stats: AttributeValues; pd: number; hope: number; holdsCrystal: boolean }
interface Bonus { field: Field; value: (holder: Holder) => number }
/**
 * The skills and trait levels that change a number for good. They're here and not in Wander
 * Data's Modifiers because that tab only holds fixed amounts, and most of these depend on
 * something else on the sheet.
 */
const SKILL_BONUS: Record<string, Bonus> = {
  'HAB-0008': { field: 'MANA', value: ({ pd, holdsCrystal }) => (holdsCrystal ? 0 : 2 * pd) },
  'HAB-0206': { field: 'DES', value: () => 1 },
  'HAB-0211': { field: 'DES', value: ({ stats }) => (stats.TEC >= 8 ? 4 : 2) },
};
const TRAIT_BONUS: Record<string, Bonus> = { 'FAC-17.4': { field: 'MANA', value: ({ hope }) => Math.floor(hope / 2) } };

/* --- the sheet, worked out --------------------------------------------------------- */

export type SheetSection = 'about' | 'attributes' | 'gear' | 'traits' | 'skills';
/** What's left to do, and where. */
export type SheetProblem =
  | { at: 'about'; kind: 'name' }
  | { at: 'attributes'; kind: 'roll' }
  | { at: 'attributes'; kind: 'xpLeft' | 'xpOver'; count: number }
  | { at: 'skills'; kind: 'pdLeft' | 'pdOver'; count: number }
  | { at: 'skills'; kind: 'skill'; skill: Skill }
  | { at: 'traits'; kind: 'trait'; level: TraitLevel }
  | { at: 'gear'; kind: 'weapon' }
  | { at: 'gear'; kind: 'equipment'; equipment: Equipment };

const sum = (terms: Term[]) => terms.reduce((n, term) => n + term.value, 0);

export function deriveSheet(sheet: CharacterSheet, content: Content) {
  const base = sheet.values[sheet.method];
  const equipmentIn = (slot: GearSlot): Equipment | undefined => content.equipment.find((e) => e.id === sheet.gear[slot]);
  const itemIn = (slot: GearSlot): Item | undefined => content.item.find((i) => i.id === sheet.gear[slot]);
  const weapons = WEAPON_SLOTS.flatMap((slot) => equipmentIn(slot) ?? []);
  const worn = [...weapons, ...VESTE_SLOTS.flatMap((slot) => equipmentIn(slot) ?? [])];
  // A skill or level that's no longer in Wander Data stays saved, but takes no PD.
  const skills = sheet.skills.flatMap(({ id, pd }) => { const skill = content.skillsById.get(id); return skill ? [{ skill, pd }] : []; });
  const levels = sheet.levels.flatMap((id) => content.traitLevelsById.get(id) ?? []);

  const fromEquipment = (field: Field | 'PDT') => worn.flatMap((equipment) => characteristicGroups(content, equipment).flat()
    .filter(({ characteristic, value }) => CHARACTERISTIC_BONUS[characteristic.id] === field && value)
    .map(({ value }): Term => ({ from: { kind: 'equipment', equipment }, value: value! })));

  /** `own` is what everyone has, `bonuses` what this character adds to it. */
  const total = (field: Field, own: Term[], bonuses: Term[] = []): Total => {
    const mine = sheet.adjust[field];
    const extra: Term[] = mine ? [...bonuses, { from: { kind: 'adjust' }, value: mine }] : bonuses;
    return { terms: [...own, ...extra], value: Math.max(0, sum([...own, ...extra])), bonus: sum(extra) };
  };
  const everyone = (value: number): Term => ({ from: { kind: 'default' }, value });
  const plusStat = (code: Attribute): Term => ({ from: { kind: 'stat', code }, value: stats[code] });

  const bought = Object.fromEntries(ATTRIBUTES.map((a) => [a, total(a, [{ from: { kind: sheet.method }, value: base[a] }])])) as Record<Attribute, Total>;
  /** Final values. Requirements go by these. XP and PD go by what was bought. */
  const stats = Object.fromEntries(ATTRIBUTES.map((a) => [a, bought[a].value])) as AttributeValues;
  const hope = total('ESPE', [plusStat('ESP')], fromEquipment('ESPE'));

  const holdsCrystal = weapons.some((weapon) => weapon.characteristics.some((c) => c.characteristic_id === MANA_CRYSTAL));
  const amount = ({ value }: Bonus, pd = 0) => value({ stats, pd, hope: hope.value, holdsCrystal });
  const fromSkills = (field: Field) => skills.flatMap(({ skill, pd }): Term[] => {
    const bonus = SKILL_BONUS[skill.id];
    const value = bonus?.field === field ? amount(bonus, pd) : 0;
    return value ? [{ from: { kind: 'skill', skill }, value }] : [];
  });
  // A level taken twice gives its bonus once. One that gives 0 for now still says so.
  const fromTraits = (field: Field) => [...new Set(levels)].flatMap((level): Term[] => {
    const bonus = TRAIT_BONUS[level.id];
    return bonus?.field === field ? [{ from: { kind: 'trait', level }, value: amount(bonus) }] : [];
  });
  const bonuses = (field: Field) => [...fromEquipment(field), ...fromSkills(field), ...fromTraits(field)];

  const pdOf = (level: TraitLevel) => levelPd(content, level) ?? 0;
  const ofKind = (kind: 'facilidade' | 'complicacao') => levels.filter((level) => traitKind(pdOf(level)) === kind);
  const traits = { facilidade: ofKind('facilidade'), complicacao: ofKind('complicacao') };
  const pdFrom = (kind: 'facilidade' | 'complicacao'): Term => ({ from: { kind }, value: traits[kind].reduce((n, level) => n + pdOf(level), 0) });
  const plain = (terms: Term[]): Total => ({ terms, value: sum(terms), bonus: 0 });
  const allPd = plain([{ from: { kind: 'stat', code: 'CON' }, value: base.CON }, pdFrom('complicacao'), ...fromEquipment('PDT')]);
  const freePd = plain([{ from: { kind: 'total' }, value: allPd.value }, pdFrom('facilidade'), { from: { kind: 'skills' }, value: -skills.reduce((n, { pd }) => n + pd, 0) }]);

  // Rolled values take the place of the XP everyone starts with, whatever they'd have cost.
  const xpSpent = sheet.method === 'rolled' ? STARTING_XP : ATTRIBUTES.reduce((n, a) => n + xpFor(base[a]), 0);
  const freeXp = plain([{ from: { kind: 'total' }, value: sheet.xp }, { from: { kind: 'attributes' }, value: -xpSpent }]);

  const mana = bonuses('MANA');
  const numbers: Numbers = {
    ...bought,
    VIG: total('VIG', [everyone(10), plusStat('FIS')], bonuses('VIG')),
    VID: total('VID', [everyone(3)], bonuses('VID')),
    ESPE: hope,
    DES: total('DES', [everyone(3)], bonuses('DES')),
    MANA: total('MANA', mana),
    PD: freePd,
    PDT: allPd,
    XP: freeXp,
    POD: plain(ATTRIBUTES.map((code) => ({ from: { kind: 'stat', code }, value: base[code] }))),
  };

  const has = ({ stat, value }: StatRequirement) => (stat === ANY_STAT ? Math.max(...ATTRIBUTES.map((a) => stats[a])) : stats[stat as Attribute] ?? 0) >= value;
  /** The attributes a skill or a piece of equipment still asks for: one of each group. */
  const unmetStats = (thing: Skill | Equipment) => statGroups(thing).filter((group) => !group.some(has));
  const canUse = (equipment: Equipment) => unmetStats(equipment).length === 0;
  const holder: Character = { stats, skill_ids: sheet.skills.map((s) => s.id), trait_level_ids: sheet.levels };
  /** What a skill still asks for, whether or not it's taken. */
  const missing = (skill: Skill) => checkSkill({ ...holder, skill_ids: holder.skill_ids.filter((id) => id !== skill.id) }, skill, content);

  const problems: SheetProblem[] = [];
  if (!sheet.about.name?.trim()) problems.push({ at: 'about', kind: 'name' });
  if (sheet.method === 'points' && freeXp.value) problems.push({ at: 'attributes', kind: freeXp.value > 0 ? 'xpLeft' : 'xpOver', count: Math.abs(freeXp.value) });
  if (sheet.method === 'rolled' && !sheet.dice.length) problems.push({ at: 'attributes', kind: 'roll' });
  if (freePd.value) problems.push({ at: 'skills', kind: freePd.value > 0 ? 'pdLeft' : 'pdOver', count: Math.abs(freePd.value) });
  for (const { skill } of skills) if (missing(skill).length) problems.push({ at: 'skills', kind: 'skill', skill });
  for (const level of levels) if (levelGroups(level).some((group) => !group.some((id) => sheet.levels.includes(id)))) problems.push({ at: 'traits', kind: 'trait', level });
  for (const equipment of worn) if (!canUse(equipment)) problems.push({ at: 'gear', kind: 'equipment', equipment });
  if (!weapons.length) problems.push({ at: 'gear', kind: 'weapon' });

  return {
    base, stats, numbers, skills, traits, holder, problems, equipmentIn, itemIn, pdOf, unmetStats, canUse, missing,
    /** Most characters have no Mana, and then there's nothing to show. */
    hasMana: mana.length > 0,
  };
}
export type DerivedSheet = ReturnType<typeof deriveSheet>;
