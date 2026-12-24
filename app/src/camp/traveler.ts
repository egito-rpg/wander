/**
 * Someone who walks to the camp while a page loads. They start far to the left and the camera
 * goes with them. Once the page is ready the camera goes ahead to the camp, and they get there later.
 */

/** Where they set out from, and where they stop: in front of the tent. */
const START = 170;
export const TENT = 492;

/** `x` is null until the first load. */
export type Traveler = { x: number | null; followed: boolean };

/** Points the camera at the traveler, or back at the camp. Camp.module.css moves it. */
export function aim(canvas: HTMLCanvasElement, { x, followed }: Traveler) {
  canvas.toggleAttribute('data-following', followed);
  canvas.style.setProperty('--camp-traveler', String(x));
}

export function setOut(canvas: HTMLCanvasElement, traveler: Traveler) {
  traveler.x = START;
  traveler.followed = true;
  aim(canvas, traveler);
}

export function leaveBehind(canvas: HTMLCanvasElement, traveler: Traveler) {
  traveler.followed = false;
  aim(canvas, traveler);
}
