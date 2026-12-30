// Small line icons used across sections. Stroke-only, inherit currentColor.
type P = { className?: string };
const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export const CheckIcon = ({ className = 'h-5 w-5' }: P) => (
  <svg viewBox="0 0 20 20" className={`shrink-0 ${className}`} aria-hidden="true">
    <path {...base} strokeWidth={1.8} d="M5 10.5l3.2 3L15 6.5" />
  </svg>
);

export const ArrowIcon = ({ className = 'h-4 w-4' }: P) => (
  <svg viewBox="0 0 20 20" className={`shrink-0 ${className}`} aria-hidden="true">
    <path {...base} d="M4 10h11M11 5.5L15.5 10 11 14.5" />
  </svg>
);

export const LockIcon = ({ className = 'h-4 w-4' }: P) => (
  <svg viewBox="0 0 20 20" className={`shrink-0 ${className}`} aria-hidden="true">
    <rect {...base} x="4.5" y="9" width="11" height="8" rx="2" />
    <path {...base} d="M7 9V6.5a3 3 0 016 0V9" />
  </svg>
);

export const ShieldIcon = ({ className = 'h-6 w-6' }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path {...base} d="M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z" />
    <path {...base} d="M8.8 12l2.2 2.2 4.2-4.4" />
  </svg>
);

export const CardIcon = ({ className = 'h-6 w-6' }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <rect {...base} x="3" y="5.5" width="18" height="13" rx="2.5" />
    <path {...base} d="M3 10h18M7 15h3" />
  </svg>
);

export const EyeIcon = ({ className = 'h-6 w-6' }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path {...base} d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle {...base} cx="12" cy="12" r="3" />
  </svg>
);

export const TrashIcon = ({ className = 'h-6 w-6' }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path {...base} d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />
  </svg>
);

const I = ({ d, className = 'h-5 w-5' }: P & { d: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
    {d}
  </svg>
);
export const SparkleIcon = (p: P) => <I {...p} d={<path {...base} d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1M12 9.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5z" />} />;
export const BookIcon = (p: P) => <I {...p} d={<path {...base} d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5M12 6.5c2-1.5 5-2 8.5-1.5v13c-3.5-.5-6.5 0-8.5 1.5M12 6.5v13" />} />;
export const HandIcon = (p: P) => <I {...p} d={<path {...base} d="M8 12V6.5a1.4 1.4 0 012.8 0V11M10.8 10.5V5a1.4 1.4 0 012.8 0v6M13.6 11V6a1.4 1.4 0 012.8 0v6.5M16.4 12.5v-2a1.4 1.4 0 012.8 0v4c0 4-2.6 6.5-6.5 6.5-2.8 0-4.3-1.3-5.8-3.7L5 14.6a1.4 1.4 0 012.3-1.5L8 14" />} />;
export const CardsIcon = (p: P) => <I {...p} d={<><rect {...base} x="7" y="3.5" width="11" height="16" rx="2" /><path {...base} d="M4.5 7.5l2.5-.6M4.5 7.5l2.8 12.2 2.7-.6" /><path {...base} d="M12.5 9.5l.8 1.8 1.8.7-1.8.8-.8 1.7-.7-1.7-1.8-.8 1.8-.7z" /></>} />;
export const WheelIcon = (p: P) => <I {...p} d={<><circle {...base} cx="12" cy="12" r="8.5" /><circle {...base} cx="12" cy="12" r="3.5" /><path {...base} d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5M6 6l3.5 3.5M14.5 14.5L18 18M18 6l-3.5 3.5M9.5 14.5L6 18" /></>} />;
export const HeartsIcon = (p: P) => <I {...p} d={<><circle {...base} cx="9" cy="12" r="5.5" /><circle {...base} cx="15" cy="12" r="5.5" /></>} />;
export const DocIcon = (p: P) => <I {...p} d={<><path {...base} d="M6.5 3.5h8l4 4v13h-12z" /><path {...base} d="M14.5 3.5v4h4M9.5 12h6M9.5 15.5h6" /></>} />;
export const RupeeIcon = (p: P) => <I {...p} d={<path {...base} d="M7 4.5h10M7 9h10M7 4.5c5.5 0 6.5 9 0 9h-.5L14 20" />} />;
export const DownloadIcon = (p: P) => <I {...p} d={<><rect {...base} x="7" y="2.5" width="10" height="19" rx="2.5" /><path {...base} d="M12 8v6M9.5 11.5L12 14l2.5-2.5" /></>} />;
export const SidebarIcon = (p: P) => <I {...p} d={<><rect {...base} x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path {...base} d="M9.5 4.5v15M15.5 10l-2 2 2 2" /></>} />;
export const PlusIcon = (p: P) => <I {...p} d={<path {...base} d="M12 5v14M5 12h14" />} />;
export const LoginIcon = (p: P) => <I {...p} d={<><path {...base} d="M14 4.5h4.5a1.5 1.5 0 011.5 1.5v12a1.5 1.5 0 01-1.5 1.5H14" /><path {...base} d="M4 12h10.5M11 8.5l3.5 3.5-3.5 3.5" /></>} />;
export const MenuIcon = (p: P) => <I {...p} d={<path {...base} d="M4 7h16M4 12h16M4 17h16" />} />;
export const ArrowUpIcon = (p: P) => <I {...p} d={<path {...base} strokeWidth={2} d="M12 19V5M6 11l6-6 6 6" />} />;
export const ChatIcon = (p: P) => <I {...p} d={<path {...base} d="M4.5 6.5a2 2 0 012-2h11a2 2 0 012 2v8a2 2 0 01-2 2H10l-4.5 3.5v-3.5h0a2 2 0 01-1-1.7z" />} />;
export const CalculatorIcon = (p: P) => <I {...p} d={<><rect {...base} x="5" y="3" width="14" height="18" rx="2.5" /><path {...base} d="M8.5 7h7M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01M8.5 15h.01M12 15h.01M15.5 15h.01M8.5 18h.01M12 18h.01M15.5 18h.01" strokeWidth={2} /></>} />;
export const SunIcon = (p: P) => <I {...p} d={<><circle {...base} cx="12" cy="12" r="4" /><path {...base} d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" /></>} />;
export const NewsIcon = (p: P) => <I {...p} d={<><rect {...base} x="3.5" y="4.5" width="17" height="15" rx="2" /><path {...base} d="M7 8.5h6M7 12h10M7 15.5h10" /></>} />;
