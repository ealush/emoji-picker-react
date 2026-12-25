/** GitHub Pages serves the site from this subpath (next.config.js). */
export const BASE = '/emoji-picker-react';
export const SITE_URL = `https://ealush.com${BASE}/`;
export const REPO = 'https://github.com/ealush/emoji-picker-react';

export const designPath = (id: string) => `/designs/${id}/`;
export const designUrl = (id: string) => `${SITE_URL}designs/${id}/`;
