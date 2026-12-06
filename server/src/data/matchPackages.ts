import { getConfig, setConfig } from './runtimeConfig';

/**
 * Palm Setu Reports packages - one report, or a pack of three. Same
 * admin-editable runtime-config pattern as data/questionPackages.ts: base
 * figures are durable config (data/runtimeConfig.ts), editable live with
 * no redeploy, and every derived field (discount %) is recomputed from
 * whatever is currently set.
 */

export type MatchPackageId = 'single' | 'trio';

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
  single: '1 Report',
  trio: '3 Reports',
};

// Launch pricing (2026-12-06): ₹299 for 1 report, ₹399 for 3 reports. The
// admin can change these live from the pricing panel (data/runtimeConfig.ts).
const DEFAULT_BASE: MatchPackageBase[] = [
  { id: 'single', credits: 1, priceCents: 29_900, originalPriceCents: null, isBestValue: false },
  { id: 'trio', credits: 3, priceCents: 39_900, originalPriceCents: null, isBestValue: true },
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
