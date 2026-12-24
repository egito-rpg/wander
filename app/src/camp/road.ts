/**
 * The road that leads to the camp. The picture's left end has no tent or fire in it, so it goes
 * on to the left of the picture, mirrored back and forth, and looks the same every ROAD pixels.
 */
import { HEIGHT } from './painter.ts';

const END = 440;
export const ROAD = END * 2;

/** Where the picture takes over from the road when the camera goes to the camp. Everything at the camp is to the right of it. */
export const JOIN = 280;

const wrap = (x: number) => ((x % ROAD) + ROAD) % ROAD;

/**
 * The camp can start wherever the road looks like the picture at JOIN, which it does twice each time it
 * repeats, once of them mirrored. Finds how far that is past the `edge` of what's on screen, and where
 * the road has to start so it leads there.
 */
export function wayToCamp(edge: number) {
  const straight = wrap(JOIN - edge),
    mirrored = wrap(-JOIN - edge);
  return mirrored < straight ? { gap: mirrored, start: 2 * JOIN - ROAD } : { gap: straight, start: 0 };
}

export function createRoad(picture: HTMLImageElement) {
  const strip = document.createElement('canvas');
  strip.width = ROAD;
  strip.height = HEIGHT;
  const ctx = strip.getContext('2d')!;
  ctx.drawImage(picture, 0, 0);
  ctx.clearRect(END, 0, END, HEIGHT);
  ctx.translate(ROAD, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(picture, 0, 0, END, HEIGHT, 0, 0, END, HEIGHT);
  return strip;
}
