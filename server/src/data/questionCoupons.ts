import { getConfig, setConfig } from './runtimeConfig';

/**
 * Coupon codes for question packs, typed into the Buy questions payment summary. A coupon takes a percentage off any
 * pack; at 100% the pack is credited straight away with no payment step. Stored as admin-editable runtime config, so a
 * code can be switched off (active: false) or changed with no redeploy.
 *
 * This is separate from the owner's master coupon (questionWallet/masterCoupon.ts), which unlocks the whole
 * app, and from the public free-Premium promo codes (data/premiumPromoCoupons.ts, e.g. SETU79) - a code lives
 * in exactly one of these three systems, never more than one, so there's no ambiguity about which table a
 * given code belongs to.
 */
export interface QuestionCoupon {
  /** 1-100. 100 means the pack is free. */
  percentOff: number;
  /** How many packs one account may take with this code. null = no limit. */
  usesPerAccount: number | null;
  active: boolean;
}

const CONFIG_KEY = 'questionPackCoupons.v2';

const DEFAULT_COUPONS: Record<string, QuestionCoupon> = {
  // Every pack free, once per account.
  PALM23: { percentOff: 100, usesPerAccount: 1, active: true },
};

export const normalizeCouponCode = (code: string) => code.trim().toUpperCase();

export function getQuestionCoupons(): Record<string, QuestionCoupon> {
  return getConfig(CONFIG_KEY, DEFAULT_COUPONS);
}

export function setQuestionCoupons(coupons: Record<string, QuestionCoupon>): Record<string, QuestionCoupon> {
  return setConfig(CONFIG_KEY, coupons);
}

/** The active coupon for this code, or null. */
export function findQuestionCoupon(code: string): (QuestionCoupon & { code: string }) | null {
  const key = normalizeCouponCode(code);
  const coupon = getQuestionCoupons()[key];
  return coupon?.active ? { ...coupon, code: key } : null;
}

export function discountedPriceCents(priceCents: number, percentOff: number): number {
  const pct = Math.min(100, Math.max(0, percentOff));
  return Math.max(0, Math.round((priceCents * (100 - pct)) / 100));
}
