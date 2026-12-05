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

  it('lists the three configured packs with their configured discounts', async () => {
    const res = await request(app).get('/questions/packages');
    expect(res.status).toBe(200);
    const ids = res.body.items.map((p: any) => p.id);
    expect(ids).toEqual(['silver', 'gold', 'diamond']);
    expect(res.body.items.find((p: any) => p.id === 'diamond').badge).toBe('BEST_VALUE');
    for (const p of res.body.items) expect(p.discountPercent).toBeGreaterThan(0);
  });

  it('redeems the master coupon code as permanent free premium access, and rejects a wrong code', async () => {
    const user = `u-${uuid()}`;
    const bad = await request(app).post('/questions/redeem-coupon').set('x-demo-user', user).send({ code: 'NOT-REAL' });
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('INVALID_COUPON');

    const good = await request(app).post('/questions/redeem-coupon').set('x-demo-user', user).send({ code: 'sanskar23' });
    expect(good.status).toBe(200);
    expect(good.body.granted).toBe(true);
    expect(good.body.tier).toBe('premium');

    const balance = await request(app).get('/questions/balance').set('x-demo-user', user);
    expect(balance.body.tier).toBe('premium');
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
