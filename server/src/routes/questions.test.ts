import { accountsById } from '../data/store';
import { matchBalanceFor } from '../matchWallet/wallet';
import { hasOwnerAccess } from '../questionWallet/masterCoupon';
import express from 'express';
import request from 'supertest';
import { v4 as uuid } from 'uuid';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { buildQuestionsRouter } from './questions';
import { attachAuthContext } from '../auth/middleware';
import * as razorpay from '../payments/razorpay';
import { getQuestionCoupons, setQuestionCoupons } from '../data/questionCoupons';

function buildApp() {
  const app = express();
  app.use(express.json({ verify: (req: any, _res, buf) => { req.rawBody = buf; } }));
  app.use(attachAuthContext);
  app.use('/questions', buildQuestionsRouter());
  return app;
}

async function createPaidOrder(app: express.Express, user: string, packId = 'silver') {
  vi.spyOn(razorpay, 'createOrder').mockResolvedValue({ id: `order_${uuid()}`, amount: 19_900, currency: 'INR', receipt: 'r1', status: 'created' });
  vi.spyOn(razorpay, 'verifyPaymentSignature').mockReturnValue(true);

  const create = await request(app).post('/questions/purchase').set('x-demo-user', user).send({ packId });
  const orderId = create.body.order.id;
  const verify = await request(app)
    .post(`/questions/purchase/${orderId}/verify-payment`)
    .set('x-demo-user', user)
    .send({ razorpayOrderId: create.body.orderId, razorpayPaymentId: `pay_${uuid()}`, razorpaySignature: 'sig_mocked' });
  return { create, verify };
}

describe('routes/questions', () => {
  let app: express.Express;
  beforeEach(() => {
    app = buildApp();
    vi.restoreAllMocks();
  });

  it('lists the three packs at their set prices, with badges and discounts worked out from them', async () => {
    const res = await request(app).get('/questions/packages');
    expect(res.status).toBe(200);
    expect(res.body.items.map((p: any) => [p.id, p.questions, p.priceCents, p.originalPriceCents])).toEqual([
      ['silver', 7, 66_400, 139_900],
      ['gold', 12, 79_900, 239_900],
      ['diamond', 20, 113_900, 399_900],
    ]);
    expect(res.body.items.map((p: any) => p.badge)).toEqual([null, 'POPULAR_CHOICE', 'BEST_VALUE']);
    expect(res.body.items.map((p: any) => p.discountPercent)).toEqual([53, 67, 72]);
    for (const p of res.body.items) expect(p.couponCode).toBeNull();
  });

  it('the owner code works only for a listed, verified account, and unlocks everything', async () => {
    process.env.MASTER_COUPON_CODE = 'test-owner-code';
    process.env.OWNER_EMAILS = 'owner@example.com';
    const account = (id: string, email: string, emailVerified: boolean) =>
      accountsById.set(id, { id, email, passwordHash: 'x', emailVerified, createdAt: '', updatedAt: '' });
    const owner = `u-${uuid()}`; const stranger = `u-${uuid()}`; const unverified = `u-${uuid()}`;
    account(owner, 'owner@example.com', true);
    account(stranger, 'someone@example.com', true);
    account(unverified, 'owner@example.com', false);
    const redeem = (user: string, code: string) => request(app).post('/questions/redeem-coupon').set('x-demo-user', user).send({ code });

    for (const user of [stranger, unverified]) {
      expect((await redeem(user, 'test-owner-code')).status).toBe(400);
      expect(hasOwnerAccess(user)).toBe(false);
    }
    expect((await redeem(owner, 'wrong')).status).toBe(400);
    const good = await redeem(owner, 'TEST-OWNER-CODE');
    expect(good.body).toMatchObject({ granted: true, tier: 'premium' });
    expect(hasOwnerAccess(owner)).toBe(true);
    expect(matchBalanceFor(owner).availableCredits).toBe(1000);
    delete process.env.MASTER_COUPON_CODE; delete process.env.OWNER_EMAILS;
  });

  it('PALM23 makes any pack free: checked before sign-in, credited with no payment, once per account', async () => {
    const createOrder = vi.spyOn(razorpay, 'createOrder');
    const check = await request(app).get('/questions/coupon').query({ code: ' palm23 ', packId: 'diamond' });
    expect(check.status).toBe(200);
    expect(check.body).toEqual({ code: 'PALM23', percentOff: 100, priceCents: 0, free: true });

    const bad = await request(app).get('/questions/coupon').query({ code: 'NOPE', packId: 'gold' });
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('INVALID_COUPON');

    const user = `u-${uuid()}`;
    const buy = await request(app).post('/questions/purchase').set('x-demo-user', user).send({ packId: 'diamond', couponCode: 'palm23' });
    expect(buy.status).toBe(200);
    expect(buy.body.free).toBe(true);
    expect(buy.body.order).toMatchObject({ status: 'coupon_redeemed', priceCents: 0, couponCode: 'PALM23', paymentId: null });
    expect(buy.body.balance.purchasedBalance).toBe(20);
    expect(createOrder).not.toHaveBeenCalled();

    const again = await request(app).post('/questions/purchase').set('x-demo-user', user).send({ packId: 'silver', couponCode: 'PALM23' });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('COUPON_ALREADY_USED');
    const balance = await request(app).get('/questions/balance').set('x-demo-user', user);
    expect(balance.body.purchasedBalance).toBe(20);
  });

  it('an unlimited-use coupon (usesPerAccount: null) makes any pack free with no cap on uses', async () => {
    // SETU79 itself now grants free Premium directly (see routes/billing.test.ts), not a question-pack
    // discount - this covers the unlimited-uses behavior with an admin-configured code instead.
    const original = getQuestionCoupons();
    setQuestionCoupons({ ...original, UNLIMITED99: { percentOff: 100, usesPerAccount: null, active: true } });
    try {
      const createOrder = vi.spyOn(razorpay, 'createOrder');
      const user = `u-${uuid()}`;
      for (const packId of ['silver', 'gold', 'gold']) {
        const res = await request(app).post('/questions/purchase').set('x-demo-user', user).send({ packId, couponCode: 'unlimited99' });
        expect(res.status).toBe(200);
        expect(res.body.free).toBe(true);
        expect(res.body.order).toMatchObject({ status: 'coupon_redeemed', couponCode: 'UNLIMITED99', priceCents: 0 });
      }
      const balance = await request(app).get('/questions/balance').set('x-demo-user', user);
      expect(balance.body.purchasedBalance).toBe(7 + 12 + 12);
      expect(createOrder).not.toHaveBeenCalled();
    } finally {
      setQuestionCoupons(original);
    }
  });

  it('an invalid coupon on purchase is refused and never credits', async () => {
    const user = `u-${uuid()}`;
    const res = await request(app).post('/questions/purchase').set('x-demo-user', user).send({ packId: 'gold', couponCode: 'FREE100' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_COUPON');
    const balance = await request(app).get('/questions/balance').set('x-demo-user', user);
    expect(balance.body.purchasedBalance).toBe(0);
  });

  it('returns PAYMENT_NOT_CONFIGURED when Razorpay has no credentials', async () => {
    vi.spyOn(razorpay, 'createOrder').mockRejectedValue(Object.assign(new Error('not configured'), { code: 'PAYMENT_NOT_CONFIGURED' }));
    const res = await request(app).post('/questions/purchase').set('x-demo-user', `u-${uuid()}`).send({ packId: 'gold' });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('PAYMENT_NOT_CONFIGURED');
  });

  it('credits the purchased quantity to the balance only after a verified payment', async () => {
    const user = `u-${uuid()}`;
    const before = await request(app).get('/questions/balance').set('x-demo-user', user);
    expect(before.body.purchasedBalance).toBe(0);

    const { verify } = await createPaidOrder(app, user, 'gold');
    expect(verify.status).toBe(200);
    expect(verify.body.balance.purchasedBalance).toBe(12);

    const after = await request(app).get('/questions/balance').set('x-demo-user', user);
    expect(after.body.purchasedBalance).toBe(12);
  });

  it('rejects a replayed payment id (double-credit protection)', async () => {
    const user = `u-${uuid()}`;
    vi.spyOn(razorpay, 'createOrder').mockResolvedValue({ id: `order_${uuid()}`, amount: 19_900, currency: 'INR', receipt: 'r1', status: 'created' });
    vi.spyOn(razorpay, 'verifyPaymentSignature').mockReturnValue(true);

    const create = await request(app).post('/questions/purchase').set('x-demo-user', user).send({ packId: 'silver' });
    const paymentId = `pay_${uuid()}`;
    const first = await request(app).post(`/questions/purchase/${create.body.order.id}/verify-payment`).set('x-demo-user', user)
      .send({ razorpayOrderId: create.body.orderId, razorpayPaymentId: paymentId, razorpaySignature: 'sig' });
    expect(first.status).toBe(200);

    // A second order, paid with the SAME payment id (replay).
    const create2 = await request(app).post('/questions/purchase').set('x-demo-user', user).send({ packId: 'silver' });
    const second = await request(app).post(`/questions/purchase/${create2.body.order.id}/verify-payment`).set('x-demo-user', user)
      .send({ razorpayOrderId: create2.body.orderId, razorpayPaymentId: paymentId, razorpaySignature: 'sig' });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('PAYMENT_ALREADY_USED');
  });

  it('never credits on an invalid signature', async () => {
    const user = `u-${uuid()}`;
    vi.spyOn(razorpay, 'createOrder').mockResolvedValue({ id: `order_${uuid()}`, amount: 19_900, currency: 'INR', receipt: 'r1', status: 'created' });
    vi.spyOn(razorpay, 'verifyPaymentSignature').mockReturnValue(false);

    const create = await request(app).post('/questions/purchase').set('x-demo-user', user).send({ packId: 'silver' });
    const res = await request(app).post(`/questions/purchase/${create.body.order.id}/verify-payment`).set('x-demo-user', user)
      .send({ razorpayOrderId: create.body.orderId, razorpayPaymentId: `pay_${uuid()}`, razorpaySignature: 'bad' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PAYMENT_VERIFICATION_FAILED');

    const balance = await request(app).get('/questions/balance').set('x-demo-user', user);
    expect(balance.body.purchasedBalance).toBe(0);
  });
});
