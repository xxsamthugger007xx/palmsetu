import { Suit } from '../types/tarot';

/**
 * Tarot Studio's own distinctive visual identity, layered on top of the
 * app's existing dark/lavender design system (theme/tokens.ts) rather than
 * replacing it - the app's navy, richer violet-to-rose gradients and
 * gold accents, used only within the Tarot module.
 */
export const tarotColor = {
  midnight: '#080C18', // the app background
  indigo: '#2E2478',
  violet: '#5E3FC0',
  lavender: '#B7AEFF',
  gold: '#F2BE5C', // same gold as the rest of the app
  goldMuted: 'rgba(242, 190, 92, 0.38)',
};

/** Card-face gradient stops, major arcana vs. each minor suit - gives each
 * suit a distinct cosmic palette without needing new artwork. */
export const cardGradient: Record<'major' | Suit, [string, string]> = {
  major: [tarotColor.indigo, tarotColor.midnight],
  wands: ['#9A3B2E', '#22101A'], // fire
  cups: ['#1D6590', '#0B1A33'], // water
  swords: ['#4C6190', '#121828'], // air
  pentacles: ['#2E7A52', '#0C2019'], // earth
};

export const heroGradient: [string, string, string] = ['#4B2FA8', '#963C88', '#171238']; // violet into rose into night
