import { request as baseRequest } from './apiRequest';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

function request<T>(path: string, options?: RequestInit): Promise<T> {
  return baseRequest<T>(BASE_URL, path, options);
}

export interface QuestionPackage {
  id: string;
  label: string;
  questions: number;
  priceCents: number;
  currency: string;
  originalPriceCents: number | null;
  discountPercent: number;
  couponCode: string | null;
  badge: 'BEST_VALUE' | 'POPULAR_CHOICE' | null;
}

export interface QuestionBalance {
  freeQuestionAvailable: boolean;
  /** Active Premium subscription-period allowance remaining - already 0 if
   * the period has expired, even if purchasedBalance is still > 0. */
  subscriptionRemaining: number;
  /** When the current subscription-period allowance resets/renews, if on
   * an active subscription; null otherwise. */
  subscriptionPeriodEnd: string | null;
  purchasedBalance: number;
  totalPurchased: number;
  totalUsed: number;
  tier?: 'free' | 'premium';
  /** True for the owner's test access. */
  ownerAccess?: boolean;
}

export interface QuestionPackOrder {
  id: string;
  userId: string;
  packId: string;
  questions: number;
  priceCents: number;
  currency: string;
  orderId: string | null;
  paymentId: string | null;
  status: 'pending_payment' | 'payment_verified' | 'coupon_redeemed' | 'failed';
  couponCode: string | null;
}

export interface CouponCheckResult {
  code: string;
  percentOff: number;
  priceCents: number;
  free: boolean;
}

export interface PurchaseOrderResult {
  free?: false;
  order: QuestionPackOrder;
  orderId: string;
  amountCents: number;
  currency: string;
  razorpayKeyId: string | null;
}

export interface PurchaseFreeResult {
  free: true;
  order: QuestionPackOrder;
  balance: QuestionBalance;
}

export type PurchaseResult = PurchaseOrderResult | PurchaseFreeResult;

export const questionsApi = {
  getPackages: () => request<{ items: QuestionPackage[] }>('/questions/packages'),

  getBalance: () => request<QuestionBalance>('/questions/balance'),

  /** Checks a pack coupon code (not the master code - see redeemCoupon) against a specific pack. Public endpoint,
   * but sends the auth token automatically (via apiRequest's shared headers) so a signed-in account's remaining
   * uses are checked too. */
  checkCoupon: (code: string, packId: string) =>
    request<CouponCheckResult>(`/questions/coupon?code=${encodeURIComponent(code)}&packId=${encodeURIComponent(packId)}`),

  purchase: (packId: string, couponCode?: string | null) =>
    request<PurchaseResult>(
      '/questions/purchase',
      { method: 'POST', body: JSON.stringify({ packId, ...(couponCode ? { couponCode } : {}) }) },
    ),

  verifyPayment: (orderId: string, payload: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }) =>
    request<{ order: QuestionPackOrder; balance: QuestionBalance }>(`/questions/purchase/${orderId}/verify-payment`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  redeemCoupon: (code: string) =>
    request<{ granted: boolean; tier: 'free' | 'premium' }>('/questions/redeem-coupon', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
};
