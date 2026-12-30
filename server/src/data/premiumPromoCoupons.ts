import { getConfig, setConfig } from './runtimeConfig';

/**
 * Public free-Premium promo codes, redeemed from the Paywall screen's coupon field. Unlike the owner's master
 * coupon (questionWallet/masterCoupon.ts), these are NOT restricted to owner accounts - any signed-in account
 * that types a valid code here is granted Premium immediately, with no purchase or payment step at all. Same
 * admin-editable runtime-config pattern as data/questionCoupons.ts, so a code can be switched off (active:
 * false) or changed with no redeploy.
 */
export interface PremiumPromoCoupon {
  /** How many times one account may redeem this code. null = no limit (redeeming again is a harmless no-op,
   * same as the master coupon - an account already on this code stays on it). */
  usesPerAccount: number | null;
  active: boolean;
}

const CONFIG_KEY = 'premiumPromoCoupons.v1';

const DEFAULT_COUPONS: Record<string, PremiumPromoCoupon> = {
  // Free Premium, unlimited accounts, unlimited uses, no expiry.
  SETU79: { usesPerAccount: null, active: true },
};

export const normalizePromoCode = (code: string) => code.trim().toUpperCase();

export function getPremiumPromoCoupons(): Record<string, PremiumPromoCoupon> {
  return getConfig(CONFIG_KEY, DEFAULT_COUPONS);
}

export function setPremiumPromoCoupons(coupons: Record<string, PremiumPromoCoupon>): Record<string, PremiumPromoCoupon> {
  return setConfig(CONFIG_KEY, coupons);
}

/** The active promo coupon for this code, or null. */
export function findPremiumPromoCoupon(code: string): (PremiumPromoCoupon & { code: string }) | null {
  const key = normalizePromoCode(code);
  const coupon = getPremiumPromoCoupons()[key];
  return coupon?.active ? { ...coupon, code: key } : null;
}
