/**
 * The living camp: a still background (place, season, time of day) with everything that moves
 * drawn over it, 10 times a second, on a canvas of 960 x 160 pixels.
 */
import { drawAnimal, drawFlyer } from './animals.ts';
import { sceneFor } from './backgrounds.ts';
import { createFire } from './fire.ts';
import { FOG_TILE, fogGlow, fogLayers } from './fog.ts';
import { drawEye, visibleMoon, type Moon } from './moonEye.ts';
import { createPainter, FIRE, FLOOR, HEIGHT, randomFrom, scale, WIDTH, type Time } from './painter.ts';
import { drawPerson } from './people.ts';
import { PROPS, PROP_X } from './props.ts';
import type { Camp } from './roll.ts';
import { aim, TENT, type Traveler } from './traveler.ts';
import { createWeather } from './weather.ts';

const MOONS = { cave: { x: 636, y: 89, r: 6 }, forest: { x: 576, y: 87, r: 9 }, mountain: { x: 555, y: 83, r: 9 } };

/** Draws the camp until the returned function is called. `still` draws one frame, for people who ask for less motion. `clock` belongs to the camp and goes on from where it was. */
export function playCamp(canvas: HTMLCanvasElement, camp: Camp, time: Time, still: boolean, clock: { tick: number; traveler: Traveler }): () => void {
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
    drawWeather = createWeather(painter, camp, moon, scene.skyline, random);
  const looks = camp.people.map((p) => p.x - moon.x);
  let moonSeen: Moon | undefined;
  /** Repeats a strip of fog across the picture, `by` pixels along. */
  const drift = (strip: HTMLCanvasElement, by: number) => {
    const x = ((Math.round(by) % FOG_TILE) + FOG_TILE) % FOG_TILE;
    for (let at = x - FOG_TILE; at < WIDTH; at += FOG_TILE) ctx.drawImage(strip, at, 0);
  };
  const drawProp = (t: number) => {
    painter.clear();
    PROPS[camp.prop.kind]!.draw({ box: painter.box, line: painter.line, shade: scale }, camp.prop.cloth, t);
    painter.place(PROP_X, FLOOR, 1, camp.season === 'winter' && !cave);
  };

  const drawTraveler = (x: number, t: number) => {
    if (lantern) ctx.drawImage(lantern, x - 13, FLOOR - 27);
    drawPerson(painter, { ...camp.traveler, x }, t);
  };

  let timer = 0,
    seen = true,
    beat = false;
  const draw = () => {
    const { tick, traveler } = clock;
    ctx.drawImage(back, 0, 0);
    if (dusk && camp.eye) drawEye(painter.dot, (moonSeen ??= visibleMoon(back, moon.x, moon.y, moon.r)), tick, looks, camp.seed);
    for (const f of camp.flyers[time]) drawFlyer(painter, f, tick);
    if (fog) {
      drift(fog.back, tick * 0.3);
      ctx.drawImage(fog.glow, FIRE - 56, 74);
    }
    drawProp(tick);
    for (const a of camp.animals) drawAnimal(painter, a, tick);
    if (traveler.x !== null) drawTraveler(traveler.x, tick);
    for (const p of camp.people) drawPerson(painter, p, tick);
    drawFire(tick);
    drawWeather(tick);
    if (fog) drift(fog.front, -tick * 0.5);
  };
  const watch = new IntersectionObserver(([e]) => {
    seen = e!.isIntersecting;
  });
  watch.observe(canvas);
  back.onload = () => {
    draw();
    if (!still)
      timer = window.setInterval(() => {
        if (!seen || document.hidden) return;
        // Everything moves on every second beat, and the traveler on every one, since the whole picture moves with them.
        beat = !beat;
        const { traveler } = clock,
          walking = traveler.x !== null && traveler.x < TENT;
        if (beat) clock.tick++;
        else if (!walking) return;
        if (walking) {
          traveler.x!++;
          aim(canvas, traveler);
        }
        draw();
      }, 50);
  };
  back.src = scene.image;
  return () => {
    clearInterval(timer);
    watch.disconnect();
    back.onload = null;
  };
}
