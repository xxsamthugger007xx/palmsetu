const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** Line icon per calculator, in the category tint (currentColor). */
export function CalcIcon({ id, className = 'h-7 w-7' }: { id: string; className?: string }) {
  const d: Record<string, React.ReactNode> = {
    kundli: (<><rect {...s} x="3.5" y="3.5" width="17" height="17" rx="1.5" /><path {...s} d="M3.5 3.5l17 17M20.5 3.5l-17 17M12 3.5L20.5 12 12 20.5 3.5 12z" /></>),
    'moon-sign': (<><path {...s} d="M15.5 4.5a8 8 0 100 15 7 7 0 010-15z" /><path {...s} d="M18 8l.6 1.4L20 10l-1.4.6L18 12l-.6-1.4L16 10l1.4-.6z" /></>),
    lagna: (<><path {...s} d="M3 17h18" /><path {...s} d="M7 17a5 5 0 0110 0" /><path {...s} d="M12 3v5M5.5 6.5l2 2M18.5 6.5l-2 2" /></>),
    navamsa: (<><circle {...s} cx="12" cy="12" r="8.5" /><path {...s} d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6L6 18" /></>),
    dasha: (<><circle {...s} cx="12" cy="12" r="8.5" /><path {...s} d="M12 7v5l3.5 2" /></>),
    'sade-sati': (<><circle {...s} cx="12" cy="12" r="4" /><ellipse {...s} cx="12" cy="12" rx="10" ry="3.5" transform="rotate(-20 12 12)" /></>),
    panchang: (<><rect {...s} x="3.5" y="5" width="17" height="15" rx="2" /><path {...s} d="M3.5 9.5h17M8 3v4M16 3v4" /><circle {...s} cx="12" cy="14.5" r="2" /></>),
    'kundli-milan': (<><circle {...s} cx="9" cy="12" r="5.5" /><circle {...s} cx="15" cy="12" r="5.5" /><path {...s} d="M12 9.5l.7 1.6 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z" /></>),
    'mangal-dosha': (<><circle {...s} cx="10" cy="14" r="6" /><path {...s} d="M14.5 9.5L20 4M15.5 4H20v4.5" /></>),
    'kaal-sarp': (<><path {...s} d="M4 16c3 0 3-6 6-6s3 6 6 6 3-4 4-4" /><circle {...s} cx="20" cy="12" r="1" /></>),
    gemstone: (<><path {...s} d="M7 4h10l3.5 5L12 20.5 3.5 9z" /><path {...s} d="M3.5 9h17M9.5 4L12 20.5 14.5 4" /></>),
    numerology: (<><path {...s} d="M9 4L7 20M17 4l-2 16M4.5 9h15M4 15h15" /></>),
  };
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {d[id]}
    </svg>
  );
}
