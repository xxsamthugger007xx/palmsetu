import { getConfig, setConfig } from './runtimeConfig';

/**
 * AI Astrologer question packs - the pay-per-question monetisation for the
 * assistant (AI answers cost a question, built-in answers are free, see
 * questionWallet/wallet.ts). Same admin-editable runtime-config pattern as
 * data/subscriptionPlans.ts: base figures are durable config
 * (data/runtimeConfig.ts), editable live with no redeploy, and every
 * derived field (discount %) is recomputed from whatever is currently set.
 */

export type QuestionPackId = 'silver' | 'gold' | 'diamond';

export interface QuestionPackBase {
  id: QuestionPackId;
  questions: number;
  priceCents: number;
  /** Only set when a genuine strike-through price exists; never fabricated. */
  originalPriceCents: number | null;
  couponCode: string | null;
}

export interface QuestionPackage {
  id: QuestionPackId;
  label: string;
  questions: number;
  priceCents: number;
  currency: 'INR';
  originalPriceCents: number | null;
  discountPercent: number; // 0 unless a genuine originalPriceCents > priceCents exists
  couponCode: string | null;
  badge: 'BEST_VALUE' | 'POPULAR_CHOICE' | null;
}

const LABELS: Record<QuestionPackId, string> = {
  silver: 'Silver Plan',
  gold: 'Gold Plan',
  diamond: 'Diamond Plan',
};

// Prices set by the product owner (2026-12-23): Silver 7 questions ₹664,
// Gold 12 ₹799 (popular), Diamond 20 ₹1,139 (best value). The owner confirms
// the strike-through prices were genuinely charged. No coupon codes: nothing
// applies them at checkout. Editable live from runtime config
// (data/runtimeConfig.ts); the key was bumped so these replace older stored prices.
const DEFAULT_BASE: QuestionPackBase[] = [
  { id: 'silver', questions: 7, priceCents: 66_400, originalPriceCents: 139_900, couponCode: null },
  { id: 'gold', questions: 12, priceCents: 79_900, originalPriceCents: 239_900, couponCode: null },
  { id: 'diamond', questions: 20, priceCents: 113_900, originalPriceCents: 399_900, couponCode: null },
];

const CONFIG_KEY = 'questionPackBasePrices.v3';

function round(n: number): number {
  return Math.round(n);
}

// Best value = cheapest per question; Popular = the middle pack when there are
// three. Worked out from the prices so a live price change can't mislabel them.
function badgeFor(p: QuestionPackBase, base: QuestionPackBase[]): QuestionPackage['badge'] {
  const best = base.reduce((a, b) => (b.priceCents / b.questions < a.priceCents / a.questions ? b : a));
  if (p.id === best.id) return 'BEST_VALUE';
  if (base.length >= 3 && p.id === 'gold') return 'POPULAR_CHOICE';
  return null;
}

function computePackages(base: QuestionPackBase[]): QuestionPackage[] {
  return base.map((p) => {
    const hasDiscount = !!p.originalPriceCents && p.originalPriceCents > p.priceCents;
    return {
      id: p.id,
      label: LABELS[p.id] ?? p.id,
      questions: p.questions,
      priceCents: p.priceCents,
      currency: 'INR',
      originalPriceCents: hasDiscount ? p.originalPriceCents : null,
      discountPercent: hasDiscount ? round((1 - p.priceCents / p.originalPriceCents!) * 100) : 0,
      couponCode: p.couponCode ?? null,
      badge: badgeFor(p, base),
    };
  });
}

export function getQuestionPackBasePrices(): QuestionPackBase[] {
  return getConfig(CONFIG_KEY, DEFAULT_BASE);
}

export function setQuestionPackBasePrices(packs: QuestionPackBase[]): QuestionPackBase[] {
  return setConfig(CONFIG_KEY, packs);
}

export function defaultQuestionPackBasePrices(): QuestionPackBase[] {
  return DEFAULT_BASE.map((p) => ({ ...p }));
}

export function getQuestionPackages(): QuestionPackage[] {
  return computePackages(getQuestionPackBasePrices());
}

export function getQuestionPackage(id: string): QuestionPackage | undefined {
  return getQuestionPackages().find((p) => p.id === id);
}
