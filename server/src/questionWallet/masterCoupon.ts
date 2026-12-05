import { getConfig, setConfig } from '../data/runtimeConfig';
import { userPlans, UserPlan } from '../data/store';
import { grantSubscriptionAllowance } from './wallet';

// "Free use of the whole app" means the question-credit wallet must never
// block this account either - now that EVERY tier (including real Premium
// subscribers) is gated by a per-billing-period allowance, not just a tier
// flag, the master coupon grants an effectively-unlimited allowance in that
// same bucket (rather than a separate bypass flag elsewhere), keyed to a
// stable period so it is only ever granted once per account and never
// expires in practice.
const MASTER_COUPON_ALLOWANCE = 1_000_000;
const MASTER_COUPON_PERIOD_END = '2099-12-31T23:59:59.000Z';

/**
 * A single master coupon code that grants permanent free Premium access to
 * the whole app (not just question credits) - set per the product owner's
 * explicit instruction (2026-12-04), for their own personal/testing use.
 * Durable, admin-editable runtime config (same pattern as pricing/coupons
 * elsewhere), so it can be rotated or disabled later without a redeploy.
 */
const CONFIG_KEY = 'questionsMasterCouponCode';
const DEFAULT_CODE = 'SANSKAR23';

export function getMasterCouponCode(): string {
  return getConfig(CONFIG_KEY, DEFAULT_CODE);
}

export function setMasterCouponCode(code: string): string {
  return setConfig(CONFIG_KEY, code.trim().toUpperCase());
}

/** Redeems the master coupon for a user - grants permanent Premium tier
 * (the same tier the real subscription flow sets, so every existing
 * premium gate across the app - assistant chat, palm sections, etc - treats
 * this exactly like a paid subscription). Idempotent: redeeming twice is a
 * harmless no-op the second time. Returns false for any non-matching code
 * without revealing whether a code was "close". */
export function redeemMasterCoupon(userId: string, code: string): boolean {
  const normalized = code.trim().toUpperCase();
  if (!normalized || normalized !== getMasterCouponCode()) return false;

  const existing = userPlans.get(userId);
  const plan: UserPlan = {
    ...existing,
    userId,
    tier: 'premium',
    status: 'active',
    startedAt: existing?.startedAt ?? new Date().toISOString(),
  };
  userPlans.set(userId, plan);
  grantSubscriptionAllowance(userId, MASTER_COUPON_ALLOWANCE, `master-coupon:${userId}`, MASTER_COUPON_PERIOD_END);
  return true;
}
