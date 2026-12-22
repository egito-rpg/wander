/** The 24 backgrounds, one per place, season and time of day, with the colors the page continues them with. */
import type { Time } from './painter.ts';
import type { Camp } from './roll.ts';
import skylines from './skylines.json' with { type: 'json' };

const images = import.meta.glob<string>('./backgrounds/*.png', { eager: true, query: '?url', import: 'default' });

/** Each background's ground (its bottom row) and sky (its top row). */
const COLORS: Record<string, [ground: string, sky: string]> = {
  'cave-autumn-day': ['#736e77', '#4c4954'],
  'cave-autumn-dusk': ['#2a2549', '#130b18'],
  'cave-spring-day': ['#736e77', '#4c4954'],
  'cave-spring-dusk': ['#2a2549', '#130b18'],
  'cave-summer-day': ['#736e77', '#4c4954'],
  'cave-summer-dusk': ['#2a2549', '#130b18'],
  'cave-winter-day': ['#736e77', '#4c4954'],
  'cave-winter-dusk': ['#2a2549', '#130b18'],
  'forest-autumn-day': ['#c3a176', '#cfb180'],
  'forest-autumn-dusk': ['#3c2f32', '#3e2438'],
  'forest-spring-day': ['#a2ad82', '#d5aab9'],
  'forest-spring-dusk': ['#282e2f', '#543a57'],
  'forest-summer-day': ['#9aa075', '#7e9a70'],
  'forest-summer-dusk': ['#2e2c31', '#1d273b'],
  'forest-winter-day': ['#cacdd1', '#9baec7'],
  'forest-winter-dusk': ['#6d6c98', '#1c1a30'],
  'mountain-autumn-day': ['#c3a176', '#93a8c4'],
  'mountain-autumn-dusk': ['#3c2f32', '#1c1a30'],
  'mountain-spring-day': ['#a2ad82', '#8daacd'],
  'mountain-spring-dusk': ['#282e2f', '#1c1a30'],
  'mountain-summer-day': ['#9aa075', '#8daacd'],
  'mountain-summer-dusk': ['#2e2c31', '#1c1a30'],
  'mountain-winter-day': ['#cacdd1', '#9baec7'],
  'mountain-winter-dusk': ['#6d6c98', '#1c1a30'],
};

export function sceneFor(camp: Pick<Camp, 'place' | 'season'>, time: Time) {
  const name = `${camp.place}-${camp.season}-${time}`,
    [ground, sky] = COLORS[name]!,
    skyline = (skylines as Record<string, string>)[name];
  return { image: images[`./backgrounds/${name}.png`]!, ground, sky, skyline: skyline && atob(skyline) };
}
