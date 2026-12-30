import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { needsLogin, requireLoginForServices } from './loginGate';

describe('login required for services', () => {
  it('gates every service action and every purchase', () => {
    for (const p of ['/palm/readings', '/tarot/readings', '/assistant/message', '/wellness/mood', '/astrology/kundli',
      '/questions/purchase', '/matching/packages/purchase', '/matching/compatibility', '/soulmate/orders',
      '/billing/confirm-purchase', '/vastu/properties', '/gemstone/reports', '/companion/message', '/PALM/Readings/']) {
      expect(needsLogin('POST', p), p).toBe(true);
    }
    expect(needsLogin('GET', '/tarot/daily')).toBe(true);
  });

  it('leaves setup, plain reads, sign-in and webhooks open', () => {
    for (const p of ['/astrology/identity', '/astrology/profile', '/questions/webhook', '/soulmate/webhook',
      '/matching/packages/webhook', '/billing/funnel-event', '/auth/google', '/streak/checkin']) {
      expect(needsLogin('POST', p), p).toBe(false);
    }
    expect(needsLogin('PATCH', '/astrology/onboarding-draft')).toBe(false);
    expect(needsLogin('GET', '/billing/plans')).toBe(false);
    expect(needsLogin('GET', '/astrology/profile')).toBe(false);
    // Home's daily-guidance preview is free for guests who've already
    // entered birth details - only the full detail screen gates on account.
    expect(needsLogin('GET', '/astrology/daily')).toBe(false);
    expect(needsLogin('GET', '/astrology/daily/week')).toBe(false);
  });

  it('answers guests with ACCOUNT_REQUIRED and lets accounts through', async () => {
    const make = (isGuest: boolean) => {
      const app = express();
      app.use((req, _res, next) => { req.auth = { userId: 'u', isGuest }; next(); });
      app.use(requireLoginForServices);
      app.post('/tarot/readings', (_req, res) => res.json({ ok: true }));
      return app;
    };
    const guest = await request(make(true)).post('/tarot/readings');
    expect(guest.status).toBe(401);
    expect(guest.body.code).toBe('ACCOUNT_REQUIRED');
    expect((await request(make(false)).post('/tarot/readings')).status).toBe(200);
  });
});
