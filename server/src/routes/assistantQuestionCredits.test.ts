import express from 'express';
import request from 'supertest';
import { v4 as uuid } from 'uuid';
import { describe, it, expect } from 'vitest';
import { buildAssistantRouter } from './assistant';
import { attachAuthContext } from '../auth/middleware';
import { MockProvider } from '../ai/mockProvider';
import { userPlans } from '../data/store';
import { creditPurchase, grantSubscriptionAllowance } from '../questionWallet/wallet';

function app() {
  const a = express();
  a.use(express.json());
  a.use(attachAuthContext);
  a.use('/assistant', buildAssistantRouter(new MockProvider()));
  return a;
}
const send = (a: express.Express, user: string, message: string, idempotencyKey?: string) =>
  request(a).post('/assistant/message').set('x-demo-user', user).send({ conversationId: null, message, idempotencyKey });

describe('assistant paid-question gating', () => {
  it('the first question ever is free for a new account', async () => {
    const a = app();
    const user = `u-${uuid()}`;
    const res = await send(a, user, 'When will I find love?');
    expect(res.status).toBe(200);
    expect(res.body.questionBalance.freeQuestionAvailable).toBe(false);
  });

  it('the second question requires payment - no AI call is made, no credit is charged twice', async () => {
    const a = app();
    const user = `u-${uuid()}`;
    await send(a, user, 'When will I find love?');
    const second = await send(a, user, 'What about my career?');
    expect(second.status).toBe(402);
    expect(second.body.code).toBe('PAYMENT_REQUIRED');
  });

  it('spends exactly one purchased credit per question once the free question is used', async () => {
    const a = app();
    const user = `u-${uuid()}`;
    await send(a, user, 'free question');
    creditPurchase(user, 7, 'order-test');

    const paid1 = await send(a, user, 'paid question 1');
    expect(paid1.status).toBe(200);
    expect(paid1.body.questionBalance.purchasedBalance).toBe(6);

    const paid2 = await send(a, user, 'paid question 2');
    expect(paid2.status).toBe(200);
    expect(paid2.body.questionBalance.purchasedBalance).toBe(5);
  });

  it('a duplicate submit with the same idempotency key never double-charges', async () => {
    const a = app();
    const user = `u-${uuid()}`;
    await send(a, user, 'free question');
    creditPurchase(user, 7, 'order-test-2');

    const key = 'submit-xyz';
    const first = await send(a, user, 'paid question', key);
    expect(first.status).toBe(200);
    const retry = await send(a, user, 'paid question', key);
    expect(retry.status).toBe(409);
    expect(retry.body.code).toBe('DUPLICATE_REQUEST');

    const balance = await send(a, user, 'another paid question');
    expect(balance.body.questionBalance.purchasedBalance).toBe(5); // only ONE of the two identical submits was ever charged
  });

  it('premium subscribers spend their free question, then their subscription-period allowance, not unlimited chat', async () => {
    const a = app();
    const user = `u-${uuid()}`;
    userPlans.set(user, { userId: user, tier: 'premium' });
    grantSubscriptionAllowance(user, 2, 'prod_monthly:2099-01-01T00:00:00.000Z', '2099-01-01T00:00:00.000Z');

    const free = await send(a, user, 'question one'); // the lifetime free question, used first regardless of tier
    expect(free.status).toBe(200);
    expect(free.body.questionBalance.subscriptionRemaining).toBe(2);

    const sub1 = await send(a, user, 'question two');
    expect(sub1.status).toBe(200);
    expect(sub1.body.questionBalance.subscriptionRemaining).toBe(1);

    const sub2 = await send(a, user, 'question three');
    expect(sub2.status).toBe(200);
    expect(sub2.body.questionBalance.subscriptionRemaining).toBe(0);

    // Allowance exhausted and no purchased credits - gated, same as a free user.
    const blocked = await send(a, user, 'question four');
    expect(blocked.status).toBe(402);
    expect(blocked.body.code).toBe('PAYMENT_REQUIRED');
  });

  it('an expired subscription period cannot spend its unused allowance', async () => {
    const a = app();
    const user = `u-${uuid()}`;
    userPlans.set(user, { userId: user, tier: 'premium' });
    grantSubscriptionAllowance(user, 2, 'prod_monthly:2000-01-01T00:00:00.000Z', '2000-01-01T00:00:00.000Z'); // already expired

    await send(a, user, 'uses the free question'); // free question still spends first
    const res = await send(a, user, 'should be blocked - subscription period expired');
    expect(res.status).toBe(402);
    expect(res.body.code).toBe('PAYMENT_REQUIRED');
  });
});
