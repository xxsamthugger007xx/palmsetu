import { getConfig, setConfig } from '../data/runtimeConfig';
import { accountsById, userPlans, UserPlan } from '../data/store';
import { creditMatchPurchase } from '../matchWallet/wallet';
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
 * The owner's testing code: unlocks everything for free (Premium, AI questions, match credits, Soulmate Sketch).
 * It only works for the accounts listed in OWNER_EMAILS, with a verified email, so knowing the code is not enough.
 * Neither the code nor the addresses live in the repository: set MASTER_COUPON_CODE and OWNER_EMAILS in the server's
 * environment (Replit Secrets). With either one missing the code is switched off.
 */
const CONFIG_KEY = 'questionsMasterCouponCode.v2';
const MASTER_MATCH_CREDITS = 1000;

/** Whether this account is one of the owner's, proven by a verified email address. */
export function isOwnerAccount(userId: string): boolean {
  const account = accountsById.get(userId);
  if (!account?.emailVerified) return false;
  const owners = (process.env.OWNER_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  return owners.includes(account.email.toLowerCase());
}

/** An owner who has redeemed the code: paid-per-item features skip payment for them. */
export function hasOwnerAccess(userId: string): boolean {
  return isOwnerAccount(userId) && userPlans.get(userId)?.coupon === 'master';
}

export function getMasterCouponCode(): string {
  return getConfig(CONFIG_KEY, (process.env.MASTER_COUPON_CODE ?? '').trim().toUpperCase());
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
  if (!normalized || normalized !== getMasterCouponCode() || !isOwnerAccount(userId)) return false;

  const existing = userPlans.get(userId);
  const plan: UserPlan = {
    ...existing,
    userId,
    tier: 'premium',
    status: 'active',
    coupon: 'master',
    startedAt: existing?.startedAt ?? new Date().toISOString(),
  };
  userPlans.set(userId, plan);
  grantSubscriptionAllowance(userId, MASTER_COUPON_ALLOWANCE, `master-coupon:${userId}`, MASTER_COUPON_PERIOD_END);
  if (existing?.coupon !== 'master') creditMatchPurchase(userId, MASTER_MATCH_CREDITS, `master-coupon:${userId}`);
  return true;
}
