import express from 'express';
import request from 'supertest';
import { v4 as uuid } from 'uuid';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { buildMatchingRouter } from './matching';
import { attachAuthContext } from '../auth/middleware';
import { MockProvider } from '../ai/mockProvider';
import { birthProfiles } from '../data/store';
import { computeNatalSummary } from '../astrology/engine';
import { adminAdjustMatchCredits } from '../matchWallet/wallet';
import * as razorpay from '../payments/razorpay';

function buildApp() {
  const app = express();
  app.use(express.json({ verify: (req: any, _res, buf) => { req.rawBody = buf; } }));
  app.use(attachAuthContext);
  app.use('/matching', buildMatchingRouter(new MockProvider()));
  return app;
}

function seedOwnProfile(userId: string, birthTime: string | null = '10:30:00') {
  const birthDate = '1995-06-15';
  birthProfiles.set(userId, {
    userId,
    birthDate,
    birthTime,
    birthPlace: 'Mumbai, India',
    birthLatitude: 19.076,
    birthLongitude: 72.8777,
    preferredSystem: 'vedic',
    timezone: 'Asia/Kolkata',
    natal: computeNatalSummary(birthDate, birthTime, 'Asia/Kolkata'),
    updatedAt: new Date().toISOString(),
  });
}

const newProfilePayload = {
  firstName: 'Asha', lastName: 'Rao', gender: 'woman', birthDate: '1997-03-20',
  birthTimeKnown: true, birthTime: '08:15:00', birthPlace: 'Delhi, India',
  latitude: 28.7041, longitude: 77.1025, timezone: 'Asia/Kolkata', relationshipToUser: 'partner',
};

describe('routes/matching', () => {
  let app: express.Express;
  beforeEach(() => {
    app = buildApp();
    vi.restoreAllMocks();
  });

  it('lists supported match types as an array', async () => {
    const res = await request(app).get('/matching/types');
    expect(res.status).toBe(200);
    expect(res.body.items.map((t: any) => t.id)).toEqual(['marriage_kundali']);
  });

  it('returns configured match packages', async () => {
    const res = await request(app).get('/matching/packages');
    expect(res.status).toBe(200);
    expect(res.body.items.map((p: any) => p.id)).toEqual(['silver', 'gold', 'diamond']);
  });

  it('creates a second profile with required fields, never fabricating a birth time when unknown', async () => {
    const user = `u-${uuid()}`;
    const res = await request(app).post('/matching/profiles').set('x-demo-user', user)
      .send({ ...newProfilePayload, birthTimeKnown: false, birthTime: undefined });
    expect(res.status).toBe(201);
    expect(res.body.profile.birthTimeKnown).toBe(false);
    expect(res.body.profile.birthTime).toBeNull();
  });

  it('rejects compatibility without enough credits (402), without ever running a calculation', async () => {
    const user = `u-${uuid()}`;
    seedOwnProfile(user);
    const res = await request(app).post('/matching/compatibility').set('x-demo-user', user)
      .send({ matchType: 'marriage_kundali', newProfile: newProfilePayload });
    expect(res.status).toBe(402);
    expect(res.body.code).toBe('INSUFFICIENT_CREDITS');
  });

  it('rejects an invalid match type with a 400', async () => {
    const user = `u-${uuid()}`;
    seedOwnProfile(user);
    adminAdjustMatchCredits(user, 1, 'test');
    const res = await request(app).post('/matching/compatibility').set('x-demo-user', user)
      .send({ matchType: 'not_a_real_type', newProfile: newProfilePayload });
    expect(res.status).toBe(400);
  });

  it('runs a full compatibility report end to end, charges exactly one credit, and a later open costs nothing', async () => {
    const user = `u-${uuid()}`;
    seedOwnProfile(user);
    adminAdjustMatchCredits(user, 1, 'test');

    const res = await request(app).post('/matching/compatibility').set('x-demo-user', user)
      .send({ matchType: 'marriage_kundali', newProfile: newProfilePayload });
    expect(res.status).toBe(201);
    expect(res.body.report.reportStatus).toBe('completed');
    expect(res.body.report.calculationResult.gunaMilan.totalMax).toBe(36);
    expect(res.body.balance.availableCredits).toBe(0);

    const balance = await request(app).get('/matching/credits').set('x-demo-user', user);
    expect(balance.body.availableCredits).toBe(0);

    const reportId = res.body.report.id;
    const reopen = await request(app).get(`/matching/reports/${reportId}`).set('x-demo-user', user);
    expect(reopen.status).toBe(200);
    // Opening a past report is a pure read - balance is unaffected.
    const balanceAfterOpen = await request(app).get('/matching/credits').set('x-demo-user', user);
    expect(balanceAfterOpen.body.availableCredits).toBe(0);
  });

  it('produces a report with unavailable sub-scores propagated, not blocked, when birth time is unknown', async () => {
    const user = `u-${uuid()}`;
    seedOwnProfile(user, null); // own birth time unknown
    adminAdjustMatchCredits(user, 1, 'test');

    const res = await request(app).post('/matching/compatibility').set('x-demo-user', user)
      .send({ matchType: 'marriage_kundali', newProfile: newProfilePayload });
    expect(res.status).toBe(201);
    expect(res.body.report.reportStatus).toBe('completed');
    expect(res.body.report.calculationResult.dataQuality.profileABirthTimeKnown).toBe(false);
    expect(res.body.report.calculationResult.bhavaMilan.unavailableMax).toBeGreaterThan(0);
  });

  it('a user cannot fetch another user\'s report by id (404, not a leak)', async () => {
    const owner = `u-${uuid()}`;
    const other = `u-${uuid()}`;
    seedOwnProfile(owner);
    adminAdjustMatchCredits(owner, 1, 'test');
    const created = await request(app).post('/matching/compatibility').set('x-demo-user', owner)
      .send({ matchType: 'marriage_kundali', newProfile: newProfilePayload });

    const res = await request(app).get(`/matching/reports/${created.body.report.id}`).set('x-demo-user', other);
    expect(res.status).toBe(404);
  });

  it('duplicate idempotency key on compatibility submit does not double-charge', async () => {
    const user = `u-${uuid()}`;
    seedOwnProfile(user);
    adminAdjustMatchCredits(user, 2, 'test');
    const key = 'submit-key-1';

    const first = await request(app).post('/matching/compatibility').set('x-demo-user', user)
      .send({ matchType: 'marriage_kundali', newProfile: newProfilePayload, idempotencyKey: key });
    expect(first.status).toBe(201);

    const second = await request(app).post('/matching/compatibility').set('x-demo-user', user)
      .send({ matchType: 'marriage_kundali', newProfile: newProfilePayload, idempotencyKey: key });
    expect(second.status).toBe(409);

    const balance = await request(app).get('/matching/credits').set('x-demo-user', user);
    expect(balance.body.availableCredits).toBe(1); // only the first charge took effect
  });

  it('purchase + verify-payment credits the wallet idempotently against a duplicate verify call', async () => {
    vi.spyOn(razorpay, 'createOrder').mockResolvedValue({ id: `order_${uuid()}`, amount: 149_900, currency: 'INR', receipt: 'r1', status: 'created' });
    vi.spyOn(razorpay, 'verifyPaymentSignature').mockReturnValue(true);

    const user = `u-${uuid()}`;
    const purchase = await request(app).post('/matching/packages/purchase').set('x-demo-user', user).send({ packageId: 'silver' });
    expect(purchase.status).toBe(200);
    const orderId = purchase.body.order.id;
    const paymentId = `pay_${uuid()}`;

    const verify1 = await request(app).post('/matching/packages/verify-payment').set('x-demo-user', user)
      .send({ orderId, razorpayOrderId: purchase.body.orderId, razorpayPaymentId: paymentId, razorpaySignature: 'sig' });
    expect(verify1.status).toBe(200);
    expect(verify1.body.balance.availableCredits).toBe(1);

    // Simulate a retried verify call reusing the already-used payment id via a fresh order.
    const purchase2 = await request(app).post('/matching/packages/purchase').set('x-demo-user', user).send({ packageId: 'silver' });
    vi.spyOn(razorpay, 'createOrder').mockResolvedValue({ id: `order_${uuid()}`, amount: 149_900, currency: 'INR', receipt: 'r2', status: 'created' });
    const verify2 = await request(app).post('/matching/packages/verify-payment').set('x-demo-user', user)
      .send({ orderId: purchase2.body.order.id, razorpayOrderId: purchase2.body.orderId, razorpayPaymentId: paymentId, razorpaySignature: 'sig' });
    expect(verify2.status).toBe(409);
    expect(verify2.body.code).toBe('PAYMENT_ALREADY_USED');

    const balance = await request(app).get('/matching/credits').set('x-demo-user', user);
    expect(balance.body.availableCredits).toBe(1); // not double-credited
  });

  it('sells exactly three packs: Silver (1 report, Rs 1499), Gold (2 reports, Rs 1699), Diamond (4 reports, Rs 1999)', async () => {
    const res = await request(app).get('/matching/packages');
    expect(res.body.items.map((p: any) => [p.id, p.credits, p.priceCents])).toEqual([
      ['silver', 1, 149900], ['gold', 2, 169900], ['diamond', 4, 199900],
    ]);
  });

  it('credits 4 reports for the diamond pack', async () => {
    vi.spyOn(razorpay, 'createOrder').mockResolvedValue({ id: `order_${uuid()}`, amount: 199_900, currency: 'INR', receipt: 'r3', status: 'created' });
    vi.spyOn(razorpay, 'verifyPaymentSignature').mockReturnValue(true);
    const user = `u-${uuid()}`;
    const purchase = await request(app).post('/matching/packages/purchase').set('x-demo-user', user).send({ packageId: 'diamond' });
    expect(purchase.status).toBe(200);
    const verify = await request(app).post('/matching/packages/verify-payment').set('x-demo-user', user)
      .send({ orderId: purchase.body.order.id, razorpayOrderId: purchase.body.orderId, razorpayPaymentId: `pay_${uuid()}`, razorpaySignature: 'sig' });
    expect(verify.body.balance.availableCredits).toBe(4);
  });

  it('builds the printable report document for a completed report, and only for its owner', async () => {
    const user = `u-${uuid()}`;
    seedOwnProfile(user);
    adminAdjustMatchCredits(user, 1, 'test');
    const created = await request(app).post('/matching/compatibility').set('x-demo-user', user)
      .send({ matchType: 'marriage_kundali', newProfile: newProfilePayload });
    expect(created.status).toBe(201);
    const id = created.body.report.id;

    const doc = await request(app).get(`/matching/reports/${id}/document`).set('x-demo-user', user);
    expect(doc.status).toBe(200);
    expect(doc.body.filename).toMatch(/\.pdf$/);
    expect(doc.body.html).toContain('Marriage Compatibility');
    expect(doc.body.html).toContain('Guna Milan');
    expect(doc.body.html).toContain('Asha Rao');
    expect(doc.body.html).toContain('Janam kundali (D1)');

    const stranger = await request(app).get(`/matching/reports/${id}/document`).set('x-demo-user', `u-${uuid()}`);
    expect(stranger.status).toBe(404);
  });
});
