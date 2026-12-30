import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { v4 as uuid } from 'uuid';
import { buildBillingRouter } from './billing';
import { attachAuthContext } from '../auth/middleware';
import { signGuestToken } from '../auth/tokens';
import { getUserTier, transactions, userPlans } from '../data/store';
import { isOverBudget, capFor, addSpend } from '../ai/budget';
import { balanceFor } from '../questionWallet/wallet';

const app = express();
app.use(express.json());
app.use(attachAuthContext);
app.use('/billing', buildBillingRouter());

const guestId = () => `guest-${uuid()}`;
const bearer = (id: string) => ({ Authorization: `Bearer ${signGuestToken(id)}` });
const rc = (entitlement: object | null, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ subscriber: { entitlements: entitlement ? { premium: entitlement } : {} } }), { status }));

beforeEach(() => { process.env.REVENUECAT_SECRET_API_KEY = 'rc_secret'; });
afterEach(() => { vi.restoreAllMocks(); delete process.env.REVENUECAT_SECRET_API_KEY; });

describe('POST /billing/confirm-purchase', () => {
  it('503 BILLING_NOT_CONFIGURED when the server has no RevenueCat key', async () => {
    delete process.env.REVENUECAT_SECRET_API_KEY;
    const r = await request(app).post('/billing/confirm-purchase').set(bearer(guestId())).send({});
    expect(r.status).toBe(503); expect(r.body.code).toBe('BILLING_NOT_CONFIGURED');
  });

  it('402 NOT_ENTITLED when RevenueCat shows no active premium entitlement, and grants nothing', async () => {
    const id = guestId(); rc(null);
    const r = await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({});
    expect(r.status).toBe(402); expect(r.body.code).toBe('NOT_ENTITLED');
    expect(getUserTier(id)).toBe('free');
  });

  it('402 for an entitlement that has already expired', async () => {
    const id = guestId(); rc({ expires_date: new Date(Date.now() - 86_400_000).toISOString(), product_identifier: 'palmsetu_premium_monthly' });
    expect((await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({})).status).toBe(402);
    expect(getUserTier(id)).toBe('free');
  });

  it('502 VERIFICATION_FAILED when RevenueCat errors, and grants nothing', async () => {
    const id = guestId(); rc(null, 500);
    const r = await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({});
    expect(r.status).toBe(502); expect(r.body.code).toBe('VERIFICATION_FAILED');
    expect(getUserTier(id)).toBe('free');
  });

  it('grants Premium for an active entitlement, maps the plan from the product id, and records ONE transaction even if called again', async () => {
    const id = guestId();
    rc({ expires_date: new Date(Date.now() + 30 * 86_400_000).toISOString(), purchase_date: new Date().toISOString(), product_identifier: 'palmsetu_premium_annual' });
    const first = await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({});
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ tier: 'premium', planId: 'annual' });
    expect(getUserTier(id)).toBe('premium');
    const second = await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({}); // app-open re-check
    expect(second.status).toBe(200);
    expect(transactions.filter((t: any) => t.userId === id && t.feature === 'premium_subscription').length).toBe(1);
    userPlans.delete(id);
  });

  it('asks RevenueCat about the signed-in user, never a client-supplied id, and treats no-expiry (lifetime) entitlements as active', async () => {
    const id = guestId();
    const f = rc({ expires_date: null, product_identifier: 'palmsetu_premium_monthly' });
    await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({ appUserId: 'someone-elses-id' });
    expect(String(f.mock.calls[0][0])).toContain(encodeURIComponent(id));
    expect(String(f.mock.calls[0][0])).not.toContain('someone-elses-id');
    expect(getUserTier(id)).toBe('premium');
    userPlans.delete(id);
  });

  it('a purchase puts the user under the monthly AI cap, and the cap releases the moment Premium ends', async () => {
    const id = guestId();
    rc({ expires_date: new Date(Date.now() + 86_400_000).toISOString(), product_identifier: 'palmsetu_premium_monthly' });
    await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({});
    addSpend(id, 150);
    expect(isOverBudget(id)).toBe(true);
    expect(capFor(id)).toMatchObject({ limitInr: 100, free: false });
    userPlans.delete(id);
    expect(capFor(id)).toMatchObject({ limitInr: 25, free: true }); // back to the smaller free allowance
    addSpend(id, -140); // 10 left in the month: under the free allowance
    expect(isOverBudget(id)).toBe(false);
  });
});

describe('POST /billing/confirm-purchase grants the per-billing-period question allowance', () => {
  it('grants the exact allowance for the plan the product id maps to', async () => {
    const id = guestId();
    rc({ expires_date: new Date(Date.now() + 86_400_000).toISOString(), purchase_date: new Date().toISOString(), product_identifier: 'palmsetu_premium_quarterly' });
    const r = await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({});
    expect(r.status).toBe(200);
    expect(balanceFor(id).subscriptionRemaining).toBe(5); // quarterly = 5, not a monthly-recurring 2
    userPlans.delete(id);
  });

  it('a repeated app-open re-check within the SAME period never re-grants (no monthly reset for quarterly/annual)', async () => {
    const id = guestId();
    const expires = new Date(Date.now() + 86_400_000).toISOString();
    rc({ expires_date: expires, purchase_date: new Date().toISOString(), product_identifier: 'palmsetu_premium_annual' });
    await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({});
    expect(balanceFor(id).subscriptionRemaining).toBe(10);

    // Simulate having spent some, then RevenueCat re-confirming the SAME period again.
    balanceFor(id); // no-op read, just documenting state before
    await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({}); // same expires_date -> same period
    expect(balanceFor(id).subscriptionRemaining).toBe(10); // unchanged, not reset/re-added
    userPlans.delete(id);
  });

  it('a renewal (new expires_date) grants the fresh period allowance and drops the old period\'s leftover', async () => {
    const id = guestId();
    rc({ expires_date: new Date(Date.now() + 86_400_000).toISOString(), purchase_date: new Date().toISOString(), product_identifier: 'palmsetu_premium_monthly' });
    await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({});
    expect(balanceFor(id).subscriptionRemaining).toBe(2);

    // Renewal: RevenueCat now reports a later expires_date.
    rc({ expires_date: new Date(Date.now() + 60 * 86_400_000).toISOString(), purchase_date: new Date().toISOString(), product_identifier: 'palmsetu_premium_monthly' });
    await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({});
    expect(balanceFor(id).subscriptionRemaining).toBe(2); // fresh 2, not 2+2
    userPlans.delete(id);
  });

  it('a mid-cycle plan change (different product) reconciles to the new plan\'s allowance without double-granting', async () => {
    const id = guestId();
    rc({ expires_date: new Date(Date.now() + 86_400_000).toISOString(), purchase_date: new Date().toISOString(), product_identifier: 'palmsetu_premium_monthly' });
    await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({});
    expect(balanceFor(id).subscriptionRemaining).toBe(2);

    rc({ expires_date: new Date(Date.now() + 90 * 86_400_000).toISOString(), purchase_date: new Date().toISOString(), product_identifier: 'palmsetu_premium_annual' });
    await request(app).post('/billing/confirm-purchase').set(bearer(id)).send({});
    expect(balanceFor(id).subscriptionRemaining).toBe(10); // upgraded plan's allowance, not 2+10
    userPlans.delete(id);
  });
});

describe('POST /billing/validate-coupon - public free-Premium promo codes', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('SETU79 grants real Premium immediately, no purchase or RevenueCat call involved', async () => {
    const id = guestId();
    expect(getUserTier(id)).toBe('free');
    const r = await request(app).post('/billing/validate-coupon').set(bearer(id)).send({ code: 'setu79', planId: 'monthly' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ valid: true, freePremium: true, discountPercent: 100 });
    expect(getUserTier(id)).toBe('premium');
    expect(userPlans.get(id)).toMatchObject({ tier: 'premium', status: 'active', coupon: 'promo' });
    expect(balanceFor(id).subscriptionRemaining).toBeGreaterThan(0);
    userPlans.delete(id);
  });

  it('redeeming SETU79 again is a harmless no-op, not an error', async () => {
    const id = guestId();
    await request(app).post('/billing/validate-coupon').set(bearer(id)).send({ code: 'SETU79', planId: 'monthly' });
    const again = await request(app).post('/billing/validate-coupon').set(bearer(id)).send({ code: 'SETU79', planId: 'monthly' });
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({ valid: true, freePremium: true });
    expect(getUserTier(id)).toBe('premium');
    userPlans.delete(id);
  });

  it('an unknown code falls through to the ordinary percentage-coupon validation, not freePremium', async () => {
    const id = guestId();
    const r = await request(app).post('/billing/validate-coupon').set(bearer(id)).send({ code: 'NOTREALCODE', planId: 'monthly' });
    expect(r.status).toBe(200);
    expect(r.body.valid).toBe(false);
    expect(r.body.freePremium).toBeUndefined();
    expect(getUserTier(id)).toBe('free');
  });
});

describe('billing read endpoints', () => {
  it('status reflects the real plan; plans are served from the backend', async () => {
    const id = guestId();
    expect((await request(app).get('/billing/status').set(bearer(id))).body.tier).toBe('free');
    userPlans.set(id, { userId: id, tier: 'premium', planId: 'monthly', status: 'active' } as any);
    expect((await request(app).get('/billing/status').set(bearer(id))).body).toMatchObject({ tier: 'premium', planId: 'monthly' });
    const plans = await request(app).get('/billing/plans');
    expect(plans.body.plans.map((p: any) => p.id).sort()).toEqual(['annual', 'monthly', 'quarterly']);
    userPlans.delete(id);
  });

  it('configured reflects whether the server key exists', async () => {
    expect((await request(app).get('/billing/configured')).body).toEqual({ configured: true });
    delete process.env.REVENUECAT_SECRET_API_KEY;
    expect((await request(app).get('/billing/configured')).body).toEqual({ configured: false });
  });
});
