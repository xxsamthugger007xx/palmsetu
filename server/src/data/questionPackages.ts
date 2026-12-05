import { getConfig, setConfig } from './runtimeConfig';

/**
 * AI Astrologer question packs - the pay-per-question monetisation for the
 * assistant (every question paid except a user's first-ever one, see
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
  badge: 'BEST_VALUE' | null;
}

const LABELS: Record<QuestionPackId, string> = {
  silver: 'Silver Plan',
  gold: 'Gold Plan',
  diamond: 'Diamond Plan',
};

// Figures set per the product owner's explicit instruction (2026-12-04): keep
// these exact prices/discounts/codes for now, to be revised later from the
// admin panel's pricing tab (data/runtimeConfig.ts) - these are real
// configured values, not fabricated display text.
const DEFAULT_BASE: QuestionPackBase[] = [
  { id: 'silver', questions: 7, priceCents: 66_400, originalPriceCents: 139_900, couponCode: 'PAYNOW' },
  { id: 'gold', questions: 12, priceCents: 79_900, originalPriceCents: 239_900, couponCode: 'GOLDNOW' },
  { id: 'diamond', questions: 20, priceCents: 99_900, originalPriceCents: 399_900, couponCode: 'DIAMONDNOW' },
];

const CONFIG_KEY = 'questionPackBasePrices';

function round(n: number): number {
  return Math.round(n);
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
      badge: p.id === 'diamond' ? 'BEST_VALUE' : null,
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
