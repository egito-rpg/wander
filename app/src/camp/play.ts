/**
 * The living camp: a still background (place, season, time of day) with everything that moves
 * drawn over it, 10 times a second, on a canvas of 960 x 160 pixels. While a page loads or is
 * broken, the camera is on the road to the camp instead, with the traveler.
 */
import { drawAnimal, drawFlyer } from './animals.ts';
import { sceneFor } from './backgrounds.ts';
import { createFire } from './fire.ts';
import { FOG_TILE, fogGlow, fogLayers } from './fog.ts';
import type { Game } from './game.ts';
import { drawEye, visibleMoon, type Moon } from './moonEye.ts';
import { drawObstacle } from './obstacles.ts';
import { createPainter, FIRE, FLOOR, HEIGHT, randomFrom, scale, WIDTH, type Time } from './painter.ts';
import { drawPerson } from './people.ts';
import { PROPS, PROP_X } from './props.ts';
import { createRoad, JOIN, ROAD, wayToCamp } from './road.ts';
import type { Camp } from './roll.ts';
import { DOOR, drawTraveler, IN, isDown, type Traveler } from './traveler.ts';
import { createWeather } from './weather.ts';

const MOONS = { cave: { x: 636, y: 89, r: 6 }, forest: { x: 576, y: 87, r: 9 }, mountain: { x: 555, y: 83, r: 9 } };

/** What's happening: the camp by itself, the traveler walking (loading) or on their knees (broken), or a game with them. */
export type Stage = 'camp' | 'walk' | 'kneel' | Game;
const gameIn = (stage: Stage) => (typeof stage === 'string' ? null : stage);

/** What goes on from where it was when the theme changes. `start` is where on the road the game's distance counts from. `road` is where the road starts, and `past` how much longer the way has been than it looks, because the road repeats. */
export type World = { tick: number; stage: Stage; traveler: Traveler; start: number; road: number; past: number };
/** People start in the middle of what they're doing, not all in their first pose. */
export const newWorld = (): World => ({ tick: 37, stage: 'camp', traveler: { at: null, kneeling: 0 }, start: 0, road: 0, past: 0 });

/** Where the traveler sets out from. After a short wait the camp is close by from here. */
const START = -500;
/** Pixels per second. RUN is as fast as the game starts. */
const WALK = 20,
  RUN = 85;
/** How far behind the edge of the screen nobody sees them. */
const BEHIND = 15;
/** Where the traveler is in the window. In the game they leave room for what's coming. */
const MIDDLE = 0.5,
  LEFT = 0.24;
/** How long the camera takes to get somewhere else, in seconds. */
const GLIDE = 1.5;
/** The traveler walks one pixel per beat, and everything else moves on every second one. */
const BEAT = 0.05;

/** Draws the camp until `stop`. `still` is for people who ask for less motion: it only draws again when the stage changes, or during a game. */
export function playCamp(canvas: HTMLCanvasElement, camp: Camp, time: Time, still: boolean, world: World) {
  const scene = sceneFor(camp, time),
    dusk = time === 'dusk',
    cave = camp.place === 'cave',
    moon = MOONS[camp.place];
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d')!,
    back = new Image(),
    painter = createPainter(ctx, time, cave);
  // Everything random below comes from the camp's seed, in this order, so a camp always looks the same.
  const random = randomFrom(camp.seed ^ 77);
  const fog = camp.fog ? { ...fogLayers(HEIGHT, time, cave, random), glow: fogGlow(56, dusk ? 0.42 : 0.2) } : null;
  const drawFire = createFire(painter, random),
    lantern = dusk || cave ? fogGlow(20, dusk ? 0.3 : 0.16) : null,
    weather = createWeather(painter, camp, moon, scene.skyline, random);
  const looks = camp.people.map((p) => p.x - moon.x);
  let road: HTMLCanvasElement | null = null,
    moonSeen: Moon | undefined;

  /** How far the picture is from the camera's target, and how much of the way is left, from 1 to 0. */
  let glide = { from: 0, left: 0 },
    shift = 0;
  /** Which column of the canvas is at this part of the window. */
  const columnAt = (part: number) => {
    const { left, width } = canvas.getBoundingClientRect();
    return Math.round(((innerWidth * part - left) / width) * WIDTH);
  };
  /** How far right the camera should be. 0 is the camp. */
  const target = () => (world.stage === 'camp' || world.traveler.at === null ? 0 : Math.floor(world.traveler.at) - columnAt(gameIn(world.stage) ? LEFT : MIDDLE));
  const aim = () => {
    const { left } = glide;
    shift = target() + Math.round(glide.from * left * left * (3 - 2 * left));
  };

  /** Moves the pen to a place on the road. */
  const goTo = (x: number) => ctx.setTransform(1, 0, 0, 1, x - shift, 0);
  /** Repeats a strip of fog across the picture, `by` pixels along. */
  const drift = (strip: HTMLCanvasElement, by: number) => {
    const x = ((Math.round(by) % FOG_TILE) + FOG_TILE) % FOG_TILE;
    for (let at = x - FOG_TILE; at < WIDTH; at += FOG_TILE) ctx.drawImage(strip, at + shift, 0);
  };
  const drawProp = (t: number) => {
    painter.clear();
    PROPS[camp.prop.kind]!.draw({ box: painter.box, line: painter.line, shade: scale }, camp.prop.cloth, t);
    painter.place(PROP_X, FLOOR, 1, camp.season === 'winter' && !cave);
  };

  const draw = () => {
    if (!road) return;
    aim();
    const { tick, traveler, stage, past } = world,
      game = gameIn(stage),
      // The weather and the fog don't repeat with the road, or they'd jump.
      trip = shift + past;
    const alongTrip = (drawAll: (tick: number) => void) => {
      for (let x = Math.floor(trip / WIDTH) * WIDTH; x < trip + WIDTH; x += WIDTH) {
        goTo(x - past);
        drawAll(tick);
      }
      goTo(0);
    };
    goTo(0);
    for (let x = world.road + Math.floor((shift - world.road) / ROAD) * ROAD; x < JOIN; x += ROAD) ctx.drawImage(road, x, 0);
    ctx.drawImage(back, JOIN, 0, WIDTH - JOIN, HEIGHT, JOIN, 0, WIDTH - JOIN, HEIGHT);
    if (dusk && camp.eye) drawEye(painter.dot, moonSeen!, tick, looks, camp.seed);
    for (const f of camp.flyers[time]) drawFlyer(painter, f, tick);
    if (fog) {
      drift(fog.back, tick * 0.3 - trip);
      ctx.drawImage(fog.glow, FIRE - 56, 74);
    }
    drawProp(tick);
    for (const a of camp.animals) drawAnimal(painter, a, tick);
    for (const { kind, where } of game?.obstacles ?? []) drawObstacle(painter, kind, world.start + where, tick);
    drawTraveler(ctx, painter, camp.traveler, traveler, !!game || stage === 'camp', game, lantern, tick);
    for (const p of camp.people) drawPerson(painter, p, tick);
    drawFire(tick);
    if (cave) weather.flakesAt(tick);
    else {
      alongTrip(weather.flakesAt);
      // The road has its own bugs, up to where the camp's are.
      ctx.save();
      ctx.beginPath();
      ctx.rect(shift, 0, JOIN - shift, HEIGHT);
      ctx.clip();
      alongTrip(weather.bugsAt);
      ctx.restore();
    }
    weather.bugsAt(tick);
    weather.placesAt(tick);
    if (fog) drift(fog.front, -tick * 0.5 - trip);
  };

  /** The page is broken, or the game is over. */
  const isLost = () => world.stage === 'kneel' || !!gameIn(world.stage)?.over;
  let odd = false;
  const beat = () => {
    const { traveler, stage } = world;
    odd = !odd;
    if (odd) world.tick++;
    if (isLost()) traveler.kneeling++;
    if (traveler.at === null || stage !== 'walk') return;
    traveler.at++;
    if (traveler.at >= 0) {
      traveler.at -= ROAD;
      world.past += ROAD;
    }
  };
  /** Runs to the tent, never further behind than just off the screen, and walks into it. */
  const arrive = (seconds: number) => {
    const { traveler } = world;
    if (traveler.at === null) return;
    traveler.at = Math.max(traveler.at + seconds * (traveler.at < DOOR ? RUN : WALK), Math.min(DOOR, shift + columnAt(0) - BEHIND));
    if (traveler.at > DOOR + IN) traveler.at = null;
  };
  const run = (game: Game, seconds: number) => {
    game.advance(seconds);
    if (world.start + game.distance >= 0) {
      world.start -= ROAD;
      world.past += ROAD;
    }
    world.traveler.at = world.start + game.distance;
  };

  /** Every frame while the camera or the game is moving, or the traveler is running to the tent or going down on their knees, else every beat. */
  const isFast = () => {
    const game = gameIn(world.stage);
    return glide.left > 0 || (world.stage === 'camp' && world.traveler.at !== null) || (isLost() && !isDown(world.traveler)) || (!!game && (!game.over || game.height > 0));
  };
  let timer = 0,
    frame = 0,
    last = 0,
    spare = 0,
    seen = true;
  const next = () => {
    if (isFast()) frame = requestAnimationFrame(loop);
    else if (!still) timer = window.setTimeout(loop, (BEAT - spare) * 1000);
  };
  const loop = () => {
    const now = performance.now(),
      seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (seen && !document.hidden) {
      const game = gameIn(world.stage);
      let changed = isFast();
      if (game) run(game, seconds);
      if (world.stage === 'camp') arrive(seconds);
      glide.left = Math.max(0, glide.left - seconds / GLIDE);
      for (spare += seconds; spare >= BEAT; spare -= BEAT) {
        const walking = world.traveler.at !== null;
        beat();
        changed ||= odd || walking;
      }
      if (changed) draw();
    }
    next();
  };
  const restart = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    last = performance.now();
    draw();
    next();
  };

  const watch = new IntersectionObserver(([e]) => {
    seen = e!.isIntersecting;
  });
  watch.observe(canvas);
  back.onload = () => {
    road = createRoad(back);
    moonSeen = dusk && camp.eye ? visibleMoon(back, moon.x, moon.y, moon.r) : undefined;
    restart();
  };
  back.src = scene.image;

  return {
    show(stage: Stage) {
      if (stage === world.stage) return;
      const { traveler } = world,
        was = world.stage,
        game = gameIn(stage);
      world.stage = stage;
      if (stage !== 'kneel') traveler.kneeling = 0;
      // With less motion the camp stays where it is while a page loads.
      if (still && (stage === 'camp' || stage === 'walk')) traveler.at = null;
      else if (stage !== 'camp' && (was === 'camp' || traveler.at === null)) {
        traveler.at = START;
        world.road = 0;
      } else if (road && stage === 'camp') {
        // Everything on screen moves to where the camp is the nearest, and nothing looks different.
        const edge = shift + columnAt(1),
          { gap, start } = wayToCamp(edge),
          moved = JOIN - gap - edge;
        traveler.at! += moved;
        shift += moved;
        world.past -= moved;
        world.road = start;
        glide = { from: shift, left: 1 };
      } else if (road) glide = { from: shift - target(), left: still ? 0 : 1 };
      if (game) world.start = Math.floor(traveler.at!);
      if (road) restart();
    },
    stop() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      watch.disconnect();
      back.onload = null;
    },
  };
}
