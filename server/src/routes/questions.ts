import { Router, Request } from 'express';
import { z } from 'zod';
import { v4 as uuid } from 'uuid';
import { questionPackOrdersById, isQuestionPackPaymentIdUsed, QuestionPackOrder } from '../data/store';
import { getQuestionPackages, getQuestionPackage } from '../data/questionPackages';
import { findQuestionCoupon, discountedPriceCents } from '../data/questionCoupons';
import { createOrder, verifyPaymentSignature, verifyWebhookSignature, getPublicKeyId } from '../payments/razorpay';
import { balanceFor, recoverAbandonedReservations, creditPurchase } from '../questionWallet/wallet';
import { redeemMasterCoupon, hasOwnerAccess } from '../questionWallet/masterCoupon';
import { getUserTier } from '../data/store';
import { recordEvent } from '../events/eventTracker';

/** Same TEMPORARY testing shim as every other route in this app - see
 * auth/middleware.ts's attachAuthContext. */
function currentUserId(req: Request): string {
  if (req.auth?.userId) return req.auth.userId;
  return (req.headers['x-demo-user'] as string) || 'demo-user';
}

const purchaseSchema = z.object({ packId: z.string().min(1), couponCode: z.string().trim().max(40).optional().nullable() });

/** Packs this account has already taken with this coupon (paid or free). */
function couponUses(userId: string, code: string): number {
  return [...questionPackOrdersById.values()].filter(
    (o) => o.userId === userId && o.couponCode === code && (o.status === 'coupon_redeemed' || o.status === 'payment_verified'),
  ).length;
}

type CouponCheck =
  | { ok: true; code: string; percentOff: number; priceCents: number; free: boolean }
  | { ok: false; status: number; error: string; code: string };

/** Validates a coupon for a pack (and, when signed in, for this account's remaining uses). */
function checkCoupon(rawCode: string, pack: { priceCents: number }, userId: string | null): CouponCheck {
  const coupon = findQuestionCoupon(rawCode);
  if (!coupon) return { ok: false, status: 400, error: 'That coupon code is not valid.', code: 'INVALID_COUPON' };
  if (userId && coupon.usesPerAccount !== null && couponUses(userId, coupon.code) >= coupon.usesPerAccount) {
    return { ok: false, status: 409, error: 'You have already used this coupon code.', code: 'COUPON_ALREADY_USED' };
  }
  const priceCents = discountedPriceCents(pack.priceCents, coupon.percentOff);
  return { ok: true, code: coupon.code, percentOff: coupon.percentOff, priceCents, free: priceCents === 0 };
}
const redeemCouponSchema = z.object({ code: z.string().min(1).max(60) });

const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

function ownedOrder(req: Request, id: string): QuestionPackOrder | null {
  const order = questionPackOrdersById.get(id);
  if (!order || order.userId !== currentUserId(req)) return null;
  return order;
}

export function buildQuestionsRouter() {
  const router = Router();

  router.get('/packages', (_req, res) => {
    res.json({ items: getQuestionPackages() });
  });

  // Checks a coupon against a pack, so the payment summary can show the discount before sign-in. Public and
  // read-only; the account's remaining uses are checked again (signed in) when the order is placed.
  router.get('/coupon', (req, res) => {
    const pack = getQuestionPackage(String(req.query.packId ?? ''));
    if (!pack) return res.status(404).json({ error: 'Unknown question pack.', code: 'UNKNOWN_PACK' });
    const userId = req.auth?.userId ?? null;
    const result = checkCoupon(String(req.query.code ?? ''), pack, userId);
    if (!result.ok) return res.status(result.status).json({ error: result.error, code: result.code });
    res.json({ code: result.code, percentOff: result.percentOff, priceCents: result.priceCents, free: result.free });
  });

  router.get('/balance', (req, res) => {
    const userId = currentUserId(req);
    recoverAbandonedReservations(userId);
    res.json({ ...balanceFor(userId), tier: getUserTier(userId), ownerAccess: hasOwnerAccess(userId) });
  });

  // Redeems a coupon code typed into the Buy Questions sheet. Only one real
  // code exists today (the master "free whole app" code) - a non-matching
  // code is just rejected, never partially credited.
  router.post('/redeem-coupon', (req, res) => {
    const parsed = redeemCouponSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'INVALID_INPUT' });

    const userId = currentUserId(req);
    const granted = redeemMasterCoupon(userId, parsed.data.code);
    if (!granted) return res.status(400).json({ error: 'Invalid or expired coupon code.', code: 'INVALID_COUPON' });

    recordEvent({ userId, eventType: 'MASTER_COUPON_REDEEMED', feature: 'assistant', metadata: { via: 'questions_sheet' } });
    res.json({ granted: true, tier: getUserTier(userId) });
  });

  // Starts a question-pack purchase: creates a real Razorpay order, nothing
  // is credited until /purchase/:id/verify-payment (or the webhook below)
  // independently verifies the payment server-side.
  router.post('/purchase', async (req, res) => {
    const parsed = purchaseSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'INVALID_INPUT' });

    const pack = getQuestionPackage(parsed.data.packId);
    if (!pack) return res.status(404).json({ error: 'Unknown question pack.', code: 'UNKNOWN_PACK' });

    const userId = currentUserId(req);
    const id = uuid();
    const now = new Date().toISOString();

    let priceCents = pack.priceCents;
    let couponCode: string | null = null;
    if (parsed.data.couponCode) {
      const coupon = checkCoupon(parsed.data.couponCode, pack, userId);
      if (!coupon.ok) return res.status(coupon.status).json({ error: coupon.error, code: coupon.code });
      priceCents = coupon.priceCents;
      couponCode = coupon.code;
    }

    // A 100%-off coupon: no payment step, the pack is credited now.
    if (couponCode && priceCents === 0) {
      const order: QuestionPackOrder = {
        id, userId, packId: pack.id, questions: pack.questions, priceCents: 0, currency: pack.currency,
        orderId: null, paymentId: null, status: 'coupon_redeemed', couponCode, createdAt: now, updatedAt: now,
      };
      questionPackOrdersById.set(id, order);
      creditPurchase(userId, pack.questions, id);
      recordEvent({ userId, eventType: 'QUESTION_PACK_COUPON_REDEEMED', feature: 'assistant', metadata: { packId: pack.id, questions: pack.questions, couponCode } });
      return res.json({ free: true, order, balance: balanceFor(userId) });
    }

    let orderId: string;
    try {
      const order = await createOrder(priceCents, pack.currency, id);
      orderId = order.id;
    } catch (err: any) {
      if (err?.code === 'PAYMENT_NOT_CONFIGURED') {
        return res.status(503).json({ error: 'Payments are not yet available - the payment gateway has not been configured on this server.', code: 'PAYMENT_NOT_CONFIGURED' });
      }
      console.warn('[questions] order creation failed:', err);
      return res.status(502).json({ error: 'Could not start payment. Please try again.', code: 'ORDER_FAILED' });
    }

    const order: QuestionPackOrder = {
      id, userId, packId: pack.id, questions: pack.questions, priceCents, currency: pack.currency,
      orderId, paymentId: null, status: 'pending_payment', couponCode, createdAt: now, updatedAt: now,
    };
    questionPackOrdersById.set(id, order);
    recordEvent({ userId, eventType: 'QUESTION_PACK_PAYMENT_ATTEMPTED', feature: 'assistant', metadata: { packId: pack.id, priceCents, couponCode } });

    res.json({ order, orderId, amountCents: priceCents, currency: pack.currency, razorpayKeyId: getPublicKeyId() });
  });

  // Client-reported payment confirmation, re-verified server-side via the
  // real Razorpay signature algorithm - same pattern as /soulmate's
  // verify-payment. This is the ONLY place balance is credited from this
  // path; the webhook below is the independent server-to-server path.
  router.post('/purchase/:id/verify-payment', (req, res) => {
    const order = ownedOrder(req, req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found', code: 'NOT_FOUND' });

    if (order.status !== 'pending_payment') {
      return res.json({ order, balance: balanceFor(order.userId) });
    }

    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'INVALID_INPUT' });

    if (parsed.data.razorpayOrderId !== order.orderId) {
      return res.status(400).json({ error: 'Order mismatch.', code: 'ORDER_MISMATCH' });
    }
    if (isQuestionPackPaymentIdUsed(parsed.data.razorpayPaymentId)) {
      return res.status(409).json({ error: 'This payment has already been used.', code: 'PAYMENT_ALREADY_USED' });
    }

    const valid = verifyPaymentSignature(parsed.data.razorpayOrderId, parsed.data.razorpayPaymentId, parsed.data.razorpaySignature);
    if (!valid) {
      recordEvent({ userId: order.userId, eventType: 'QUESTION_PACK_PAYMENT_FAILED', feature: 'assistant', status: 'failure', metadata: { orderId: order.id, reason: 'signature_invalid' } });
      return res.status(400).json({ error: 'Payment verification failed.', code: 'PAYMENT_VERIFICATION_FAILED' });
    }

    const updated: QuestionPackOrder = { ...order, status: 'payment_verified', paymentId: parsed.data.razorpayPaymentId, updatedAt: new Date().toISOString() };
    questionPackOrdersById.set(order.id, updated);
    creditPurchase(order.userId, order.questions, order.id);
    recordEvent({
      userId: order.userId, eventType: 'QUESTION_PACK_PAYMENT_SUCCEEDED', feature: 'assistant',
      dedupeKey: `question_pack_payment:${parsed.data.razorpayPaymentId}`,
      metadata: { orderId: order.id, packId: order.packId, questions: order.questions, priceCents: order.priceCents, via: 'client_verify' },
    });

    res.json({ order: updated, balance: balanceFor(order.userId) });
  });

  // Server-to-server Razorpay webhook - more trustworthy than the
  // client-reported path above since it never goes through the user's
  // device. Idempotent: redelivery of the same payment id is a no-op.
  router.post('/webhook', (req, res) => {
    const signature = req.headers['x-razorpay-signature'] as string | undefined;
    const rawBody: Buffer | undefined = req.rawBody;
    if (!signature || !rawBody || !verifyWebhookSignature(rawBody.toString('utf8'), signature)) {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }

    const orderId = req.body?.payload?.payment?.entity?.order_id;
    const paymentId = req.body?.payload?.payment?.entity?.id;
    if (orderId && paymentId && !isQuestionPackPaymentIdUsed(paymentId)) {
      const order = [...questionPackOrdersById.values()].find((o) => o.orderId === orderId);
      if (order && order.status === 'pending_payment') {
        questionPackOrdersById.set(order.id, { ...order, status: 'payment_verified', paymentId, updatedAt: new Date().toISOString() });
        creditPurchase(order.userId, order.questions, order.id);
        recordEvent({
          userId: order.userId, eventType: 'QUESTION_PACK_PAYMENT_SUCCEEDED', feature: 'assistant',
          dedupeKey: `question_pack_payment:${paymentId}`,
          metadata: { orderId: order.id, packId: order.packId, questions: order.questions, priceCents: order.priceCents, via: 'webhook' },
        });
      }
    }
    res.json({ ok: true });
  });

  router.get('/purchase/:id', (req, res) => {
    const order = ownedOrder(req, req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found', code: 'NOT_FOUND' });
    res.json({ order });
  });

  return router;
}
