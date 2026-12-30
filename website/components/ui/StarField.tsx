// CSS-only starfield. Positions are generated with a seeded PRNG so server and
// client render identical markup. Stars are split into three layers that each
// twinkle as a group (3 compositor animations instead of one per star).
// Animation is disabled under prefers-reduced-motion (see globals.css).

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LAYERS = [
  { dur: '7s', delay: '0s' },
  { dur: '9s', delay: '-3s' },
  { dur: '11s', delay: '-6s' },
];

type Props = { count?: number; seed?: number; className?: string };

export function StarField({ count = 48, seed = 7, className = '' }: Props) {
  const rand = mulberry32(seed);
  const stars = Array.from({ length: count }, (_, i) => {
    const size = rand() < 0.85 ? 1 + rand() * 1.2 : 2 + rand() * 1.2;
    return {
      layer: i % LAYERS.length,
      top: `${(rand() * 100).toFixed(2)}%`,
      left: `${(rand() * 100).toFixed(2)}%`,
      size: `${size.toFixed(2)}px`,
      opacity: Number((0.3 + rand() * 0.6).toFixed(2)),
    };
  });

  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {LAYERS.map((layer, li) => (
        <div
          key={li}
          className="star-layer absolute inset-0"
          style={{ animationDuration: layer.dur, animationDelay: layer.delay }}
        >
          {stars
            .filter((s) => s.layer === li)
            .map((s, i) => (
              <span
                key={i}
                className="absolute rounded-full bg-brand-highlight"
                style={{ top: s.top, left: s.left, width: s.size, height: s.size, opacity: s.opacity }}
              />
            ))}
        </div>
      ))}
    </div>
  );
}
