import * as React from 'react';

// Default navigation icons, extracted from the former CategoryNav.svg
// sprite (row 0). Paint uses currentColor so the fill follows the
// --epr-category-icon-*-color variables.
// https://github.com/ealush/emoji-picker-react/issues/399

const COLUMNS: Record<string, number> = {
  smileys_people: 0,
  animals_nature: 1,
  food_drink: 2,
  travel_places: 3,
  activities: 4,
  objects: 5,
  symbols: 6,
  flags: 7,
  suggested: 8,
  custom: 9,
};

const SOLID = { fill: 'currentColor', stroke: 'none' } as const;
const ROUND = { strokeLinecap: 'round' } as const;

const dot = (cx: number, cy: number, rx = 0.7, ry = rx) => (
  <ellipse {...SOLID} cx={cx} cy={cy} rx={rx} ry={ry} />
);
const ring = (cx: number, cy: number, r: number, strokeWidth: number) => (
  <circle cx={cx} cy={cy} r={r} strokeWidth={strokeWidth} />
);

// Pure: compositions without CategoryNav must be able to drop the icons,
// and spreading shared paint into JSX would otherwise count as a side
// effect.
const SHAPES: Record<number, React.ReactNode> = /* @__PURE__ */ (() => ({
  0: (
    <>
      {ring(12.8, 8.33, 0.77, 0.85)}
      {ring(7.2, 8.33, 0.77, 0.85)}
      <path
        fill="currentColor"
        strokeWidth="0.1"
        d="M14.6,11.2c-.1-.1-.2-.2-.3-.2H5.7c-.1,0-.2,.1-.3,.2c-.1,.1-.1,.2,0,.4c.7,2,2.5,3.3,4.6,3.3s3.9-1.3,4.6-3.3C14.7,11.4,14.7,11.3,14.6,11.2zM10,14.1c-1.6,0-3-.9-3.7-2.2h7.3C13,13.2,11.6,14.1,10,14.1z"
      />
      {ring(10, 10, 6.6, 0.9)}
    </>
  ),
  1: (
    <>
      <path
        {...ROUND}
        d="M24.2,11V3.5c.1,.1,.8,.9,2.8,3.1c2.5-1.7,5.6-.7,6.9,0l2.4-3.1v7.1c0,1.2-.1,2.5-.9,3.4c-1,1.2-2.7,2.5-5.3,2.5c-2.9,0-4.5-1.5-5.3-2.9C24.2,12.9,24.2,11.9,24.2,11zM21.2,10l5.4,1.2M21.2,14.1l5.4-1.2M38.8,10l-5.4,1.2M38.8,14.1l-5.4-1.2M32.4,12.1l-.1,.2c-.4,1-1.8,1.1-2.3,.2"
      />
      <path
        {...SOLID}
        d="M29.5,12.4L29,11.7c-.2-.3,0-.6,.3-.6h1.4c.3,0,.5,.4,.3,.6l-.7,1l0,0c-.7,1.2-2.6,1.1-3.1-.3l-.1-.2c-.1-.2,0-.4,.2-.5s.4,0,.5,.2l.1,.2C28.3,12.7,29.1,12.9,29.5,12.4z"
      />
      {dot(27.6, 9.7)}
      {dot(32.4, 9.7)}
    </>
  ),
  2: (
    <>
      <path
        {...ROUND}
        d="M48.1,3.5h3.7c2.5,0,4.5,2,4.5,4.5c0,.5-.4,.9-.9,.9H44.5c-.5,0-.9-.4-.9-.9C43.6,5.5,45.6,3.5,48.1,3.5zM43.5,8.7c-.2,.1-.5,1.2,0,1.5c1.4,.9,8.5,.8,11.3,.6c.8-.1,1.6-.4,1.7-1.2c0-.3-.1-.6-.6-.9M43.5,10.6L43.3,11c-.2,.5,.2,1,.7,.9c.3-.1,.5,.1,.7,.3l.1,.2c.3,.5,1,.6,1.5,.2l0,0c.3-.2,.7-.3,1-.2l.8,.3c.4,.1,.8,.1,1.2,0l.5-.2c.4-.2,.9-.2,1.3,0l.5,.2c.4,.2,.8,.1,1.2-.1l.2-.1c.3-.2,.8-.1,1.1,.1l.2,.2c.3,.3,.8,.2,1-.2l.1-.2c.1-.2,0-.3,.2-.4c.5,0,1.2-.3,1.1-.7l-.4-1.1M43.5,12.1c-.1,.2-.3,.8,0,1.1c.3,.4,3,1.1,6.4,1.1c2.2,0,4.6-.3,6-.6c.5-.1,.9-.4,.8-.9c0-.2-.2-.5-.4-.7M43.5,13.3c0,.5,.6,2.4,1.3,2.6c1.8,.8,5.7,.7,8.1,.5c1.3-.1,2.5-.7,3.2-1.8c.3-.5,.5-1,.5-1.4"
      />
      {dot(51.6, 6.5, 0.3, 0.4)}
      {dot(53, 4.9, 0.3, 0.4)}
      {dot(53, 7.2, 0.3, 0.4)}
      {dot(54.3, 6.5, 0.3, 0.4)}
      {dot(50.9, 4.9, 0.3, 0.4)}
    </>
  ),
  3: (
    <>
      <path d="M64.1,13.4l2.3,0c.2,0,.4,.2,.4,.4v2.1c0,.2-.2,.4-.4,.4h-2.3c-.2,0-.4-.2-.4-.4v-2.1C63.7,13.6,63.8,13.4,64.1,13.4zM73.5,13.4h2.4c.2,0,.4,.2,.4,.4v2.1c0,.2-.2,.4-.4,.4h-2.4c-.2,0-.4-.2-.4-.4l0-2.1C73.1,13.6,73.3,13.4,73.5,13.4zM63.7,8.4h12.6v5H63.7V8.4zM65.5,3.6h8.9c1,0,1.9,.8,1.9,1.9v3.1H63.7V5.5C63.7,4.4,64.5,3.6,65.5,3.6z" />
      {dot(66.2, 10.9, 0.9)}
      {dot(73.8, 10.9, 0.9)}
    </>
  ),
  4: (
    <>
      <ellipse cx="90" cy="10" rx="6.4" ry="6.5" />
      <path d="M96.3,8.6c0,0,0,.1,0,.1c-.9,.1-2.9,.1-4.6-1.2c-1.1-.8-2-1.7-2.6-2.5c-.3-.4-.6-.8-.7-1.1c-.1-.1-.1-.2-.1-.2c.5-.1,1.2-.2,2-.2c1.2,0,2.5,.3,3.5,1.1c1,.8,1.7,1.8,2.1,2.8C96.1,7.9,96.2,8.3,96.3,8.6zM84,12.1c0,0,0-.1,0-.1c.9-.2,2.9-.4,4.7,.6c1.1,.6,1.9,1.5,2.4,2.3c.4,.5,.6,1,.7,1.3c-.4,.1-1,.2-1.7,.3c-1,0-2.1-.1-3.2-.8c-1.1-.6-1.9-1.6-2.4-2.5C84.2,12.8,84.1,12.4,84,12.1z" />
    </>
  ),
  5: (
    <>
      <path
        {...ROUND}
        d="M116.3,6.8l-1.4,2L114.1,8l-.6-.7l0,.9l-.1,8.2h-6.8l-.1-8.2l0-.9L105.9,8l-.8,.8l-1.4-2l2.6-2.9c.1-.1,.2-.1,.3-.1h1.3l.4,.7c.7,1.3,2.6,1.3,3.3-.1l.3-.6h1.2c.1,0,.2,0,.3,.1l.3-.3l-.3,.3L116.3,6.8zM110.1,7.7h2v.9c0,.4-.4,.7-1,.7c-.6,0-1-.3-1-.7L110.1,7.7L110.1,7.7z"
      />
    </>
  ),
  6: (
    <>
      <circle cx="124.6" cy="14.3" r="2.2" />
      <circle cx="135.4" cy="14.3" r="2.2" />
      <path d="M126.8,4.4v9.9M137.7,4.4v9.9M126.8,3.5h10.8v2.7h-10.8z" />
    </>
  ),
  7: (
    <>
      <path
        fill="currentColor"
        strokeWidth="0.25"
        d="M156,4.3c-.2-.1-.4-.1-.5,0c0,0-.2,.1-.9,.1c-.7,0-2.4-.1-3.8-.6c-.8-.3-1.7-.5-2.5-.5c-.2,0-.4,0-.5,0c-1.3,0-2.5,.3-3.6,1c-.2,.1-.2,.2-.2,.4v11.6c0,.3,.1,.5,.3,.5c.6,0,.5-.4,.5-.6v-5.7c.7-.3,3.2-1.1,5.8-.1c1.6,.6,3.5,.7,4.3,.7c.8,0,1.3-.3,1.3-.3c.2-.1,.3-.2,.3-.4V4.7C156.2,4.5,156.1,4.4,156,4.3zM155.6,10.2c-.1,0-.7,.1-1,.1c-.7,0-2.4-.1-3.8-.6c-2.5-1-5-.5-6.2-.1V4.7c.9-.5,2.2-.7,3.2-.7c.1,0,.3,0,.4,0c.7,0,1.5,.2,2.2,.4c1.6,.6,3.5,.7,4.3,.7c.2,0,.8,0,1-.1V10.2z"
      />
    </>
  ),
  8: (
    <>
      <path
        {...SOLID}
        d="M170.8,3.1L170.8,3.1c-.3,0-.5,0-.8,0c-2.1,0-4,1-5.3,2.5l-.1,0l-.1-.1l-1-1.2l-.3,3.4l3.4,.3l-1.1-1.3l-.1-.1l.1-.1c1.1-1.4,3-2.3,5-2.1l0,0c3.2,.3,5.5,3.1,5.2,6.3c-.3,3-3.1,5.3-6.1,5.1c-3.1-.2-5.4-2.9-5.3-6L163,9.5c-.2,3.8,2.6,7.1,6.3,7.4c3.9,.4,7.3-2.6,7.6-6.5C177.2,6.8,174.4,3.5,170.8,3.1zM170.3,7.4c0-.3-.3-.6-.6-.6S169,7.1,169,7.4v3.2c0,.2,.1,.3,.2,.4c.1,.1,.3,.2,.4,.2h2.4c.4,0,.6-.3,.6-.6s-.3-.6-.6-.6h-1.6h-.2V9.8L170.3,7.4L170.3,7.4z"
      />
    </>
  ),
  9: (
    <>
      <rect x="183.45" y="3.4" width="13.1" height="13.1" rx="2.7" />
      {dot(186, 8.9)}
      {dot(194, 6.7)}
      <path
        {...ROUND}
        d="M186,13.3l.4-.3c.4-.3,1-.3,1.5-.1l1,.4c.5,.2,1,.2,1.5-.1l.8-.5c.4-.3,1-.3,1.5-.1l1.8,.8"
      />
    </>
  ),
}))();

export function CategoryNavIcon({ category }: { category: string }) {
  const column = COLUMNS[category] ?? 0;
  return (
    <svg
      viewBox={`${column * 20} 0 20 20`}
      width="100%"
      height="100%"
      // Shared paint, inherited by every shape; filled shapes override.
      fill="none"
      stroke="currentColor"
      // Absolutely positioned over the button's padding box, matching the
      // geometry of the former background-image sprite. Percentage sizes
      // alone would resolve against the smaller content box (the button
      // reset carries padding), shrinking the glyph.
      style={{
        display: 'block',
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
      }}
      aria-hidden="true"
    >
      {SHAPES[column] ?? null}
    </svg>
  );
}
