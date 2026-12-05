import { getConfig, setConfig } from './runtimeConfig';

// Deliberately NOT importing BillingPeriod from ./subscriptionPlans here
// (which needs to import allowanceForBillingPeriod below to expose it on
// each plan) - this inlined duplicate of the same three literal strings
// avoids a circular module dependency between the two files.
type BillingPeriod = 'monthly' | 'quarterly' | 'annual';

/**
 * How many AI Astrologer questions a Premium subscription grants per
 * billing period - a TOTAL for that period, never a monthly-recurring
 * amount for quarterly/annual (a quarterly subscriber gets 5 questions for
 * the whole 3-month period, not 5 every month). See
 * questionWallet/wallet.ts's grantSubscriptionAllowance() for how this is
 * actually applied, and routes/billing.ts's /confirm-purchase for where a
 * verified entitlement triggers a grant. Durable, admin-editable runtime
 * config (same pattern as data/questionPackages.ts), so it can be tuned
 * live with no redeploy.
 */
export interface SubscriptionQuestionAllowances {
  monthly: number;
  quarterly: number;
  annual: number;
}

const CONFIG_KEY = 'subscriptionQuestionAllowances';

const DEFAULT_ALLOWANCES: SubscriptionQuestionAllowances = {
  monthly: 2,
  quarterly: 5,
  annual: 10,
};

export function getSubscriptionQuestionAllowances(): SubscriptionQuestionAllowances {
  return getConfig(CONFIG_KEY, DEFAULT_ALLOWANCES);
}

export function setSubscriptionQuestionAllowances(overrides: Partial<SubscriptionQuestionAllowances>): SubscriptionQuestionAllowances {
  const merged = { ...getSubscriptionQuestionAllowances(), ...overrides };
  return setConfig(CONFIG_KEY, merged);
}

export function allowanceForBillingPeriod(period: BillingPeriod): number {
  return getSubscriptionQuestionAllowances()[period];
}
