import { getConfig, setConfig } from './runtimeConfig';

/**
 * Palm Setu Reports packages - Silver/Gold/Diamond tiers. Same admin-editable
 * runtime-config pattern as data/questionPackages.ts: base figures are
 * durable config (data/runtimeConfig.ts), editable live with no redeploy,
 * and every derived field (discount %) is recomputed from whatever is
 * currently set.
 */

export type MatchPackageId = 'silver' | 'gold' | 'diamond';

export interface MatchPackageBase {
  id: MatchPackageId;
  credits: number;
  priceCents: number;
  /** A marketing anchor price shown struck through next to the real price - product's own call (2026-12-11), not a price ever actually charged. */
  originalPriceCents: number | null;
  isBestValue: boolean;
}

export interface MatchPackage {
  id: MatchPackageId;
  label: string;
  credits: number;
  priceCents: number;
  currency: 'INR';
  originalPriceCents: number | null;
  discountPercent: number; // 0 unless a genuine originalPriceCents > priceCents exists
  isBestValue: boolean;
}

const LABELS: Record<MatchPackageId, string> = {
  silver: 'Silver Plan',
  gold: 'Gold Plan',
  diamond: 'Diamond Plan',
};

// Pricing (2026-12-11): Silver 1 report ₹1499, Gold 2 reports ₹1699,
// Diamond 4 reports ₹1999 (best value). The admin can change these live
// from the pricing panel (data/runtimeConfig.ts).
const DEFAULT_BASE: MatchPackageBase[] = [
  { id: 'silver', credits: 1, priceCents: 149_900, originalPriceCents: 299_900, isBestValue: false },
  { id: 'gold', credits: 2, priceCents: 169_900, originalPriceCents: 599_900, isBestValue: false },
  { id: 'diamond', credits: 4, priceCents: 199_900, originalPriceCents: 1_199_900, isBestValue: true },
];

const CONFIG_KEY = 'matchPackageBasePrices';

function round(n: number): number {
  return Math.round(n);
}

function computePackages(base: MatchPackageBase[]): MatchPackage[] {
  return base.map((p) => {
    const hasDiscount = !!p.originalPriceCents && p.originalPriceCents > p.priceCents;
    return {
      id: p.id,
      label: LABELS[p.id] ?? p.id,
      credits: p.credits,
      priceCents: p.priceCents,
      currency: 'INR',
      originalPriceCents: hasDiscount ? p.originalPriceCents : null,
      discountPercent: hasDiscount ? round((1 - p.priceCents / p.originalPriceCents!) * 100) : 0,
      isBestValue: p.isBestValue,
    };
  });
}

export function getMatchPackageBasePrices(): MatchPackageBase[] {
  const stored = getConfig(CONFIG_KEY, DEFAULT_BASE);
  // A database saved before the 1/3-report packs existed holds retired ids
  // (spark/flame/eternal): ignore those and serve the current packs.
  const current = stored.filter((p) => p.id in LABELS);
  return current.length === DEFAULT_BASE.length ? current : DEFAULT_BASE;
}

export function setMatchPackageBasePrices(packs: MatchPackageBase[]): MatchPackageBase[] {
  return setConfig(CONFIG_KEY, packs);
}

export function defaultMatchPackageBasePrices(): MatchPackageBase[] {
  return DEFAULT_BASE.map((p) => ({ ...p }));
}

export function getMatchPackages(): MatchPackage[] {
  return computePackages(getMatchPackageBasePrices());
}

export function getMatchPackage(id: string): MatchPackage | undefined {
  return getMatchPackages().find((p) => p.id === id);
}
