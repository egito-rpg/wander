/**
 * Picks who and what is at the camp on this visit: the place, the season, the people and what
 * they're doing, the animals, what flies by, and the one big thing next to the fire.
 */
import { FLOOR, randomFrom, type Colors, type Time } from './painter.ts';
import { PROPS, PROP_X } from './props.ts';

export const PLACES = ['mountain', 'forest', 'cave'] as const,
  SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Place = (typeof PLACES)[number];
export type Season = (typeof SEASONS)[number];
/** What people do at the camp, sitting by the fire or standing further away. */
const SITTING = ['warm', 'lute', 'read', 'roast', 'sharpen', 'nap', 'drink'] as const;
const STANDING = ['chop', 'train', 'magic', 'juggle', 'stargaze', 'patrol'] as const;
type Sit = (typeof SITTING)[number];
type Stand = (typeof STANDING)[number];
/** Looks: a name, what's on the head, and cloth and trim colors to pick from. */
const LOOKS: { name: string; hat: string; extra?: string; cloth: number[]; trim: number; pants: number }[] = [
  { name: 'wizard', hat: 'wizard', extra: 'beard', cloth: [0x4a5cb0, 0x7a4a9c, 0x38808c], trim: 0xe8b84c, pants: 0x4a4460 },
  { name: 'ranger', hat: 'hood', cloth: [0x4c7a48, 0x6e6a3c, 0x3c6a68], trim: 0x9c6c3c, pants: 0x5c4838 },
  { name: 'bard', hat: 'cap', cloth: [0xb04858, 0xc07834, 0x8c4c94], trim: 0xf0d070, pants: 0x4c5478 },
  { name: 'knight', hat: 'helmet', cloth: [0x8c98ac, 0xa09888], trim: 0xb03c3c, pants: 0x5c6478 },
  { name: 'dwarf', hat: 'none', extra: 'beard', cloth: [0x9c5c34, 0x7c4c4c], trim: 0xd8a848, pants: 0x54483c },
  { name: 'druid', hat: 'leaves', extra: 'long', cloth: [0x8c7a4c, 0x5c8454], trim: 0xc8d078, pants: 0x6c5440 },
  { name: 'rogue', hat: 'hood', cloth: [0x4c4860, 0x6c3440], trim: 0xa04848, pants: 0x3c3848 },
  { name: 'villager', hat: 'long', cloth: [0xc89858, 0x6c94b0, 0xb87070], trim: 0xf0e4c8, pants: 0x6c5848 },
];
const SKIN = [0xf0c49c, 0xd89c70, 0xa86c48, 0x7c4c34],
  HAIR = [0x3c2c28, 0x7c4c2c, 0xc88c40, 0xb0502c, 0xd8d0c8, 0x24243c];
export type Person = { x: number; dir: 1 | -1; act: Sit | Stand | 'travel'; sits: boolean; hat: string; extra?: string; colors: Colors; shift: number };
export type Animal = { kind: string; x: number; y: number; dir: 1 | -1; color: number; shift: number; hops?: boolean };
export type Flyer = { kind: 'birds' | 'geese' | 'hawk' | 'bats' | 'owl'; y: number; dir: 1 | -1; speed: number; start: number; n: number };
export type Camp = {
  place: Place;
  season: Season;
  seed: number;
  prop: { kind: string; cloth: number };
  fog: boolean;
  eye: boolean;
  people: Person[];
  /** Only shows up when a page takes a while to load (traveler.ts). */
  traveler: Person;
  animals: Animal[];
  flyers: Record<Time, Flyer[]>;
};

/** The chance of a dense fog, and of the eye that opens on the moon. */
const RARE = 0.15;

/** A new camp, never at the place and season of `last` ("cave-winter"). Nobody shares an activity or a look. The same seed always gives the same camp. */
export function rollCamp(last: string | null, seed = Math.floor(Math.random() * 1e9)): Camp {
  const r = randomFrom(seed),
    pick = <T>(list: readonly T[]) => list[Math.floor(r() * list.length)]!,
    take = <T>(list: T[]) => list.splice(Math.floor(r() * list.length), 1)[0]!;
  let place: Place, season: Season;
  do {
    place = pick(PLACES);
    season = pick(SEASONS);
  } while (`${place}-${season}` === last);
  const looks = [...LOOKS],
    sits: Sit[] = [...SITTING],
    stands: Stand[] = STANDING.filter((s) => s !== 'stargaze' || place === 'mountain');
  const person = (x: number, dir: 1 | -1, act: Person['act'], seated: boolean): Person => {
    const look = take(looks),
      cloth = pick(look.cloth),
      hair = look.name === 'wizard' ? 0xd8d0c8 : pick(HAIR);
    return {
      x,
      dir,
      act,
      sits: seated,
      hat: look.hat,
      extra: look.extra,
      shift: Math.floor(r() * 40),
      colors: { s: pick(SKIN), h: hair, c: cloth, T: cloth, t: look.trim, p: look.pants, b: 0x3c2c2c, e: 0x201820, m: 0xb8c0d0, f: 0xf0e8e0, g: 0x74a456, r: 0xb03c3c },
    };
  };
  const people: Person[] = [],
    both = r() < 0.6,
    left = r() < 0.5;
  if (both || left) people.push(person(517, 1, take(sits), true));
  if (both || !left) people.push(person(559, -1, take(sits), true));
  if (!both || r() < 0.55) people.push(person(636, r() < 0.5 ? 1 : -1, take(stands), false));
  const outside = ['deer', 'fox', 'foxNap', 'rabbit', 'dog', 'cat', 'horse'],
    pool = place === 'cave' ? ['dog', 'cat', 'slime', 'foxNap', 'rabbit'] : outside;
  const colors: Record<string, number[]> = {
    deer: [0xa87444, 0x8c6040],
    fox: [0xd87838],
    foxNap: [0xd87838],
    rabbit: [0xa89880, 0xd8d0c8, 0x7c6450],
    dog: [0xb88850, 0x5c4840, 0xd8c8a8],
    cat: [0x4c4858, 0xd09048, 0xc8c0b8],
    horse: [0x8c5c3c, 0xb0a498, 0x54403c],
    slime: [0x5cb86c, 0x5c98d0, 0xc86ca8],
    owl: [0x8c7050, 0xc8b8a0],
    crow: [0x383448],
  };
  const animal = (kind: string, x: number, y = FLOOR, dir: 1 | -1 = r() < 0.5 ? 1 : -1): Animal => ({
    kind,
    x,
    y,
    dir,
    color: pick(colors[kind]!),
    shift: Math.floor(r() * 60),
  });
  const animals = [animal(take(pool), 430)];
  if (r() < 0.6) animals.push(animal(take(pool), 300 + Math.floor(r() * 60)));
  if (r() < 0.6) animals.push(animal(take(pool), 720 + Math.floor(r() * 70)));
  const prop = {
      kind: pick(Object.keys(PROPS).filter((k) => PROPS[k]!.where === 'anywhere' || (PROPS[k]!.where === 'cave') === (place === 'cave'))),
      cloth: pick([0xb03c3c, 0x3c5c9c, 0x4c7a48, 0x7a4a9c]),
    },
    { perch } = PROPS[prop.kind]!;
  if (perch && r() < 0.5) animals.push(animal(r() < 0.5 ? 'owl' : 'crow', PROP_X + perch[0], FLOOR + perch[1], -1));
  const flyer = (kind: Flyer['kind'], n: number, high = 44, low = 74): Flyer => ({
    kind,
    n,
    y: Math.round(high + r() * (low - high)),
    dir: r() < 0.5 ? 1 : -1,
    speed: kind === 'hawk' ? 1 : kind === 'geese' ? 1.5 : 2,
    start: Math.round(r() * 700),
  });
  const day =
    place === 'cave'
      ? [flyer('bats', 2)]
      : [
          flyer(season === 'autumn' || season === 'winter' ? 'geese' : 'birds', 5 + Math.floor(r() * 4)),
          ...(r() < 0.5 ? [flyer('hawk', 1)] : []),
          ...(r() < 0.5 && season !== 'winter' ? [flyer('birds', 3)] : []),
        ];
  const dusk = place === 'cave' ? [flyer('bats', 4), flyer('bats', 3)] : [flyer('bats', 2 + Math.floor(r() * 3)), ...(r() < 0.6 ? [flyer('owl', 1)] : [])];
  const fog = r() < RARE,
    eye = r() < RARE,
    traveler = person(0, 1, 'travel', false);
  return { place, season, seed, prop, fog, eye, people, traveler, animals, flyers: { day, dusk } };
}
