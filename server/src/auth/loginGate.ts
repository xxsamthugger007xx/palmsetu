import { NextFunction, Request, Response } from 'express';

/**
 * Guests can look around and finish setup (name, birth details, language), but every service needs a login first.
 * This is the server side of that rule; the app shows its own "log in to continue" screen before getting here.
 * Set REQUIRE_LOGIN_FOR_SERVICES=false to switch it off.
 */
const SERVICE_PREFIXES = [
  '/palm', '/companion', '/wellness', '/tarot', '/astrology', '/gemstone', '/vastu',
  '/soulmate', '/questions', '/billing', '/matching', '/assistant',
];

// Writes a guest must still be able to make: onboarding, anonymous analytics, and payment-provider webhooks
// (which carry no app session and verify their own signature).
const GUEST_WRITES = [
  /^\/astrology\/(profile|identity|identity\/avatar|onboarding-draft|preferences)$/,
  /^\/wellness\/analytics\/event$/,
  /^\/billing\/funnel-event$/,
  /^\/(questions|soulmate)\/webhook$/,
  /^\/matching\/packages\/webhook$/,
];

// Reads that generate a reading, so they are services too. All other reads stay open.
// Note: /astrology/daily(/week) is deliberately NOT gated - guests who've
// already entered birth details during onboarding see the home card's daily
// guidance preview for free; only opening the full detail screen requires an
// account (gated client-side at that specific button, not here).
const GATED_READS = [
  /^\/astrology\/soul-energy$/,
  /^\/astrology\/relationships\/[^/]+\/daily$/,
  /^\/tarot\/daily$/,
  /^\/palm\/daily-guidance$/,
];

export function needsLogin(method: string, path: string): boolean {
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path;
  const lower = clean.toLowerCase(); // Express matches paths case-insensitively
  if (!SERVICE_PREFIXES.some((p) => lower === p || lower.startsWith(`${p}/`))) return false;
  if (method === 'OPTIONS') return false;
  if (method === 'GET' || method === 'HEAD') return GATED_READS.some((r) => r.test(lower));
  return !GUEST_WRITES.some((r) => r.test(lower));
}

/** Mount after attachAuthContext. */
export function requireLoginForServices(req: Request, res: Response, next: NextFunction): void {
  if (process.env.REQUIRE_LOGIN_FOR_SERVICES !== 'false' && req.auth?.isGuest !== false && needsLogin(req.method, req.path)) {
    res.status(401).json({ error: 'Please log in to continue.', code: 'ACCOUNT_REQUIRED' });
    return;
  }
  next();
}
