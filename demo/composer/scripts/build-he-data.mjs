// The package has no Hebrew dataset. This writes the Hebrew half of one:
// category order, ids, popularity and the Hebrew names and keywords from
// Unicode CLDR (Unicode-3.0 license). No English names: the app already has
// them in its bundle and merges the two at runtime (src/locale.ts).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (id) => JSON.parse(readFileSync(require.resolve(id), 'utf8'));

const english = read('emoji-picker-react/dist/data/emojis-en.json');
const hebrew = {
  ...read('cldr-annotations-full/annotations/he/annotations.json').annotations
    .annotations,
  ...read(
    'cldr-annotations-derived-full/annotationsDerived/he/annotations.json',
  ).annotationsDerived.annotations,
};

const strip = (text) => text.replace(/\ufe0f/g, '');
const byEmoji = new Map(
  Object.entries(hebrew).map(([emoji, entry]) => [strip(emoji), entry]),
);
const character = (unified) =>
  String.fromCodePoint(...unified.split('-').map((hex) => parseInt(hex, 16)));

const categoryNames = {
  suggested: 'בשימוש לאחרונה',
  suggested_recent: 'בשימוש לאחרונה',
  custom: 'אימוג׳י מותאמים',
  smileys_people: 'סמיילים ואנשים',
  animals_nature: 'חיות וטבע',
  food_drink: 'אוכל ושתייה',
  travel_places: 'טיולים ומקומות',
  activities: 'פעילויות',
  objects: 'חפצים',
  symbols: 'סמלים',
  flags: 'דגלים',
};

let total = 0;
let translated = 0;
// Each emoji is [unified, Hebrew names (display name last), popularity?].
const emojis = Object.fromEntries(
  Object.entries(english.emojis).map(([category, list]) => [
    category,
    list.map((emoji) => {
      total += 1;
      const entry = byEmoji.get(strip(character(emoji.u)));
      const name = entry?.tts[0];
      const names = name
        ? [...(entry.default ?? []).filter((word) => word !== name), name]
        : [];
      if (name) translated += 1;
      return emoji.p === undefined
        ? [emoji.u, names]
        : [emoji.u, names, emoji.p];
    }),
  ]),
);
const categories = Object.fromEntries(
  Object.entries(english.categories).map(([key, value]) => [
    key,
    { ...value, name: categoryNames[key] ?? value.name },
  ]),
);

mkdirSync(new URL('../public/', import.meta.url), { recursive: true });
writeFileSync(
  new URL('../public/emojis-he.json', import.meta.url),
  JSON.stringify({ categories, emojis }),
);
console.log(
  `emojis-he.json: Hebrew names for ${translated} of ${total} emojis`,
);
