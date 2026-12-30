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

describe('conversation history', () => {
  it('saves the first question and answer of a new conversation', async () => {
    const a = app();
    const user = `u-${uuid()}`;
    userPlans.set(user, { userId: user, tier: 'premium' });
    creditPurchase(user, 3, `order-${user}`);

    const first = await request(a).post('/assistant/message').set('x-demo-user', user).send({ conversationId: null, message: 'What is a dasha?' });
    expect(first.status).toBe(200);
    const id = first.body.conversationId;

    const detail = await request(a).get(`/assistant/conversations/${id}`).set('x-demo-user', user);
    expect(detail.body.messages.map((m: { role: string }) => m.role)).toEqual(['user', 'assistant']);
    expect(detail.body.messages[0].content).toBe('What is a dasha?');

    const list = await request(a).get('/assistant/conversations').set('x-demo-user', user);
    expect(list.body.items[0]).toMatchObject({ id, messageCount: 2, lastMessage: first.body.reply });

    // A follow-up appends to the same conversation instead of starting over.
    await request(a).post('/assistant/message').set('x-demo-user', user).send({ conversationId: id, message: 'And my career?' });
    const after = await request(a).get(`/assistant/conversations/${id}`).set('x-demo-user', user);
    expect(after.body.messages).toHaveLength(4);
  });
});
