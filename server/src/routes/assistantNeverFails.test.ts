import express from 'express';
import request from 'supertest';
import { v4 as uuid } from 'uuid';
import { describe, expect, it } from 'vitest';
import { buildAssistantRouter } from './assistant';
import { attachAuthContext } from '../auth/middleware';
import { userPlans } from '../data/store';
import { creditPurchase } from '../questionWallet/wallet';
import type { AiProvider } from '../ai/types';

const brokenAi = { complete: async () => { throw new Error('AI is down'); } } as unknown as AiProvider;

function app() {
  const a = express();
  a.use(express.json());
  a.use(attachAuthContext);
  a.use('/assistant', buildAssistantRouter(brokenAi));
  return a;
}

describe('the chat never fails', () => {
  it('answers from built-in knowledge when the AI is down, and counts the question', async () => {
    const a = app();
    const user = `u-${uuid()}`;
    userPlans.set(user, { userId: user, tier: 'premium' });
    creditPurchase(user, 3, `order-${user}`);
    const res = await request(a).post('/assistant/message').set('x-demo-user', user).send({ conversationId: null, message: 'tell me a joke' });
    expect(res.status).toBe(200);
    expect(res.body.reply.length).toBeGreaterThan(10);
    expect(res.body.reply).not.toMatch(/went wrong|ran into an issue|try again/i);
    expect(res.body.questionBalance.totalUsed).toBe(1);
  });

  it('gives a real reply to odd input on the free plan', async () => {
    const a = app();
    for (const message of ['??', 'ok', 'asdfgh', 'meri shaadi kab hogi', 'will I win the lottery', 'what is the capital of France']) {
      const res = await request(a).post('/assistant/message').set('x-demo-user', `u-${uuid()}`).send({ conversationId: null, message });
      expect(res.status, message).toBe(200);
      expect(res.body.reply.length, message).toBeGreaterThan(20);
    }
  });
});
