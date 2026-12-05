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

  it('lists the two packs at their real prices, with no made-up discount', async () => {
    const res = await request(app).get('/questions/packages');
    expect(res.status).toBe(200);
    expect(res.body.items.map((p: any) => [p.id, p.questions, p.priceCents])).toEqual([['silver', 3, 29_900], ['gold', 5, 39_900]]);
    expect(res.body.items.find((p: any) => p.id === 'gold').badge).toBe('BEST_VALUE');
    for (const p of res.body.items) expect([p.discountPercent, p.originalPriceCents, p.couponCode]).toEqual([0, null, null]);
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
    expect(verify.body.balance.purchasedBalance).toBe(5);

    const after = await request(app).get('/questions/balance').set('x-demo-user', user);
    expect(after.body.purchasedBalance).toBe(5);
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
