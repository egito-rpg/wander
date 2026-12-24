/**
 * The game that can be played while a page is broken: the traveler runs by themselves, and jumps
 * over or ducks under what comes. Only the rules. play.ts draws it and Trouble.tsx has the
 * controls. Lengths are pixels of the camp's picture, times are seconds.
 */
/** What can be in the way: how wide it is to each side, how far off the ground it starts and ends, and the score it shows up from. */
export const OBSTACLES = {
  slime: { half: 5, bottom: 0, top: 6, from: 0 },
  rock: { half: 5, bottom: 0, top: 7, from: 0 },
  barrel: { half: 5, bottom: 0, top: 11, from: 40 },
  slimes: { half: 11, bottom: 0, top: 6, from: 100 },
  crate: { half: 6, bottom: 0, top: 12, from: 150 },
  bird: { half: 5, bottom: 17, top: 22, from: 200 },
} as const;
export type ObstacleKind = keyof typeof OBSTACLES;
const KINDS = Object.keys(OBSTACLES) as ObstacleKind[];

/** Speeds are per second. A jump peaks at 32 pixels and lasts 0.64 seconds. */
const SLOWEST = 85,
  FASTEST = 180,
  GAIN = 0.9,
  JUMP = 200,
  GRAVITY = 625,
  /** Letting go early cuts the jump short. */
  SHORT = 100;
/** The traveler's own size, a bit smaller than the drawing, so a close call isn't a hit. */
const HALF = 3,
  STANDING = 19,
  DUCKING = 13;
/** New obstacles appear this far ahead, outside the widest view. */
const AHEAD = 300;
/** A jump pressed this long before landing still counts. */
const EARLY = 0.1;
const STEP = 1 / 120;

export interface Game {
  distance: number;
  speed: number;
  /** How far off the ground the traveler is, and how fast that grows. */
  height: number;
  rise: number;
  ducking: boolean;
  /** What's ahead, by its place on the road. */
  obstacles: { kind: ObstacleKind; where: number }[];
  over: boolean;
  score: number;
  /** For React's useSyncExternalStore: told when the score changes and when it's over. */
  subscribe: (listener: () => void) => () => void;
  press: () => void;
  release: () => void;
  duck: (down: boolean) => void;
  /** Lets this much time pass. */
  advance: (seconds: number) => void;
}

export function newGame(random: () => number = Math.random): Game {
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((listener) => listener());
  let spare = 0,
    wants = 0,
    holding = false,
    next = 230;

  const fall = () => {
    game.rise -= GRAVITY * (game.ducking ? 3 : 1) * STEP;
    game.height = Math.max(0, game.height + game.rise * STEP);
    if (game.height === 0) game.rise = 0;
  };
  const step = () => {
    if (game.over) {
      if (game.height > 0) fall();
      return;
    }
    game.speed = Math.min(FASTEST, game.speed + GAIN * STEP);
    game.distance += game.speed * STEP;
    if (wants > 0 && game.height === 0) {
      game.rise = JUMP;
      wants = 0;
    }
    wants -= STEP;
    if (!holding) game.rise = Math.min(game.rise, SHORT);
    if (game.height > 0 || game.rise > 0) fall();

    if (next < game.distance + AHEAD) {
      const known = KINDS.filter((kind) => OBSTACLES[kind].from <= game.score);
      const kind = known[Math.floor(random() * known.length)]!;
      game.obstacles.push({ kind, where: Math.round(next) });
      // Always enough road to land and jump again.
      next += OBSTACLES[kind].half * 2 + game.speed * (0.9 + random() * 0.9);
    }
    game.obstacles = game.obstacles.filter((o) => o.where > game.distance - AHEAD);
    const head = game.height + (game.ducking && game.height === 0 ? DUCKING : STANDING);
    game.over = game.obstacles.some(({ kind, where }) => {
      const { half, bottom, top } = OBSTACLES[kind];
      return Math.abs(where - game.distance) < half + HALF && game.height < top && head > bottom;
    });
    const score = Math.floor(game.distance / 10);
    if (score === game.score && !game.over) return;
    game.score = score;
    tell();
  };

  const game: Game = {
    distance: 0,
    speed: SLOWEST,
    height: 0,
    rise: 0,
    ducking: false,
    obstacles: [],
    over: false,
    score: 0,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    press: () => {
      holding = true;
      wants = EARLY;
    },
    release: () => {
      holding = false;
    },
    duck: (down) => {
      game.ducking = down;
    },
    advance: (seconds) => {
      for (spare += seconds; spare >= STEP; spare -= STEP) step();
    },
  };
  return game;
}
