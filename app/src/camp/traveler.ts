/**
 * Someone who walks to the camp while a page loads. The road there repeats for as long as they
 * need it (road.ts). Once the page is ready the camp is just ahead, and they hurry there
 * with the camera, go into the tent and are gone. If the page breaks they kneel, and can be played
 * with (game.ts).
 */
import type { Game } from './game.ts';
import { FLOOR, type Painter } from './painter.ts';
import { drawFromBehind, drawPerson, stepAt } from './people.ts';
import type { Person } from './roll.ts';

/** The tent's entrance. */
export const DOOR = 484;
/** How many steps they take to turn around at the entrance, and to be all the way in. */
const TURN = 6;
export const IN = 30;
/** The top of the tent's opening, which gets wider toward the ground. */
const OPENING = 116;
/** How long they stand there before kneeling, in twentieths of a second. */
const STUNNED = 6;

/** `at` is where they are on the road, and null when nobody is walking. It goes on past DOOR, into the tent. `kneeling` counts since things went wrong. `pace` is how fast they come into the camp. */
export type Traveler = { at: number | null; kneeling: number; pace: number };
export const isDown = ({ kneeling }: Traveler) => kneeling > STUNNED;

/** `stride` is how many pixels each drawing of the legs lasts. `lantern` is its light, 40 pixels wide, if it's dark enough to show. */
export function drawTraveler(ctx: CanvasRenderingContext2D, painter: Painter, person: Person, traveler: Traveler, stride: number, game: Game | null, lantern: HTMLCanvasElement | null, tick: number) {
  const { at, kneeling } = traveler;
  if (at === null) return;
  const x = Math.floor(at),
    inside = x - DOOR;
  if (inside <= 0) {
    const down = isDown(traveler),
      up = Math.round(game?.height ?? 0),
      ducks = !!game && !game.over && game.ducking && !up;
    if (lantern) ctx.drawImage(lantern, x - (down ? 10 : 13), FLOOR - (down ? 23 : 27) - up);
    drawPerson(painter, { ...person, x }, tick, {
      step: up ? 1 : kneeling ? 0 : stepAt(x / stride),
      up,
      body: down ? 'kneels' : ducks ? 'ducks' : 'stands',
    });
    return;
  }
  ctx.save();
  if (inside > TURN) {
    // Only the opening shows them now, and the dark behind it shows more and more through them.
    ctx.beginPath();
    for (let y = OPENING; y < FLOOR; y++) {
      const half = 1 + Math.floor((y - OPENING) / 3);
      ctx.rect(DOOR - half, y, half * 2, 1);
    }
    ctx.clip();
    ctx.globalAlpha = 1 - Math.floor(((inside - TURN) / (IN - TURN)) * 6) / 6;
  }
  if (lantern) ctx.drawImage(lantern, DOOR - 20, FLOOR - 29);
  drawFromBehind(painter, person, DOOR, FLOOR - Math.floor(Math.max(0, inside - TURN) / 6), inside > TURN ? 1 + (Math.floor(inside / 4) % 2) : 0);
  ctx.restore();
}
