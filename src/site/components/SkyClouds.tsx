/**
 * The hero's sky: soft clouds drawn from flat shapes (no photo, no gradients). Each cloud is a row
 * of overlapping circles on a flat base, in white at a few strengths, so the light blue shows
 * through the far ones.
 */
const CLOUDS: { x: number; y: number; s: number; o: number }[] = [
  { x: 6, y: 14, s: 1.25, o: 0.9 },
  { x: 74, y: 9, s: 1.0, o: 0.75 },
  { x: 88, y: 34, s: 1.4, o: 0.6 },
  { x: -4, y: 46, s: 1.6, o: 0.55 },
  { x: 42, y: 4, s: 0.7, o: 0.5 },
  { x: 60, y: 58, s: 1.8, o: 0.4 },
  { x: 18, y: 70, s: 2.1, o: 0.45 },
];

function Cloud({ x, y, s, o }: { x: number; y: number; s: number; o: number }) {
  // one cloud, 200 × 70 units, scaled and placed in percent of the sky
  return (
    <g transform={`translate(${x * 14.4} ${y * 7.2}) scale(${s})`} opacity={o}>
      <circle cx="46" cy="44" r="26" />
      <circle cx="82" cy="30" r="32" />
      <circle cx="122" cy="36" r="28" />
      <circle cx="154" cy="48" r="20" />
      <rect x="20" y="44" width="156" height="26" rx="13" />
    </g>
  );
}

export function SkyClouds() {
  return (
    <svg className="cs-clouds" viewBox="0 0 1440 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="#ffffff">
      {CLOUDS.map((c, i) => (
        <Cloud key={i} {...c} />
      ))}
    </svg>
  );
}
