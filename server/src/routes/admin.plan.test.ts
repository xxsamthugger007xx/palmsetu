import express from 'express';
import request from 'supertest';
import { describe, it, expect, beforeEach } from 'vitest';
import { buildAdminRouter, handleAdminLogin } from './admin';
import { MockProvider } from '../ai/mockProvider';
import { createAdminUser } from '../auth/adminAuth';
import { accountsById, userIdentities, userPlans } from '../data/store';

function buildApp() {
  const app = express();
  app.use(express.json());
  app.post('/admin/login', handleAdminLogin);
  app.use('/admin', buildAdminRouter(new MockProvider()));
  return app;
}

async function loginAs(app: express.Express, email: string, password: string): Promise<string> {
  const res = await request(app).post('/admin/login').send({ email, password });
  expect(res.status).toBe(200);
  return res.body.token;
}

describe('POST /admin/users/:userId/plan', () => {
  let app: express.Express;
  let superToken: string;
  let viewerToken: string;
  let userId: string;

  beforeEach(async () => {
    app = buildApp();

    const superEmail = `super-plan-${Date.now()}@test.solune`;
    await createAdminUser(superEmail, 'super-secret-password-123', 'super_admin');
    superToken = await loginAs(app, superEmail, 'super-secret-password-123');

    const viewerEmail = `viewer-plan-${Date.now()}@test.solune`;
    await createAdminUser(viewerEmail, 'viewer-secret-password-123', 'viewer');
    viewerToken = await loginAs(app, viewerEmail, 'viewer-secret-password-123');

    userId = `test-user-${Date.now()}`;
    accountsById.set(userId, { id: userId, email: `${userId}@test.solune`, createdAt: new Date().toISOString() } as any);
    userIdentities.set(userId, { userId, focus: [] } as any);
    userPlans.set(userId, { userId, tier: 'free' });
  });

  it('grants premium when a valid reason is given, and it is reflected in getUserTier', async () => {
    const res = await request(app)
      .post(`/admin/users/${userId}/plan`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ tier: 'premium', reason: 'QA testing the new assistant timing feature' });
    expect(res.status).toBe(200);
    expect(res.body.plan.tier).toBe('premium');
    expect(userPlans.get(userId)?.tier).toBe('premium');
  });

  it('revokes premium back to free', async () => {
    userPlans.set(userId, { userId, tier: 'premium' });
    const res = await request(app)
      .post(`/admin/users/${userId}/plan`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ tier: 'free', reason: 'Done testing, reverting' });
    expect(res.status).toBe(200);
    expect(res.body.plan.tier).toBe('free');
    expect(userPlans.get(userId)?.tier).toBe('free');
  });

  it('rejects a missing/too-short reason', async () => {
    const res = await request(app)
      .post(`/admin/users/${userId}/plan`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ tier: 'premium', reason: 'hi' });
    expect(res.status).toBe(400);
    expect(userPlans.get(userId)?.tier).toBe('free');
  });

  it('rejects an invalid tier value', async () => {
    const res = await request(app)
      .post(`/admin/users/${userId}/plan`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ tier: 'enterprise', reason: 'testing invalid tier' });
    expect(res.status).toBe(400);
  });

  it('rejects a non-super_admin role', async () => {
    const res = await request(app)
      .post(`/admin/users/${userId}/plan`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ tier: 'premium', reason: 'should not be allowed' });
    expect(res.status).toBe(403);
    expect(userPlans.get(userId)?.tier).toBe('free');
  });

  it('404s for an unknown PSU- display id (resolveUserParam finds no match)', async () => {
    const res = await request(app)
      .post(`/admin/users/PSU-99999999/plan`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ tier: 'premium', reason: 'testing unknown user' });
    expect(res.status).toBe(404);
  });
});
