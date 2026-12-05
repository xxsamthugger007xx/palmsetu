import { getConfig, setConfig } from './runtimeConfig';

/**
 * Palm Setu Marriage Compatibility packages - Spark/Flame/Eternal. Same
 * admin-editable runtime-config pattern as data/questionPackages.ts: base
 * figures are durable config (data/runtimeConfig.ts), editable live with
 * no redeploy, and every derived field (discount %) is recomputed from
 * whatever is currently set.
 */

export type MatchPackageId = 'spark' | 'flame' | 'eternal';

export interface MatchPackageBase {
  id: MatchPackageId;
  credits: number;
  priceCents: number;
  /** Only set when a genuine strike-through price exists; never fabricated. */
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
  spark: 'Spark',
  flame: 'Flame',
  eternal: 'Eternal',
};

// Placeholder figures per the spec (Phase 2 kickoff, 2026-12-05): Spark
// ₹474/1 match, Flame ₹759/10 matches, Eternal ₹949/25 matches - these are
// explicitly placeholders the admin can change later from the pricing
// panel (data/runtimeConfig.ts), same honesty caveat as
// questionPackages.ts's DEFAULT_BASE comment.
const DEFAULT_BASE: MatchPackageBase[] = [
  { id: 'spark', credits: 1, priceCents: 47_400, originalPriceCents: null, isBestValue: false },
  { id: 'flame', credits: 10, priceCents: 75_900, originalPriceCents: null, isBestValue: true },
  { id: 'eternal', credits: 25, priceCents: 94_900, originalPriceCents: null, isBestValue: false },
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
  return getConfig(CONFIG_KEY, DEFAULT_BASE);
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
