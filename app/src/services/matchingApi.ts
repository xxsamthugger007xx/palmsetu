import { request as baseRequest } from './apiRequest';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

function request<T>(path: string, options?: RequestInit): Promise<T> {
  return baseRequest<T>(BASE_URL, path, options);
}

/** Only one match type exists today (server/src/routes/matching.ts's
 * SUPPORTED_MATCH_TYPES), but kept as a server-driven list rather than a
 * hardcoded union so adding a second type later is purely additive. */
export interface MatchType {
  id: string;
  label: string;
}

export interface MatchWalletBalance {
  availableCredits: number;
  totalPurchased: number;
  totalUsed: number;
}

export interface MatchPackage {
  id: string;
  label: string;
  credits: number;
  priceCents: number;
  currency: string;
  originalPriceCents: number | null;
  discountPercent: number;
  isBestValue: boolean;
}

export interface MatchPackageOrder {
  id: string;
  userId: string;
  packageId: string;
  credits: number;
  priceCents: number;
  currency: string;
  orderId: string | null;
  paymentId: string | null;
  status: 'pending_payment' | 'payment_verified' | 'failed';
  createdAt: string;
  updatedAt: string;
}

/** Mirrors server/src/data/store.ts's MatchProfile exactly - a second
 * person's profile for a compatibility match (never the signed-in user's
 * own BirthProfile, which is a separate record). `natal` is opaque here:
 * nothing in Phase 3 reads into it, only the full report screen (Phase 4) will. */
export interface MatchProfile {
  id: string;
  ownerUserId: string;
  firstName: string;
  lastName: string;
  gender: 'woman' | 'man' | 'non-binary' | 'prefer-not-to-say' | 'unspecified';
  birthDate: string; // YYYY-MM-DD
  birthTimeKnown: boolean;
  birthTime: string | null; // HH:MM:SS, null if unknown
  birthPlace: string | null;
  birthLatitude: number | null;
  birthLongitude: number | null;
  timezone: string;
  natal: unknown;
  relationshipToUser: string;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Request body for POST /matching/profiles - matches the server's
 * createProfileSchema field-for-field (NOT the looser paraphrase in the
 * phase brief): lastName and timezone are both required, the field is
 * `birthDate`/`birthTimeKnown` (not dateOfBirth/isBirthTimeUnknown). */
export interface CreateMatchProfileInput {
  firstName: string;
  lastName: string;
  gender: 'woman' | 'man' | 'non-binary' | 'prefer-not-to-say' | 'unspecified';
  birthDate: string; // YYYY-MM-DD
  birthTimeKnown: boolean;
  birthTime?: string | null; // HH:MM or HH:MM:SS - must be omitted/null when birthTimeKnown is false
  birthPlace?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  timezone: string;
  relationshipToUser?: string;
}

export type CompatibilityReportStatus = 'pending' | 'completed' | 'failed';

/** Summary shape returned by GET /matching/reports (the list endpoint) -
 * NOT the full report body, which GET /matching/reports/:id returns and
 * which Phase 4's report screen will consume. */
export interface MatchReportSummary {
  id: string;
  matchType: string;
  reportStatus: CompatibilityReportStatus;
  createdAt: string;
  completedAt: string | null;
  profileBId: string;
  /** Name of the second person, so lists can say who the report is for. */
  profileBName?: string | null;
  gunaScore: number | null;
}

/** Mirrors server/src/matching/types.ts exactly (Phase 4). A sub-result
 * that needs an exact birth time/location (Bhava Milan categories, some
 * Graha Milan categories) is `available: false` with a human `reason`
 * instead of a fabricated 0 - every renderer of these must branch on
 * `available`, never assume a score exists. */
export type MaybeAvailable<T> = ({ available: true } & T) | { available: false; reason: string };

export interface KootaResult {
  name: string;
  maxPoints: number;
  obtainedPoints: number;
  basis: string;
}

export interface GunaMilanResult {
  totalMax: 36;
  totalObtained: number;
  kootas: KootaResult[];
}

export interface BhavaCategoryResult {
  name: string;
  maxPoints: number;
  result: MaybeAvailable<{ obtainedPoints: number; basis: string }>;
}

export interface BhavaMilanResult {
  totalMax: 30;
  totalObtained: number;
  unavailableMax: number;
  categories: BhavaCategoryResult[];
}

export interface GrahaCategoryResult {
  name: string;
  maxPoints: number;
  result: MaybeAvailable<{ obtainedPoints: number; basis: string }>;
}

export interface GrahaMilanResult {
  totalMax: 30;
  totalObtained: number;
  unavailableMax: number;
  categories: GrahaCategoryResult[];
}

export interface DoshaResult {
  name: string;
  presence: boolean;
  severity?: 'low' | 'moderate' | 'high';
  perProfile: { profileA: string; profileB: string };
  basis: string;
}

export interface MatchCalculationResult {
  engineVersion: string;
  gunaMilan: GunaMilanResult;
  bhavaMilan: BhavaMilanResult;
  grahaMilan: GrahaMilanResult;
  doshas: DoshaResult[];
  dataQuality: {
    profileABirthTimeKnown: boolean;
    profileBBirthTimeKnown: boolean;
    profileAFullChartAvailable: boolean;
    profileBFullChartAvailable: boolean;
  };
}

/** Mirrors server/src/matching/interpretationService.ts's
 * MatchAiInterpretations exactly. `available: false` means the AI prose
 * pass failed shape validation server-side (a malformed/empty response) -
 * the real computed numbers above are still complete and correct, only
 * the written explanation is missing. Every explanation map is keyed by
 * the exact koota/category/dosha `name` string the engine produced. */
export interface MatchAiInterpretations {
  available: boolean;
  kootaExplanations: Record<string, string>;
  bhavaExplanations: Record<string, string>;
  grahaExplanations: Record<string, string>;
  doshaExplanations: Record<string, string>;
  karmicConnection: string;
  muchMoreToKnow: { compatibleNumbers: number[]; compatibleColours: string[]; note: string };
}

/** Full report shape from GET /matching/reports/:id and the 201 response
 * of POST /matching/compatibility. `profileAId` is actually the signed-in
 * user's own userId (see server/src/routes/matching.ts's GET /reports/:id
 * comment) - NOT a MatchProfile id like `profileBId` is; there is no
 * GET /matching/profiles/:id, so Profile B's own details must come from
 * getRecentProfiles()/getFamilyProfiles() (see MatchReportDetailScreen). */
export interface CompatibilityReport {
  id: string;
  userId: string;
  profileAId: string;
  profileBId: string;
  matchType: string;
  reportStatus: CompatibilityReportStatus;
  calculationResult: MatchCalculationResult | null;
  aiInterpretations: MatchAiInterpretations | null;
  calculationVersion: string;
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
}

export const matchingApi = {
  getTypes: () => request<{ items: MatchType[] }>('/matching/types'),

  getCredits: () => request<MatchWalletBalance>('/matching/credits'),

  getPackages: () => request<{ items: MatchPackage[] }>('/matching/packages'),

  getRecentProfiles: () => request<{ items: MatchProfile[] }>('/matching/profiles/recents'),

  getFamilyProfiles: () => request<{ items: MatchProfile[] }>('/matching/profiles/family'),

  createProfile: (input: CreateMatchProfileInput) =>
    request<{ profile: MatchProfile }>('/matching/profiles', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getReports: () => request<{ items: MatchReportSummary[] }>('/matching/reports'),

  /** The printable report as one HTML document (turned into a PDF on the device). */
  getReportDocument: (id: string) => request<{ html: string; filename: string }>(`/matching/reports/${id}/document`),

  getReport: (id: string) => request<{ report: CompatibilityReport }>(`/matching/reports/${id}`),

  /** POST /matching/compatibility. Always sent with profileBId in this app
   * (the second-profile sheet creates/persists the MatchProfile up front
   * via createProfile, so by the time this is called a real id already
   * exists) - the server's alternate inline `newProfile` path is never
   * used from the client. On a 402 the thrown ApiError carries `balance`
   * (apiRequest.ts copies every extra response field onto the error), so
   * callers never need a second round trip to refresh the credit count. */
  checkCompatibility: (input: { profileBId: string; matchType: string; idempotencyKey?: string }) =>
    request<{ report: CompatibilityReport; balance: MatchWalletBalance }>('/matching/compatibility', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  purchasePackage: (packageId: string) =>
    request<{ order: MatchPackageOrder; orderId: string; amountCents: number; currency: string; razorpayKeyId: string | null }>(
      '/matching/packages/purchase',
      { method: 'POST', body: JSON.stringify({ packageId }) },
    ),

  /** POST /matching/packages/verify-payment - unlike questionsApi's
   * verifyPayment, the order id is NOT a URL param here: the server reads
   * it off req.body.orderId directly (see routes/matching.ts), so it must
   * be included in the JSON body alongside the three Razorpay fields. */
  verifyPackagePayment: (orderId: string, payload: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }) =>
    request<{ order: MatchPackageOrder; balance: MatchWalletBalance }>('/matching/packages/verify-payment', {
      method: 'POST',
      body: JSON.stringify({ orderId, ...payload }),
    }),
};
