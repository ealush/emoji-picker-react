// The team's own emoji, drawn inline: no image host, no network.
import type { CustomEmoji } from 'emoji-picker-react/primitives';

function badge(label: string, background: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="16" fill="${background}"/><text x="32" y="40" font-family="sans-serif" font-size="${label.length > 3 ? 17 : 22}" font-weight="700" fill="#fff" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const TEAM_EMOJIS: CustomEmoji[] = [
  {
    id: 'shipit',
    names: ['shipit', 'ship it'],
    imgUrl: badge('SHIP', '#2563eb'),
  },
  {
    id: 'lgtm',
    names: ['lgtm', 'looks good to me'],
    imgUrl: badge('LGTM', '#15803d'),
  },
  {
    id: 'wip',
    names: ['wip', 'work in progress'],
    imgUrl: badge('WIP', '#b45309'),
  },
  {
    id: 'ack',
    names: ['ack', 'acknowledged'],
    imgUrl: badge('ACK', '#0e7490'),
  },
];
