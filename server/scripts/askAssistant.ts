/**
 * Asks the assistant one question with the real AI, as a Premium user would, and prints the answer, the tokens used
 * and what it cost. Spends real money (a fraction of a paisa to a few paise per question).
 *
 *   npx tsx scripts/askAssistant.ts user@example.com "how will my meeting go today?" [--prompt]
 */
import 'dotenv/config';
import { AnthropicProvider } from '../src/ai/anthropicProvider';
import { SanitizingProvider } from '../src/ai/sanitizingProvider';
import { AiProvider } from '../src/ai/types';
import { estimateCostInr } from '../src/ai/budget';
import { buildAssistantReply } from '../src/assistant/responseBuilder';
import { DEFAULT_ASSISTANT_CONFIG } from '../src/data/assistantConfig';
import { findAccountByEmail } from '../src/data/store';

async function main() {
  const [email, question] = process.argv.slice(2);
  const account = findAccountByEmail(email ?? '');
  if (!account || !question) throw new Error('Usage: askAssistant.ts <account email> "<question>" [--prompt]');

  const inner = new SanitizingProvider(new AnthropicProvider());
  const calls: { input: number; output: number; system: string }[] = [];
  const recording: AiProvider = {
    ...inner,
    complete: async (messages, options) => {
      const call = { input: 0, output: 0, system: messages[0]?.content ?? '' };
      calls.push(call);
      return inner.complete(messages, { ...options, onUsage: (u) => { call.input = u.inputTokens; call.output = u.outputTokens; } } as typeof options);
    },
  } as AiProvider;

  const started = Date.now();
  const result = await buildAssistantReply(account.id, question, [{ role: 'user', content: question, createdAt: new Date().toISOString() }], recording, { ...DEFAULT_ASSISTANT_CONFIG });
  const input = calls.reduce((n, c) => n + c.input, 0);
  const output = calls.reduce((n, c) => n + c.output, 0);

  if (process.argv.includes('--prompt')) console.log('--- SYSTEM PROMPT ---\n' + calls.map((c) => c.system).join('\n=====\n'));
  console.log('--- ANSWER ---\n' + result.reply);
  console.log(`\n--- USAGE ---\nAI calls: ${calls.length}, input tokens: ${input}, output tokens (incl. thinking): ${output}`);
  console.log(`Cost: Rs ${estimateCostInr(input, output, true, 'anthropic').toFixed(4)}, time: ${((Date.now() - started) / 1000).toFixed(1)}s`);
}

main().then(() => process.exit(0)).catch((err) => { console.error(err.message); process.exit(1); });
