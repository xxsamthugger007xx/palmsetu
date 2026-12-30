import type { Config } from 'tailwindcss';

// Mirrors the mobile app's design tokens (app/src/theme/tokens.ts,
// "Nocturne - Observatory direction"). Keep these values in sync with the app
// so the site and the product read as one system.
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#080C18',
        surface: {
          DEFAULT: '#111729',
          elevated: '#192138',
          hover: '#232D49',
        },
        border: {
          DEFAULT: 'rgba(160, 178, 230, 0.18)',
          subtle: 'rgba(160, 178, 230, 0.10)',
        },
        text: {
          primary: '#F4F5FB',
          secondary: '#BDC5DB',
          muted: '#8C96B2',
        },
        brand: {
          primary: '#6A5AF0',
          primaryDeep: '#B23F9E',
          gold: '#F2BE5C',
          goldMuted: 'rgba(242, 190, 92, 0.16)',
          goldBorder: 'rgba(242, 190, 92, 0.45)',
          accent: '#A6A0FF',
          accentMuted: 'rgba(138, 124, 255, 0.16)',
          accentBorder: 'rgba(166, 160, 255, 0.4)',
          accent2: '#8FC4FF',
          secondary: '#4FD8C4',
          highlight: '#DCD9FF',
        },
        status: {
          success: '#6FBE8F',
          warning: '#D9A857',
          danger: '#D9706A',
        },
        feature: {
          palm: '#E7A98C',
          tarot: '#A78BFA',
          astrology: '#5EC8E5',
          wellness: '#7BD3A1',
          relationship: '#F08DB5',
          guidance: '#E8B85C',
        },
      },
      fontFamily: {
        display: ['var(--font-fraunces)', 'Georgia', 'serif'],
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        hero: ['42px', { lineHeight: '43px', letterSpacing: '-0.015em', fontWeight: '600' }],
        'hero-lg': ['56px', { lineHeight: '58px', letterSpacing: '-0.02em', fontWeight: '600' }],
        display: ['32px', { lineHeight: '40px', letterSpacing: '-0.01em', fontWeight: '600' }],
        title: ['22px', { lineHeight: '28px', fontWeight: '600' }],
        body: ['16px', { lineHeight: '24px' }],
        small: ['14.5px', { lineHeight: '21px' }],
        caption: ['13px', { lineHeight: '18px' }],
      },
      spacing: {
        // App spacing steps (8.4 / 16.8 / 22.4 / 32 / 48), rounded to clean px.
        'step-1': '8px',
        'step-2': '16px',
        'step-3': '24px',
        'step-4': '32px',
        'step-5': '48px',
      },
      borderRadius: {
        sm: '4px',
        md: '8px',
        lg: '14px',
        xl: '20px',
        pill: '999px',
      },
      backgroundImage: {
        'hero-panel': 'linear-gradient(135deg, #2E2A78, #16385A, #111729)',
        'cta': 'linear-gradient(90deg, #6A5AF0, #B23F9E)',
        'callout': 'linear-gradient(90deg, #7A4FE0, #C2468F)',
        'aurora':
          'radial-gradient(closest-side, rgba(106, 90, 240, 0.30), rgba(38, 150, 160, 0.10) 60%, transparent)',
      },
      maxWidth: {
        content: '1160px',
      },
    },
  },
  plugins: [],
};

export default config;
