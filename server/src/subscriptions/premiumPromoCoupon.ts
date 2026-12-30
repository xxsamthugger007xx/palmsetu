import { userPlans, UserPlan } from '../data/store';
import { findPremiumPromoCoupon } from '../data/premiumPromoCoupons';
import { grantSubscriptionAllowance } from '../questionWallet/wallet';
import { allowanceForBillingPeriod } from '../data/subscriptionQuestionAllowances';
import { addPeriod } from '../data/subscriptionPlans';

/**
 * Redeems a public free-Premium promo code (e.g. SETU79) - grants the same real Premium tier a paid
 * subscription would (every existing premium gate across the app treats this identically), with no purchase
 * or payment step. Unlike the owner's master coupon, ANY signed-in account may redeem one of these.
 *
 * Idempotent: redeeming the same or another valid code again while already on 'promo' just refreshes the
 * question allowance period rather than erroring - there is no meaningful "already used" failure state here,
 * since staying on the code is exactly what a repeat redemption would produce anyway.
 *
 * Grants the Annual plan's question allowance (not an unlimited amount like the owner's master coupon) for a
 * year from redemption - generous, but bounded, since this code is public and could be redeemed by anyone.
 */
export function redeemPremiumPromoCoupon(userId: string, code: string): boolean {
  const coupon = findPremiumPromoCoupon(code);
  if (!coupon) return false;

  const existing = userPlans.get(userId);
  const now = new Date().toISOString();
  const periodEnd = addPeriod(now, 'annual');

  const plan: UserPlan = {
    ...existing,
    userId,
    tier: 'premium',
    status: 'active',
    coupon: 'promo',
    startedAt: existing?.startedAt ?? now,
  };
  userPlans.set(userId, plan);
  grantSubscriptionAllowance(userId, allowanceForBillingPeriod('annual'), `promo-coupon:${coupon.code}:${userId}:${periodEnd}`, periodEnd);
  return true;
}
