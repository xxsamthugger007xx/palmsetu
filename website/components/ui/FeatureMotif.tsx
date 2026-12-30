import type { FeatureKey } from '@/lib/content';

// One quiet line-art motif per tradition, drawn in that tradition's tint.
// Decorative only.
export function FeatureMotif({ k, tint, className = '' }: { k: FeatureKey; tint: string; className?: string }) {
  const s = { stroke: tint, strokeOpacity: 0.32, strokeWidth: 1, fill: 'none', strokeLinecap: 'round' as const };
  const dot = { fill: tint, fillOpacity: 0.6 };
  const motifs: Record<FeatureKey, React.ReactNode> = {
    palm: (
      <>
        <path {...s} d="M20 60 C 70 40, 130 46, 190 80" />
        <path {...s} d="M16 100 C 64 84, 116 92, 170 126" />
        <path {...s} d="M70 20 C 48 76, 52 140, 98 196" />
        <path {...s} strokeOpacity={0.18} d="M132 196 C 128 146, 132 104, 150 52" />
        <circle cx="98" cy="90" r="2.2" {...dot} />
        <circle cx="150" cy="52" r="2.2" {...dot} />
      </>
    ),
    tarot: (
      <>
        <rect {...s} x="62" y="40" width="56" height="88" rx="6" transform="rotate(-14 90 84)" />
        <rect {...s} x="96" y="34" width="56" height="88" rx="6" />
        <rect {...s} x="130" y="40" width="56" height="88" rx="6" transform="rotate(14 158 84)" />
        <path {...s} strokeOpacity={0.5} d="M124 66l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
      </>
    ),
    astrology: (
      <>
        <circle {...s} cx="130" cy="80" r="64" />
        <circle {...s} strokeOpacity={0.2} cx="130" cy="80" r="40" strokeDasharray="2 5" />
        <path {...s} strokeOpacity={0.2} d="M66 80h128M130 16v128" />
        <path {...s} d="M86 120 L112 92 L146 100 L170 54" />
        <circle cx="86" cy="120" r="2.2" {...dot} />
        <circle cx="112" cy="92" r="2.2" {...dot} />
        <circle cx="146" cy="100" r="2.2" {...dot} />
        <circle cx="170" cy="54" r="2.2" {...dot} />
      </>
    ),
    relationship: (
      <>
        <circle {...s} cx="104" cy="80" r="46" />
        <circle {...s} cx="152" cy="80" r="46" />
        <path {...s} strokeOpacity={0.5} d="M128 42 C 140 62, 140 98, 128 118 C 116 98, 116 62, 128 42z" />
      </>
    ),
    companion: (
      <>
        <rect {...s} x="70" y="34" width="104" height="44" rx="14" />
        <rect {...s} strokeOpacity={0.2} x="100" y="90" width="92" height="40" rx="14" />
        <path {...s} d="M88 56h52M88 64h32" strokeOpacity={0.4} />
        <circle cx="122" cy="110" r="2" {...dot} />
        <circle cx="134" cy="110" r="2" {...dot} />
        <circle cx="146" cy="110" r="2" {...dot} />
      </>
    ),
    numerology: (
      <>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n, i) => (
          <text
            key={n}
            x={96 + (i % 3) * 34}
            y={48 + Math.floor(i / 3) * 38}
            fill={tint}
            fillOpacity={n === 7 ? 0.75 : 0.22}
            fontSize="22"
            fontFamily="var(--font-fraunces), Georgia, serif"
            textAnchor="middle"
          >
            {n}
          </text>
        ))}
        <circle {...s} strokeOpacity={0.5} cx="96" cy="117" r="16" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 200 160" className={className} aria-hidden="true">
      {motifs[k]}
    </svg>
  );
}
