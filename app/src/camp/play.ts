/**
 * The living camp: a still background (place, season, time of day) with everything that moves
 * drawn over it, 10 times a second, on a canvas of 960 x 160 pixels. While a page loads or is
 * broken, the camera is on the road to the camp instead, with the traveler.
 */
import { drawAnimal, drawFlyer, FLIGHT } from './animals.ts';
import { sceneFor } from './backgrounds.ts';
import { createFire } from './fire.ts';
import { FOG_TILE, fogGlow, fogLayers } from './fog.ts';
import type { Game } from './game.ts';
import { drawEye, visibleMoon, type Moon } from './moonEye.ts';
import { drawObstacle } from './obstacles.ts';
import { createPainter, FIRE, FLOOR, HEIGHT, randomFrom, scale, WIDTH, type Time } from './painter.ts';
import { drawPerson } from './people.ts';
import { PROPS, PROP_X } from './props.ts';
import { columnOf, createRoad, ROAD } from './road.ts';
import type { Camp } from './roll.ts';
import { DOOR, drawTraveler, IN, isDown, type Traveler } from './traveler.ts';
import { createWeather } from './weather.ts';

const MOONS = { cave: { x: 636, y: 89, r: 6 }, forest: { x: 576, y: 87, r: 9 }, mountain: { x: 555, y: 83, r: 9 } };

/** What's happening: the camp by itself, the traveler walking (loading) or on their knees (broken), or a game with them. */
export type Stage = 'camp' | 'walk' | 'kneel' | Game;
const gameIn = (stage: Stage) => (typeof stage === 'string' ? null : stage);

/** What goes on from where it was when the theme changes. */
export type World = {
  tick: number;
  stage: Stage;
  traveler: Traveler;
  /** Where on the road the game's distance counts from. */
  start: number;
  /** Where the road's scenery starts repeating from. */
  road: number;
  /** Where the camp's picture takes over from the road. Infinity while the camp is nowhere near. */
  joint: number;
  /** How much further everyone has come than where they are in the picture. */
  past: number;
};
/** People start in the middle of what they're doing, not all in their first pose. */
export const newWorld = (): World => ({ tick: 37, stage: 'camp', traveler: { at: null, kneeling: 0, pace: 0 }, start: 0, road: 0, joint: 0, past: 0 });

/** How far along the road the edge of the screen is at first. With a short wait, the camp is the closest from here. */
const START = 150;
/** Pixels per second. */
const WALK = 20;
/** How many pixels each drawing of the legs lasts: on the way, coming into the camp, and in the game. */
const STRIDES = { walk: 4, camp: 6, game: 8 };
/** The traveler gets to the tent this long after the camera, in seconds. */
const LATER = 0.5;
/** Where the traveler is in the window. In the game they leave room for what's coming. */
const MIDDLE = 0.5,
  LEFT = 0.24;
/** The camera's top speed, in screens per second. */
const PAN = 0.4;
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
  let glide = { from: 0, left: 0, seconds: 1 },
    shift = 0;
  /** Which column of the canvas is at this part of the window. */
  const columnAt = (part: number) => {
    const { left, width } = canvas.getBoundingClientRect();
    return Math.round(((innerWidth * part - left) / width) * WIDTH);
  };
  /** Moves the camera smoothly from `from` pixels away. It's the fastest halfway, at 1.5 times its average. */
  const pan = (from: number) => {
    glide = { from, left: still ? 0 : 1, seconds: Math.max(0.1, (1.5 * Math.abs(from)) / (PAN * (columnAt(1) - columnAt(0)))) };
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
    const { tick, traveler, stage, joint, past } = world,
      atCamp = joint < Infinity,
      game = gameIn(stage),
      // The weather and the fog don't repeat with the road, or they'd jump.
      trip = shift + past;
    /** Draws something that repeats every `length` pixels of the trip. */
    const alongTrip = (drawAll: (tick: number) => void, length = WIDTH) => {
      for (let x = Math.floor(trip / length) * length; x < trip + WIDTH + 200; x += length) {
        goTo(x - past);
        drawAll(tick);
      }
      goTo(0);
    };
    goTo(0);
    const roadEnd = Math.min(joint, shift + WIDTH);
    for (let x = world.road + Math.floor((shift - world.road) / ROAD) * ROAD; x < roadEnd; x += ROAD) ctx.drawImage(road, x, 0);
    if (atCamp) {
      ctx.drawImage(back, joint, 0, WIDTH - joint, HEIGHT, joint, 0, WIDTH - joint, HEIGHT);
      if (dusk && camp.eye) drawEye(painter.dot, moonSeen!, tick, looks, camp.seed);
    }
    alongTrip(() => camp.flyers[time].forEach((f) => drawFlyer(painter, f, tick)), FLIGHT);
    if (fog) drift(fog.back, tick * 0.3 - trip);
    if (atCamp) {
      if (fog) ctx.drawImage(fog.glow, FIRE - 56, 74);
      drawProp(tick);
      // An animal further left would show up out of nowhere, so it isn't there this time.
      for (const a of camp.animals) if (!joint || a.x - 15 >= joint) drawAnimal(painter, a, tick);
    }
    for (const { kind, where } of game?.obstacles ?? []) drawObstacle(painter, kind, world.start + where, tick);
    drawTraveler(ctx, painter, camp.traveler, traveler, STRIDES[game ? 'game' : stage === 'camp' ? 'camp' : 'walk'], game, lantern, tick);
    if (atCamp) {
      for (const p of camp.people) drawPerson(painter, p, tick);
      drawFire(tick);
    }
    if (!cave) {
      alongTrip(weather.flakesAt);
      // The road has its own bugs, up to where the camp's are.
      ctx.save();
      ctx.beginPath();
      ctx.rect(shift, 0, roadEnd - shift, HEIGHT);
      ctx.clip();
      alongTrip(weather.bugsAt);
      ctx.restore();
    }
    if (atCamp) {
      if (cave) weather.flakesAt(tick);
      weather.bugsAt(tick);
      weather.placesAt(tick);
    }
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
    if (traveler.at !== null && stage === 'walk') traveler.at += WALK * BEAT;
  };
  /** Hurries to the tent and walks into it. */
  const arrive = (seconds: number) => {
    const { traveler } = world;
    if (traveler.at === null) return;
    traveler.at += seconds * (traveler.at < DOOR ? traveler.pace : WALK);
    if (traveler.at > DOOR + IN) traveler.at = null;
  };
  const run = (game: Game, seconds: number) => {
    game.advance(seconds);
    world.traveler.at = world.start + game.distance;
  };

  /** Every frame while the camera or the game is moving, or the traveler is hurrying to the tent or going down on their knees, else every beat. */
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
      glide.left = Math.max(0, glide.left - seconds / glide.seconds);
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
      const calm = still && (stage === 'camp' || stage === 'walk');
      if (calm || (stage === 'camp' && (!road || traveler.at === null))) {
        traveler.at = null;
        world.joint = 0;
      } else if (stage === 'camp') {
        // The camp starts right past the edge of the screen. Everything on it moves to where that is in the picture.
        const edge = shift + columnAt(1),
          joint = columnOf(edge - world.road),
          moved = joint - edge;
        traveler.at! += moved;
        world.past -= moved;
        world.road += moved;
        world.joint = joint;
        pan(shift + moved);
        traveler.pace = (DOOR - traveler.at!) / (glide.seconds + LATER);
      } else if (was === 'camp' || traveler.at === null) {
        traveler.at = START - columnAt(1) + columnAt(MIDDLE);
        world.road = 0;
        world.joint = Infinity;
        glide.left = 0;
      } else if (road) pan(shift - target());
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
