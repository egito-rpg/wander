/**
 * Chopping wood, one step at a time. It turns around for a log from the basket, walks it over, sets it on the block and
 * splits it. Hands are counted from the body's corner, so the body has to move and bend: the arm never gets longer.
 */
const CHOP_TICKS = 72;
export type ChopPose = {
  back: boolean;
  dx: number;
  dy: number;
  leg: 0 | 1 | 2;
  hand: [number, number];
  axe: number | null;
  log: 'block' | 'hand' | 'basket' | 'split';
  fall: number;
};
/** The poses, each from its tick on. */
const POSES: [number, Partial<ChopPose>][] = [
  [0, { hand: [8, 1], axe: 122, log: 'block' }],
  [12, { hand: [10, 3], axe: 72 }],
  [13, { hand: [11, 7], axe: 30 }],
  [14, { hand: [9, 11], axe: -4, log: 'split' }],
  [24, { hand: [10, 9], axe: 35 }],
  [25, { hand: [9, 7], axe: 85 }],
  [26, { hand: [7, 7], axe: 125 }],
  [27, { hand: [8, 8], axe: null, log: 'basket' }],
  [30, { back: true, hand: [8, 9] }],
  [31, { back: true, dx: 1, leg: 1, hand: [10, 9] }],
  [32, { back: true, dx: 2, dy: 1, hand: [11, 10] }],
  [33, { back: true, dx: 2, dy: 2, hand: [11, 9] }],
  [35, { back: true, dx: 2, dy: 1, hand: [11, 8], log: 'hand' }],
  [36, { back: true, dx: 2, hand: [11, 7] }],
  [37, { back: true, dx: 1, leg: 1, hand: [10, 5] }],
  [38, { back: true, hand: [9, 5] }],
  [40, { hand: [9, 5], log: 'hand' }],
  [41, { dx: 1, leg: 1, hand: [9, 5] }],
  [42, { dx: 2, leg: 2, hand: [9, 5] }],
  [43, { dx: 3, leg: 1, hand: [10, 6] }],
  [44, { dx: 4, hand: [11, 7] }],
  [45, { dx: 4, dy: 1, hand: [11, 8] }],
  [46, { dx: 4, dy: 2, hand: [11, 8] }],
  [48, { dx: 4, dy: 1, hand: [10, 7], log: 'block' }],
  [49, { dx: 4, hand: [9, 8] }],
  [50, { dx: 3, leg: 1, hand: [8, 9] }],
  [51, { dx: 2, leg: 2, hand: [8, 9] }],
  [52, { dx: 1, leg: 1, hand: [8, 9] }],
  [53, { hand: [8, 8] }],
  [55, { hand: [7, 7], axe: 140 }],
  [56, { hand: [8, 4], axe: 130 }],
  [57, { hand: [8, 1], axe: 122 }],
];
export function chopPose(tick: number): ChopPose {
  const t = tick % CHOP_TICKS;
  let log: ChopPose['log'] = 'block',
    at = POSES[0]!;
  for (const key of POSES) {
    if (key[0] > t) break;
    at = key;
    log = key[1].log ?? log;
  }
  return { back: false, dx: 0, dy: 0, leg: 0, hand: [8, 8], axe: null, ...at[1], log, fall: t - 14 };
}
