// Palm Setu design tokens - Nocturne "Observatory" direction: instrument-led,
// data-forward astronomy-instrument aesthetic. Swap values here to rebrand;
// components must never hardcode raw hex/sizes.

export const color = {
  // Surfaces
  // Deep midnight navy: a calm, neutral night so violet, gold, teal and rose can each stand out against it.
  bg: '#080C18',
  surface: '#111729',
  surfaceElevated: '#192138',
  surfaceHover: '#232D49',
  border: 'rgba(160, 178, 230, 0.18)',
  borderSubtle: 'rgba(160, 178, 230, 0.1)',

  // Text
  textPrimary: '#F4F5FB',
  textSecondary: '#BDC5DB',
  textMuted: '#8C96B2',

  // Accents
  // Main call-to-action: a violet-to-rose gradient (primary -> primaryDeep) with white text, distinct from the softer
  // 'accent' used for tags, links and selected states.
  primary: '#6A5AF0',
  primaryDeep: '#B23F9E',
  onPrimary: '#ffffff',
  // Warm gold from the artwork: reserved for special moments (daily card, streak, Premium, rewards).
  gold: '#F2BE5C',
  goldMuted: 'rgba(242, 190, 92, 0.16)',
  goldBorder: 'rgba(242, 190, 92, 0.45)',
  accent: '#A6A0FF',
  accentMuted: 'rgba(138, 124, 255, 0.16)',
  accentBorder: 'rgba(166, 160, 255, 0.4)',
  accent2: '#8FC4FF',
  secondary: '#4FD8C4',
  secondaryMuted: 'rgba(79, 216, 196, 0.15)',
  highlight: '#DCD9FF',

  // Status
  success: '#6FBE8F',
  successMuted: 'rgba(111, 190, 143, 0.14)',
  warning: '#D9A857',
  warningMuted: 'rgba(217, 168, 87, 0.14)',
  danger: '#D9706A',
  dangerMuted: 'rgba(217, 112, 106, 0.14)',

  // Overlays
  overlay: 'rgba(8, 12, 24, 0.76)',
  scrim: 'rgba(8, 12, 24, 0.42)',

  // Divider fade endpoints (for FadeDivider gradient: transparent -> divider -> transparent)
  dividerFadeEdge: 'rgba(160, 178, 230, 0)',
  dividerFadeCenter: 'rgba(160, 178, 230, 0.22)',
} as const;

/** Tonal ramps generated in OKLCH on a shared lightness scale (100 lightest, 900 darkest). */
export const neutral = {
  100: '#f3f5fe',
  200: '#e4e7f5',
  300: '#cfd3e5',
  400: '#b2b6ca',
  500: '#9397ab',
  600: '#75798c',
  700: '#595d6c',
  800: '#3f424d',
  900: '#292b31',
} as const;

export const accentRamp = {
  100: '#f5f4ff',
  200: '#e7e5fe',
  300: '#d2cefd',
  400: '#b5abfc',
  500: '#968ae0',
  600: '#796cbf',
  700: '#5d5294',
  800: '#423a6a',
  900: '#2b2741',
} as const;

export const accent2Ramp = {
  100: '#f5f4ff',
  200: '#e7e5fe',
  300: '#d2cefd',
  400: '#b5afe8',
  500: '#9690c9',
  600: '#7972a9',
  700: '#5c5783',
  800: '#423e5d',
  900: '#2b293a',
} as const;

/** Base unit of the Nocturne spacing scale (px); other steps are multiples of it. */
const SPACING_UNIT = 2.8;

export const spacing = {
  xs: SPACING_UNIT * 2, // 5.6
  sm: SPACING_UNIT * 3, // 8.4
  md: SPACING_UNIT * 6, // 16.8
  lg: SPACING_UNIT * 8, // 22.4
  xl: SPACING_UNIT * 11.43, // ~32
  xxl: SPACING_UNIT * 17.14, // ~48
} as const;

export const radius = {
  sm: 4,
  md: 8,
  lg: 14,
  xl: 20,
  pill: 999,
} as const;

export const typography = {
  fontFamily: {
    // These names are only valid once useNocturneFonts() (wired in App.tsx)
    // has resolved; RN silently falls back to the OS system font if the
    // named family isn't registered yet (e.g. a failed/slow font fetch), so
    // this never blocks rendering.
    // Serif for big titles (Home name, screen titles) - gives the app its mystical voice.
    serif: 'Fraunces_600SemiBold',
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
  },
  size: {
    xs: 13,
    sm: 14.5,
    md: 16,
    lg: 18,
    xl: 22,
    xxl: 28,
    display: 32,
    hero: 42,
  },
  lineHeight: {
    xs: 18,
    sm: 21,
    md: 24,
    lg: 26,
    xl: 28,
    xxl: 36,
    display: 40,
    hero: 43, // ~1.02 line-height for the hero headline
  },
  weight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
  letterSpacing: {
    heading: -0.015 * 15, // -0.015em at a representative 15px base
    tight: -0.4,
  },
} as const;

/** Apply to any Text style that renders a number in a data context
 * (dates, degrees, scores, counts, prices) so digits align in fixed-width columns. */
export const tabularNums = {
  fontVariant: ['tabular-nums'] as const,
};

export const border = {
  hairline: 1,
};

export const brand = {
  name: 'PALM SETU',
};

/** Each feature's own tint, used for icon badges and card glows so features are recognisable at a glance. */
export const featureTint = {
  palm: { solid: '#E7A98C', soft: 'rgba(231, 169, 140, 0.16)' },      // rose-gold
  tarot: { solid: '#A78BFA', soft: 'rgba(167, 139, 250, 0.16)' },     // royal purple
  astrology: { solid: '#5EC8E5', soft: 'rgba(94, 200, 229, 0.16)' },  // teal-blue
  wellness: { solid: '#7BD3A1', soft: 'rgba(123, 211, 161, 0.16)' },  // soft green
  soulmate: { solid: '#F08DB5', soft: 'rgba(240, 141, 181, 0.16)' },  // pink
  guidance: { solid: '#E8B85C', soft: 'rgba(232, 184, 92, 0.16)' },   // gold
} as const;

/** Shared gradients, so every screen's hero and background use the same few blends. */
export const gradient = {
  /** Soft aurora at the top of screens: violet fading through teal into the night. */
  aurora: ['rgba(106, 90, 240, 0.30)', 'rgba(38, 150, 160, 0.10)', 'rgba(8, 12, 24, 0)'] as [string, string, string],
  /** Header panels (welcome, sign in, profile, wellness). */
  hero: ['#2E2A78', '#16385A', '#111729'] as [string, string, string],
  /** The main "do this next" card. */
  feature: ['#7A4FE0', '#C2468F'] as [string, string],
};
