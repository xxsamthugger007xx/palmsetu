import { Router, Request } from 'express';
import { z } from 'zod';
import { v4 as uuid } from 'uuid';
import { AiProvider } from '../ai/types';
import { computeNatalSummary } from '../astrology/engine';
import { calculateMatch } from '../matching';
import { buildReportDocument, ReportPerson } from '../matching/reportDocument';
import { generateMatchInterpretations, MatchAiInterpretations } from '../matching/interpretationService';
import {
  matchProfilesById, matchProfilesFor, MatchProfile, birthProfiles,
  compatibilityReportsById, compatibilityReportsFor, CompatibilityReport,
  matchPackageOrdersById, isMatchPackagePaymentIdUsed, MatchPackageOrder, userIdentities,
} from '../data/store';
import { getMatchPackages, getMatchPackage } from '../data/matchPackages';
import { createOrder, verifyPaymentSignature, verifyWebhookSignature, getPublicKeyId } from '../payments/razorpay';
import {
  matchBalanceFor, reserveMatchCredit, commitMatchCredit, releaseMatchCredit, creditMatchPurchase,
} from '../matchWallet/wallet';

/** Same TEMPORARY testing shim as every other route in this app - see
 * auth/middleware.ts's attachAuthContext. */
function currentUserId(req: Request): string {
  if (req.auth?.userId) return req.auth.userId;
  return (req.headers['x-demo-user'] as string) || 'demo-user';
}

const ENGINE_VERSION = 'solune-matching-1.0';

export const SUPPORTED_MATCH_TYPES = [
  { id: 'marriage_kundali', label: 'Marriage Kundali Matching' },
] as const;

const createProfileSchema = z.object({
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  gender: z.enum(['woman', 'man', 'non-binary', 'prefer-not-to-say', 'unspecified']).default('unspecified'),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  birthTimeKnown: z.boolean(),
  birthTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable().optional(),
  birthPlace: z.string().min(1).max(200).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  timezone: z.string().min(1).max(60),
  relationshipToUser: z.string().min(1).max(40).default('other'),
});

const compatibilitySchema = z.object({
  matchType: z.enum(['marriage_kundali']),
  profileBId: z.string().min(1).optional(),
  newProfile: createProfileSchema.optional(),
  idempotencyKey: z.string().min(1).max(100).optional(),
}).refine((v) => !!v.profileBId || !!v.newProfile, { message: 'profileBId or newProfile is required' });

const purchaseSchema = z.object({ packageId: z.string().min(1) });
const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

function ownedMatchProfile(userId: string, id: string): MatchProfile | null {
  const p = matchProfilesById.get(id);
  if (!p || p.ownerUserId !== userId) return null;
  return p;
}

function ownedOrder(req: Request, id: string): MatchPackageOrder | null {
  const order = matchPackageOrdersById.get(id);
  if (!order || order.userId !== currentUserId(req)) return null;
  return order;
}

export function buildMatchingRouter(aiProvider: AiProvider) {
  const router = Router();

  router.get('/types', (_req, res) => {
    res.json({ items: SUPPORTED_MATCH_TYPES });
  });

  router.get('/credits', (req, res) => {
    res.json(matchBalanceFor(currentUserId(req)));
  });

  router.get('/packages', (_req, res) => {
    res.json({ items: getMatchPackages() });
  });

  router.get('/profiles/recents', (req, res) => {
    const userId = currentUserId(req);
    const items = matchProfilesFor(userId)
      .filter((p) => p.lastUsedAt !== null)
      .sort((a, b) => (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? ''))
      .slice(0, 10);
    res.json({ items });
  });

  router.get('/profiles/family', (req, res) => {
    const userId = currentUserId(req);
    const items = matchProfilesFor(userId).filter((p) => p.relationshipToUser && p.relationshipToUser !== 'other');
    res.json({ items });
  });

  router.post('/profiles', (req, res) => {
    const parsed = createProfileSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'INVALID_INPUT' });
    const d = parsed.data;
    if (!d.birthTimeKnown && d.birthTime) {
      return res.status(400).json({ error: 'birthTime must not be set when birthTimeKnown is false.', code: 'INVALID_INPUT' });
    }

    const userId = currentUserId(req);
    const now = new Date().toISOString();
    const birthTime = d.birthTimeKnown ? (d.birthTime ?? null) : null;
    const natal = computeNatalSummary(d.birthDate, birthTime, d.timezone);

    const profile: MatchProfile = {
      id: uuid(),
      ownerUserId: userId,
      firstName: d.firstName,
      lastName: d.lastName,
      gender: d.gender,
      birthDate: d.birthDate,
      birthTimeKnown: d.birthTimeKnown,
      birthTime,
      birthPlace: d.birthPlace ?? null,
      birthLatitude: d.latitude ?? null,
      birthLongitude: d.longitude ?? null,
      timezone: d.timezone,
      natal,
      relationshipToUser: d.relationshipToUser,
      lastUsedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    matchProfilesById.set(profile.id, profile);
    res.status(201).json({ profile });
  });

  router.get('/reports', (req, res) => {
    const userId = currentUserId(req);
    const items = compatibilityReportsFor(userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => ({
        id: r.id,
        matchType: r.matchType,
        reportStatus: r.reportStatus,
        createdAt: r.createdAt,
        completedAt: r.completedAt,
        profileBId: r.profileBId,
        profileBName: (() => { const o = matchProfilesById.get(r.profileBId); return o ? `${o.firstName} ${o.lastName}`.trim() : null; })(),
        gunaScore: r.calculationResult?.gunaMilan.totalObtained ?? null,
      }));
    res.json({ items });
  });

  // Opening a past report is a pure read - never touches the match wallet,
  // regardless of report status, per spec ("that's just a read").
  router.get('/reports/:id', (req, res) => {
    const userId = currentUserId(req);
    const report = compatibilityReportsById.get(req.params.id);
    if (!report || report.userId !== userId) {
      return res.status(404).json({ error: 'Report not found.', code: 'NOT_FOUND' });
    }
    res.json({ report });
  });

  // The printable report: one self-contained HTML document the app turns
  // into a PDF on the device. A pure read, like GET /reports/:id - it never
  // touches the wallet (the credit was spent when the report was created).
  router.get('/reports/:id/document', (req, res) => {
    const userId = currentUserId(req);
    const report = compatibilityReportsById.get(req.params.id);
    if (!report || report.userId !== userId) {
      return res.status(404).json({ error: 'Report not found.', code: 'NOT_FOUND' });
    }
    if (report.reportStatus !== 'completed' || !report.calculationResult) {
      return res.status(409).json({ error: 'This report is not ready yet.', code: 'REPORT_NOT_READY' });
    }
    const own = birthProfiles.get(userId);
    const other = matchProfilesById.get(report.profileBId);
    if (!own || !other) return res.status(404).json({ error: 'Profile details are no longer available.', code: 'PROFILE_NOT_FOUND' });

    const identity = userIdentities.get(userId);
    const ownName = identity?.name?.trim() || 'You';
    const a: ReportPerson = {
      name: ownName, gender: identity?.gender ?? null, birthDate: own.birthDate, birthTime: own.birthTime, birthPlace: own.birthPlace,
      latitude: own.birthLatitude, longitude: own.birthLongitude, timezone: own.timezone, sunSignTropical: own.natal.sunSignTropical,
    };
    const b: ReportPerson = {
      name: `${other.firstName} ${other.lastName}`.trim(), gender: other.gender, birthDate: other.birthDate, birthTime: other.birthTime,
      birthPlace: other.birthPlace, latitude: other.birthLatitude, longitude: other.birthLongitude, timezone: other.timezone,
      sunSignTropical: other.natal.sunSignTropical,
    };
    try {
      const doc = buildReportDocument({
        reportId: report.id, createdAt: report.createdAt, orderedBy: ownName, a, b,
        result: report.calculationResult, ai: report.aiInterpretations as MatchAiInterpretations | null,
      });
      res.json(doc);
    } catch (err) {
      console.error('[matching] report document failed:', err);
      res.status(500).json({ error: 'Could not build the report document.', code: 'DOCUMENT_FAILED' });
    }
  });

  router.post('/compatibility', async (req, res) => {
    const parsed = compatibilitySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'INVALID_INPUT' });
    const { matchType, idempotencyKey } = parsed.data;
    const userId = currentUserId(req);

    const profileA = birthProfiles.get(userId);
    if (!profileA) {
      return res.status(400).json({ error: 'Complete your own birth profile before running a compatibility match.', code: 'MISSING_OWN_PROFILE' });
    }

    let profileB: MatchProfile;
    if (parsed.data.profileBId) {
      const existing = ownedMatchProfile(userId, parsed.data.profileBId);
      if (!existing) return res.status(404).json({ error: 'Profile not found.', code: 'PROFILE_NOT_FOUND' });
      profileB = existing;
    } else {
      const d = parsed.data.newProfile!;
      if (!d.birthTimeKnown && d.birthTime) {
        return res.status(400).json({ error: 'birthTime must not be set when birthTimeKnown is false.', code: 'INVALID_INPUT' });
      }
      const now = new Date().toISOString();
      const birthTime = d.birthTimeKnown ? (d.birthTime ?? null) : null;
      const natal = computeNatalSummary(d.birthDate, birthTime, d.timezone);
      profileB = {
        id: uuid(), ownerUserId: userId, firstName: d.firstName, lastName: d.lastName, gender: d.gender,
        birthDate: d.birthDate, birthTimeKnown: d.birthTimeKnown, birthTime, birthPlace: d.birthPlace ?? null,
        birthLatitude: d.latitude ?? null, birthLongitude: d.longitude ?? null, timezone: d.timezone, natal,
        relationshipToUser: d.relationshipToUser, lastUsedAt: null, createdAt: now, updatedAt: now,
      };
      matchProfilesById.set(profileB.id, profileB);
    }

    // Reserve BEFORE any calculation work, same two-phase ordering as the
    // question wallet - never calculate, let alone call the AI, on a
    // credit the user hasn't actually got.
    const reservation = reserveMatchCredit(userId, idempotencyKey ?? null);
    if (!reservation.ok) {
      if (reservation.code === 'DUPLICATE_REQUEST') {
        // A retry of the exact same submit - the original request owns the
        // credit; just tell the client to look at its own report list
        // rather than reserving (and charging) again.
        return res.status(409).json({ error: 'This request was already submitted.', code: 'DUPLICATE_REQUEST', balance: reservation.balance });
      }
      return res.status(402).json({ error: 'You have no match credits left. Please purchase a package.', code: 'INSUFFICIENT_CREDITS', balance: reservation.balance });
    }

    const reportId = uuid();
    const now = new Date().toISOString();
    try {
      const profileAAsBirthProfile = profileA;
      const profileBAsBirthProfile = {
        userId: profileB.id,
        birthDate: profileB.birthDate,
        birthTime: profileB.birthTime,
        birthPlace: profileB.birthPlace,
        birthLatitude: profileB.birthLatitude,
        birthLongitude: profileB.birthLongitude,
        preferredSystem: 'vedic' as const,
        timezone: profileB.timezone,
        natal: profileB.natal,
        updatedAt: profileB.updatedAt,
      };

      const calculationResult = calculateMatch(profileAAsBirthProfile, profileBAsBirthProfile);
      const aiInterpretations = await generateMatchInterpretations(calculationResult, aiProvider);

      const report: CompatibilityReport = {
        id: reportId,
        userId,
        profileAId: userId,
        profileBId: profileB.id,
        matchType,
        reportStatus: 'completed',
        calculationResult,
        aiInterpretations,
        calculationVersion: ENGINE_VERSION,
        failureReason: null,
        createdAt: now,
        completedAt: new Date().toISOString(),
      };
      compatibilityReportsById.set(reportId, report);
      matchProfilesById.set(profileB.id, { ...profileB, lastUsedAt: new Date().toISOString() });

      commitMatchCredit(userId, reservation.transactionId!);
      res.status(201).json({ report, balance: matchBalanceFor(userId) });
    } catch (err) {
      console.error('[matching] compatibility calculation failed:', err);
      releaseMatchCredit(userId, reservation.transactionId!);
      const failedReport: CompatibilityReport = {
        id: reportId, userId, profileAId: userId, profileBId: profileB.id, matchType,
        reportStatus: 'failed', calculationResult: null, aiInterpretations: null,
        calculationVersion: ENGINE_VERSION, failureReason: String((err as Error)?.message ?? err),
        createdAt: now, completedAt: null,
      };
      compatibilityReportsById.set(reportId, failedReport);
      res.status(500).json({ error: 'Compatibility calculation failed. Your credit has not been charged.', code: 'CALCULATION_FAILED', reportId });
    }
  });

  router.post('/packages/purchase', async (req, res) => {
    const parsed = purchaseSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'INVALID_INPUT' });

    const pack = getMatchPackage(parsed.data.packageId);
    if (!pack) return res.status(404).json({ error: 'Unknown match package.', code: 'UNKNOWN_PACKAGE' });

    const userId = currentUserId(req);
    const id = uuid();
    const now = new Date().toISOString();

    let orderId: string;
    try {
      const order = await createOrder(pack.priceCents, pack.currency, id);
      orderId = order.id;
    } catch (err: any) {
      if (err?.code === 'PAYMENT_NOT_CONFIGURED') {
        return res.status(503).json({ error: 'Payments are not yet available - the payment gateway has not been configured on this server.', code: 'PAYMENT_NOT_CONFIGURED' });
      }
      console.warn('[matching] order creation failed:', err);
      return res.status(502).json({ error: 'Could not start payment. Please try again.', code: 'ORDER_FAILED' });
    }

    const order: MatchPackageOrder = {
      id, userId, packageId: pack.id, credits: pack.credits, priceCents: pack.priceCents, currency: pack.currency,
      orderId, paymentId: null, status: 'pending_payment', createdAt: now, updatedAt: now,
    };
    matchPackageOrdersById.set(id, order);

    res.json({ order, orderId, amountCents: pack.priceCents, currency: pack.currency, razorpayKeyId: getPublicKeyId() });
  });

  router.post('/packages/verify-payment', (req, res) => {
    const orderIdParam = req.body?.orderId;
    if (typeof orderIdParam !== 'string' || !orderIdParam) {
      return res.status(400).json({ error: 'orderId is required.', code: 'INVALID_INPUT' });
    }
    const order = ownedOrder(req, orderIdParam);
    if (!order) return res.status(404).json({ error: 'Order not found.', code: 'NOT_FOUND' });

    if (order.status !== 'pending_payment') {
      return res.json({ order, balance: matchBalanceFor(order.userId) });
    }

    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'INVALID_INPUT' });

    if (parsed.data.razorpayOrderId !== order.orderId) {
      return res.status(400).json({ error: 'Order mismatch.', code: 'ORDER_MISMATCH' });
    }
    // Idempotency against retries/duplicate calls for the same payment -
    // checked BEFORE verifying/crediting, same as questions.ts.
    if (isMatchPackagePaymentIdUsed(parsed.data.razorpayPaymentId)) {
      return res.status(409).json({ error: 'This payment has already been used.', code: 'PAYMENT_ALREADY_USED' });
    }

    const valid = verifyPaymentSignature(parsed.data.razorpayOrderId, parsed.data.razorpayPaymentId, parsed.data.razorpaySignature);
    if (!valid) {
      return res.status(400).json({ error: 'Payment verification failed.', code: 'PAYMENT_VERIFICATION_FAILED' });
    }

    const updated: MatchPackageOrder = { ...order, status: 'payment_verified', paymentId: parsed.data.razorpayPaymentId, updatedAt: new Date().toISOString() };
    matchPackageOrdersById.set(order.id, updated);
    creditMatchPurchase(order.userId, order.credits, order.id);

    res.json({ order: updated, balance: matchBalanceFor(order.userId) });
  });

  // Server-to-server Razorpay webhook - same idempotent-by-payment-id shape
  // as routes/questions.ts's /webhook.
  router.post('/packages/webhook', (req, res) => {
    const signature = req.headers['x-razorpay-signature'] as string | undefined;
    const rawBody: Buffer | undefined = req.rawBody;
    if (!signature || !rawBody || !verifyWebhookSignature(rawBody.toString('utf8'), signature)) {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }

    const orderId = req.body?.payload?.payment?.entity?.order_id;
    const paymentId = req.body?.payload?.payment?.entity?.id;
    if (orderId && paymentId && !isMatchPackagePaymentIdUsed(paymentId)) {
      const order = [...matchPackageOrdersById.values()].find((o) => o.orderId === orderId);
      if (order && order.status === 'pending_payment') {
        matchPackageOrdersById.set(order.id, { ...order, status: 'payment_verified', paymentId, updatedAt: new Date().toISOString() });
        creditMatchPurchase(order.userId, order.credits, order.id);
      }
    }
    res.json({ ok: true });
  });

  router.get('/packages/purchase/:id', (req, res) => {
    const order = ownedOrder(req, req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found.', code: 'NOT_FOUND' });
    res.json({ order });
  });

  return router;
}
