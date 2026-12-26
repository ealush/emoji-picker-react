import type { Query } from './match';

// Emojis the checker searches for besides the rocket the prompts mention. Two
// are drawn at random for each run, so an app cannot hard-code the answers. Each
// word matches at most eight emojis by name or keyword, so it is among eight
// suggestions in any order.
const POOL = {
  pizza: '🍕',
  guitar: '🎸',
  banana: '🍌',
  cactus: '🌵',
  penguin: '🐧',
  balloon: '🎈',
  avocado: '🥑',
  trophy: '🏆',
  octopus: '🐙',
  mushroom: '🍄',
  rainbow: '🌈',
  crown: '👑',
  butterfly: '🦋',
  pineapple: '🍍',
  violin: '🎻',
  kangaroo: '🦘',
  volcano: '🌋',
  compass: '🧭',
  lobster: '🦞',
  broccoli: '🥦',
  telescope: '🔭',
  ambulance: '🚑',
  strawberry: '🍓',
  elephant: '🐘',
  hamburger: '🍔',
  bicycle: '🚲',
};

export const ROCKET: Query = { name: 'rocket', emoji: '🚀' };
export const NONSENSE = 'zzqqxv';

export function draw(): [Query, Query] {
  const pool = Object.entries(POOL).map(([name, emoji]) => ({ name, emoji }));
  const take = () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
  return [take(), take()];
}
