/**
 * What's in icons.png, a sheet of 16 x 16 pixel drawings, 12 per row, named here in the
 * order they're drawn. To change a symbol, paint over it in icons.png and save the sheet
 * again at 300% (nearest neighbor) as icons-3x.png. To add one, draw it in the next free
 * cell and add its name at the end.
 *
 * They come from "16-Bit RPG Icons" by jshetler and "1-bit Pixel Icons" by Nikoichu, both
 * CC0. Nikoichu's are black and white, and were colored for Wander.
 */
export const PER_ROW = 12;

export const ICONS = [
  'punch', 'eye', 'speech', 'spirit', 'wrench', 'manual', 'crystalBall', 'heartbeat', 'redHeart', 'warmSun', 'boot', 'die',
  'clock', 'hourglass', 'drop', 'flag', 'claws', 'bloodDrop', 'bell', 'gem', 'trap', 'bow', 'sword', 'blast',
  'mirror', 'swirl', 'orb', 'clash', 'person', 'heal', 'fist', 'tent', 'book', 'angel', 'shield', 'mind',
  'fire', 'rage', 'ghost', 'hand', 'mask', 'crown', 'sun', 'hat', 'hammer', 'gear', 'candle', 'leaf',
  'moon', 'robe', 'sprout', 'potion', 'quill', 'redbook', 'greenbook', 'purplebook', 'map', 'target', 'up', 'down',
  'round', 'rocks', 'bed', 'compass', 'spark', 'lens', 'skull', 'poison', 'burning', 'stun', 'blind', 'dizzy',
  'fallen', 'pain', 'sleep', 'scroll', 'letters', 'list', 'cards', 'links', 'scales', 'floppy', 'undo', 'palette',
  'picture', 'flask', 'coin', 'grave', 'padlock', 'd4', 'd8', 'd10', 'd12', 'd20', 'd100', 'ice',
  'zap', 'wind', 'venom', 'slash', 'pierce', 'blunt', 'stopwatch', 'sparkles', 'mana', 'burnedMana', 'medal', 'copperCoin',
  'silverCoin', 'goldCoin', 'platinumCoin',
] as const;

export type IconName = (typeof ICONS)[number];

/** For drawings narrower than their cell: the first column with ink and how many there are, so they sit close to the words around them. */
export const INK: Partial<Record<IconName, [first: number, columns: number]>> = {
  speech: [2, 12], spirit: [2, 12], manual: [2, 12], crystalBall: [0, 14], redHeart: [0, 14], warmSun: [1, 14], die: [0, 14], clock: [2, 12], hourglass:
  [2, 12], drop: [2, 12], claws: [2, 14], bloodDrop: [2, 12], bell: [0, 14], gem: [2, 12], trap: [2, 12], mirror: [2, 12], orb: [2, 12], person: [2,
  12], heal: [2, 14], fist: [2, 12], mind: [0, 14], hand: [2, 12], candle: [4, 8], leaf: [0, 14], moon: [0, 14], sprout: [0, 14], potion: [4, 8], up:
  [4, 8], down: [4, 8], spark: [0, 14], poison: [4, 10], burning: [2, 12], fallen: [2, 12], pain: [4, 10], letters: [2, 12], floppy: [2, 12], undo:
  [2, 12], flask: [2, 12], coin: [2, 12], grave: [2, 12], padlock: [2, 12], d8: [0, 14], d12: [0, 14], zap: [2, 12], stopwatch: [2, 12],
};
