// Twelve-sign ring with house numerals and degree ticks, drawn as line art in
// the Observatory palette. Decorative.
const SIGNS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const HOUSES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export function ZodiacRing({ className = '' }: { className?: string }) {
  const c = 400;
  const pt = (r: number, deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [c + r * Math.cos(a), c + r * Math.sin(a)] as const;
  };
  return (
    <svg viewBox="0 0 800 800" className={`ring-rotate ${className}`} aria-hidden="true" fill="none">
      <defs>
        <radialGradient id="zr-fade" cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor="#fff" stopOpacity="1" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0.15" />
        </radialGradient>
        <mask id="zr-mask">
          <rect width="800" height="800" fill="url(#zr-fade)" />
        </mask>
      </defs>
      <g mask="url(#zr-mask)">
        <circle cx={c} cy={c} r="390" stroke="rgba(160,178,230,0.16)" />
        <circle cx={c} cy={c} r="330" stroke="rgba(160,178,230,0.12)" />
        <circle cx={c} cy={c} r="270" stroke="rgba(160,178,230,0.08)" strokeDasharray="2 7" />
        {Array.from({ length: 120 }, (_, i) => {
          const deg = i * 3;
          const long = deg % 30 === 0;
          const [x1, y1] = pt(390, deg);
          const [x2, y2] = pt(long ? 330 : 380, deg);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={long ? 'rgba(166,160,255,0.28)' : 'rgba(160,178,230,0.14)'} strokeWidth={long ? 1 : 0.7} />;
        })}
        {SIGNS.map((s, i) => {
          const [x, y] = pt(360, i * 30 + 15);
          return (
            <text key={s} x={x} y={y} fill="rgba(242,190,92,0.55)" fontSize="22" textAnchor="middle" dominantBaseline="central">
              {s}
              {'︎'}
            </text>
          );
        })}
        {HOUSES.map((h, i) => {
          const [x, y] = pt(300, i * 30 + 15);
          return (
            <text key={h} x={x} y={y} fill="rgba(160,178,230,0.35)" fontSize="13" textAnchor="middle" dominantBaseline="central" fontFamily="var(--font-fraunces), Georgia, serif">
              {h}
            </text>
          );
        })}
        <circle cx={c} cy="10" r="4" fill="#F2BE5C" />
      </g>
    </svg>
  );
}
