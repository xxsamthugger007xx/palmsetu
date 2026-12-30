import { PLANET_ABBR, SIGNS } from '@/lib/calculators';

// North Indian (diamond) chart. Houses are fixed; signs rotate with the
// Ascendant. Each house shows its sign number (Aries = 1) and its planets.
const CENTERS: [number, number][] = [
  [200, 105], [100, 42], [42, 100], [105, 200], [42, 300], [100, 358],
  [200, 295], [300, 358], [358, 300], [295, 200], [358, 100], [300, 42],
];

export function KundliChart({
  ascendant,
  placements,
  title,
}: {
  ascendant: string;
  placements: { planet: string; house: number }[];
  title: string;
}) {
  const ascIdx = SIGNS.indexOf(ascendant);
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={title} className="h-auto w-full max-w-[420px]">
      <rect x="1" y="1" width="398" height="398" rx="6" fill="rgba(17,23,41,0.9)" stroke="rgba(166,160,255,0.45)" />
      <g stroke="rgba(166,160,255,0.35)" strokeWidth="1">
        <line x1="1" y1="1" x2="399" y2="399" />
        <line x1="399" y1="1" x2="1" y2="399" />
        <polygon points="200,1 399,200 200,399 1,200" fill="none" />
      </g>
      {CENTERS.map(([x, y], i) => {
        const house = i + 1;
        const signNo = ((ascIdx + i) % 12) + 1;
        const planets = placements.filter((p) => p.house === house).map((p) => PLANET_ABBR[p.planet] ?? p.planet);
        const small = house !== 1 && house !== 4 && house !== 7 && house !== 10;
        return (
          <g key={house}>
            <text x={x} y={y - (planets.length ? 14 : 0)} textAnchor="middle" fontSize="12" fill="rgba(242,190,92,0.8)">
              {signNo}
            </text>
            {planets.length ? (
              <text x={x} y={y + 6} textAnchor="middle" fontSize={small ? 12 : 14} fill="#F4F5FB" fontWeight={500}>
                {planets.slice(0, small ? 3 : 4).join(' ')}
              </text>
            ) : null}
            {planets.length > (small ? 3 : 4) ? (
              <text x={x} y={y + 22} textAnchor="middle" fontSize={small ? 12 : 14} fill="#F4F5FB" fontWeight={500}>
                {planets.slice(small ? 3 : 4).join(' ')}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
