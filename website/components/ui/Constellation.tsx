// Thin constellation line-art: dots joined by hairlines, in the muted accent colours.
type Variant = 'hero' | 'corner';

const shapes: Record<Variant, { viewBox: string; points: [number, number][]; lines: [number, number][] }> = {
  hero: {
    viewBox: '0 0 420 300',
    points: [
      [24, 220], [92, 168], [150, 190], [206, 120], [262, 146], [318, 70], [392, 96], [206, 40], [300, 230], [372, 200],
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [3, 7], [4, 8], [8, 9], [9, 6]],
  },
  corner: {
    viewBox: '0 0 200 140',
    points: [[10, 110], [60, 80], [96, 96], [130, 40], [184, 26], [160, 120]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5]],
  },
};

export function Constellation({ variant = 'hero', className = '' }: { variant?: Variant; className?: string }) {
  const s = shapes[variant];
  return (
    <svg viewBox={s.viewBox} className={className} aria-hidden="true" fill="none">
      {s.lines.map(([a, b], i) => (
        <line
          key={i}
          x1={s.points[a][0]}
          y1={s.points[a][1]}
          x2={s.points[b][0]}
          y2={s.points[b][1]}
          stroke="rgba(166,160,255,0.28)"
          strokeWidth="0.8"
        />
      ))}
      {s.points.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="5" fill="rgba(166,160,255,0.08)" />
          <circle cx={x} cy={y} r="1.8" fill="#DCD9FF" opacity={0.85} />
        </g>
      ))}
    </svg>
  );
}
