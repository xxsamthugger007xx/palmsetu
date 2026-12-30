// Thin client for the Palm Setu backend (server/). The website reuses the
// app's real endpoints; it holds no business logic of its own. Entitlements,
// free-question limits, rate limits and login rules are all enforced by the
// server.
//
// Configure with NEXT_PUBLIC_API_URL. In production the server must also list
// this site's origin in CORS_ORIGINS (e.g. CORS_ORIGINS=https://palmsetu.com).

export const API_URL: string | null =
  process.env.NEXT_PUBLIC_API_URL ?? (process.env.NODE_ENV === 'development' ? 'http://localhost:4000' : null);

export type Account = { id: string; email: string; emailVerified: boolean; createdAt: string };

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

/** Same header the app sends, so per-day/month limits use the visitor's own calendar date. */
function localDate(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function headers(token: string | null): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'X-Local-Date': localDate(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const FRIENDLY: Record<string, string> = {
  ACCOUNT_REQUIRED: 'Please sign in to continue.',
  SESSION_INVALID: 'Your session has expired. Please sign in again.',
  RATE_LIMITED: 'Too many attempts. Please try again in a little while.',
  TURNSTILE_FAILED: 'The verification check failed. Please try again.',
  INVALID_CREDENTIALS: 'Incorrect email or password.',
  EMAIL_TAKEN: 'An account with this email already exists. Try signing in instead.',
  PAYMENT_NOT_CONFIGURED: 'Online payments are not switched on yet. You can buy questions in the Palm Setu app.',
  ORDER_FAILED: 'Could not start the payment. Please try again.',
  PAYMENT_VERIFICATION_FAILED: 'We could not verify that payment. If money was deducted, contact support@palmsetu.com.',
};

async function request<T>(path: string, init: RequestInit & { token?: string | null } = {}): Promise<T> {
  if (!API_URL) throw new ApiError('The Palm Setu service is not connected yet.', 0, 'NOT_CONFIGURED');
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers: headers(init.token ?? null) });
  } catch {
    throw new ApiError('Could not reach Palm Setu. Check your connection and try again.', 0, 'NETWORK');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = body?.code as string | undefined;
    throw new ApiError((code && FRIENDLY[code]) || body?.error || 'Something went wrong. Please try again.', res.status, code);
  }
  return body as T;
}

// ---------- Auth ----------
export type AuthResult = { token: string; account: Account };

export const auth = {
  google: (idToken: string, turnstileToken: string | null) =>
    request<AuthResult>('/auth/google', { method: 'POST', body: JSON.stringify({ idToken, turnstileToken: turnstileToken ?? undefined }) }),
  signup: (email: string, password: string, turnstileToken: string | null) =>
    request<AuthResult>('/auth/signup', { method: 'POST', body: JSON.stringify({ email, password, turnstileToken: turnstileToken ?? undefined }) }),
  login: (email: string, password: string, turnstileToken: string | null) =>
    request<AuthResult>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password, turnstileToken: turnstileToken ?? undefined }) }),
  me: (token: string) =>
    request<{ isGuest: boolean; account?: Account; token?: string }>('/auth/me', { token }),
  logout: (token: string) => request<{ ok: boolean }>('/auth/logout', { method: 'POST', body: '{}', token }),
  forgotPassword: (email: string, turnstileToken: string | null) =>
    request<{ ok: boolean }>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email, turnstileToken: turnstileToken ?? undefined }) }),
};

// ---------- Birth profile ----------
export type BirthProfileInput = {
  birthDate: string; // YYYY-MM-DD
  birthTime: string | null; // HH:MM, null when unknown
  birthPlace: string;
  latitude: number;
  longitude: number;
  timezone: string;
  preferredSystem: 'vedic' | 'western';
};

export type Gender = 'woman' | 'man' | 'non-binary' | 'prefer-not-to-say';
export type Identity = { name: string; gender: Gender | null };

export const identity = {
  get: (token: string) => request<Identity>('/astrology/identity', { token }),
  save: (token: string, input: { name: string; gender: Gender | null }) =>
    request<Identity>('/astrology/identity', { method: 'PUT', body: JSON.stringify(input), token }),
};

export const profile = {
  get: (token: string) => request<BirthProfileInput & { natal?: unknown }>('/astrology/profile', { token }),
  save: (token: string, input: BirthProfileInput) =>
    request<unknown>('/astrology/profile', { method: 'PUT', body: JSON.stringify(input), token }),
};

// ---------- Assistant ----------
export type PremiumCard = { feature: string; title: string; description: string; ctaLabel: string };

export type AssistantDone = {
  conversationId: string;
  reply: string;
  premiumCard: PremiumCard | null;
  suggestedFollowUps: string[] | null;
  freeRemaining: number | null;
};

export type ConversationSummary = { id: string; updatedAt: string; lastMessage: string | null; messageCount: number };
export type ConversationDetail = {
  id: string;
  messages: { role: 'user' | 'assistant'; content: string; premiumCard?: PremiumCard | null; createdAt: string }[];
};

export const assistant = {
  suggestedQuestions: (token: string) => request<{ questions: string[] }>('/assistant/suggested-questions', { token }),
  conversations: (token: string) => request<{ items: ConversationSummary[] }>('/assistant/conversations', { token }),
  conversation: (token: string, id: string) => request<ConversationDetail>(`/assistant/conversations/${encodeURIComponent(id)}`, { token }),
};

// ---------- Question packs (Razorpay) ----------
// Server: server/src/routes/questions.ts. Nothing is credited until the server
// verifies Razorpay's signature in /verify-payment (or its webhook).
export type QuestionPack = {
  id: string;
  label: string;
  questions: number;
  priceCents: number;
  currency: 'INR';
  originalPriceCents: number | null;
  discountPercent: number;
  couponCode?: string | null;
  badge: 'BEST_VALUE' | 'POPULAR_CHOICE' | null;
};

export type Coupon = { code: string; percentOff: number; priceCents: number; free: boolean };

export type Balance = {
  freeQuestionAvailable: boolean;
  subscriptionRemaining: number;
  purchasedBalance: number;
  tier?: string;
};

export const questions = {
  packages: (token: string | null) => request<{ items: QuestionPack[] }>('/questions/packages', { token }),
  balance: (token: string) => request<Balance>('/questions/balance', { token }),
  /** Checks a coupon against a pack; works before sign-in (uses are re-checked at purchase). */
  coupon: (token: string | null, code: string, packId: string) =>
    request<Coupon>(`/questions/coupon?code=${encodeURIComponent(code)}&packId=${encodeURIComponent(packId)}`, { token }),
  purchase: (token: string, packId: string, couponCode?: string | null) =>
    request<
      | { free: true; order: { id: string }; balance: Balance }
      | { free?: undefined; order: { id: string }; orderId: string; amountCents: number; currency: string; razorpayKeyId: string | null }
    >('/questions/purchase', { method: 'POST', body: JSON.stringify({ packId, couponCode: couponCode ?? undefined }), token }),
  verify: (token: string, id: string, p: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }) =>
    request<{ balance: Balance }>(`/questions/purchase/${encodeURIComponent(id)}/verify-payment`, { method: 'POST', body: JSON.stringify(p), token }),
};

type StreamHandlers = {
  onStage: (label: string) => void;
  onChunk: (text: string) => void;
};

/**
 * POST /assistant/message/stream and parse its newline-delimited JSON events
 * ({type: stage|chunk|done|error}). Resolves with the final "done" payload.
 */
export async function streamAssistant(
  token: string,
  body: { conversationId: string | null; message: string; idempotencyKey: string; screenContext?: 'astrology' },
  handlers: StreamHandlers,
  signal?: AbortSignal,
): Promise<AssistantDone> {
  if (!API_URL) throw new ApiError('The Palm Setu service is not connected yet.', 0, 'NOT_CONFIGURED');
  let res: Response;
  try {
    res = await fetch(`${API_URL}/assistant/message/stream`, {
      method: 'POST',
      headers: headers(token),
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError('Could not reach Palm Setu. Check your connection and try again.', 0, 'NETWORK');
  }
  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => ({}));
    const code = err?.code as string | undefined;
    throw new ApiError((code && FRIENDLY[code]) || err?.error || 'Something went wrong. Please try again.', res.status, code);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let done: AssistantDone | null = null;

  const handle = (line: string) => {
    const t = line.trim();
    if (!t) return;
    let evt: any;
    try {
      evt = JSON.parse(t);
    } catch {
      return;
    }
    if (evt.type === 'stage') handlers.onStage(evt.label);
    else if (evt.type === 'chunk') handlers.onChunk(evt.text);
    else if (evt.type === 'done') done = evt as AssistantDone;
    else if (evt.type === 'error') throw new ApiError(evt.message || 'Something went wrong. Please try again.', 500, 'GENERATION_FAILED');
  };

  for (;;) {
    const { value, done: finished } = await reader.read();
    if (finished) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    lines.forEach(handle);
  }
  handle(buffer);
  if (!done) throw new ApiError('The answer was interrupted. Please try again.', 500, 'INCOMPLETE');
  return done;
}

// ---------- Calculators (public, no account) ----------
// Server: server/src/routes/calculators.ts, built on the same engine as the app.
export type CalcPerson = {
  name?: string | null;
  birthDate: string;
  birthTime: string | null;
  latitude: number;
  longitude: number;
  timezone: string;
  place?: string | null;
};

export function runCalculator<T = any>(id: string, body: unknown): Promise<T> {
  return request<T>(`/calculators/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify(body) });
}

/** Public GET for website content (horoscopes, calendar, library). */
export function getContent<T = any>(path: string): Promise<T> {
  return request<T>(path, { method: 'GET' });
}

/** POST /reports/wealth (public, not stored). */
export function wealthReport(person: CalcPerson): Promise<any> {
  return request('/reports/wealth', { method: 'POST', body: JSON.stringify({ person }) });
}
