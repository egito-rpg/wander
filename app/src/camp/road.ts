/**
 * The road that leads to the camp. It's the stretch of the picture just before the tent, with
 * nobody in it, mirrored back and forth, so it looks the same every ROAD pixels. The camp can
 * start anywhere on it: the picture goes on from the column that's there.
 */
import { HEIGHT } from './painter.ts';

const FIRST = 216,
  LENGTH = 200;
export const ROAD = LENGTH * 2;

/** Which column of the picture is this far along the road. */
export function columnOf(x: number) {
  const at = ((x % ROAD) + ROAD) % ROAD;
  return FIRST + (at < LENGTH ? at : ROAD - 1 - at);
}

export function createRoad(picture: HTMLImageElement) {
  const strip = document.createElement('canvas');
  strip.width = ROAD;
  strip.height = HEIGHT;
  const ctx = strip.getContext('2d')!;
  const stretch = () => ctx.drawImage(picture, FIRST, 0, LENGTH, HEIGHT, 0, 0, LENGTH, HEIGHT);
  stretch();
  ctx.translate(ROAD, 0);
  ctx.scale(-1, 1);
  stretch();
  return strip;
}
