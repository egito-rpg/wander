import { expect, test } from 'vitest';
import { newGame, OBSTACLES, type Game } from './game.ts';
import { randomFrom } from './painter.ts';

const FRAME = 1 / 60;
/** Plays until it's over or `score` is reached, calling `play` before each frame. */
function playTo(game: Game, score: number, play: (game: Game) => void) {
  while (!game.over && game.score < score) {
    play(game);
    game.advance(FRAME);
  }
  return game;
}
/** Jumps over what comes at the last good moment. What flies is higher, so the jump starts earlier, unless `ducks`. */
const careful = (ducks: boolean) => (game: Game) => {
  const ahead = game.obstacles.find((o) => o.where + OBSTACLES[o.kind].half + 4 > game.distance);
  const flies = !!ahead && OBSTACLES[ahead.kind].bottom > 0;
  const near = !!ahead && ahead.where - OBSTACLES[ahead.kind].half - game.distance < game.speed * (flies ? 0.2 : 0.12) + 4;
  game.duck(ducks && near && flies);
  if (near && !game.ducking && game.height === 0) game.press();
};

test('running into the first obstacle ends the game', () => {
  const game = playTo(newGame(randomFrom(1)), 1000, () => {});
  expect(game.over).toBe(true);
  expect(game.score).toBeLessThan(30);
});

test.each([['jumping and ducking', true], ['only jumping, as on a phone', false]])('every road can be run up to full speed by %s', (_, ducks) => {
  for (let seed = 0; seed < 40; seed++) {
    const game = playTo(newGame(randomFrom(seed)), 2500, careful(ducks));
    expect([seed, game.score, game.over]).toEqual([seed, 2500, false]);
  }
});

test('letting go early makes a shorter jump', () => {
  const peak = (hold: number) => {
    const game = newGame(randomFrom(1));
    let top = 0;
    game.press();
    for (let time = 0; time < 1; time += FRAME) {
      if (time >= hold) game.release();
      game.advance(FRAME);
      top = Math.max(top, game.height);
    }
    return top;
  };
  expect(peak(0.05)).toBeLessThan(peak(1) - 8);
  // Even the shortest one clears the tallest thing on the ground.
  expect(peak(0.05)).toBeGreaterThan(OBSTACLES.crate.top);
});

test('a listener hears about the score and the end', () => {
  const game = newGame(randomFrom(1)), scores: number[] = [];
  const stop = game.subscribe(() => scores.push(game.score));
  playTo(game, 1000, () => {});
  stop();
  expect(scores.slice(0, 3)).toEqual([1, 2, 3]);
  expect(game.over).toBe(true);
});
