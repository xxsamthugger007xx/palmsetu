type Props = { children: React.ReactNode; tint?: string; className?: string };

/** Small pill label. Pass `tint` to colour it with a feature colour. */
export function Badge({ children, tint, className = '' }: Props) {
  const style = tint
    ? {
        color: tint,
        backgroundColor: `color-mix(in srgb, ${tint} 14%, transparent)`,
        borderColor: `color-mix(in srgb, ${tint} 35%, transparent)`,
      }
    : undefined;
  return (
    <span
      style={style}
      className={`inline-flex items-center rounded-pill border px-3 py-1 text-caption font-medium ${
        tint ? '' : 'border-brand-accentBorder bg-brand-accentMuted text-brand-accent'
      } ${className}`}
    >
      {children}
    </span>
  );
}
