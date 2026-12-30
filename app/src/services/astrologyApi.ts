import {
  AstrologySystem, BirthProfile, DailyDeliveryPreference, DailyHoroscope, DailyTimings,
  Relationship, RelationshipConsent, RelationshipDailyReport, ConsentType, UserIdentity, Gender, FocusArea,
  OnboardingDraft,
} from '../types/astrology';
import { request } from './apiRequest';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

function todayLocalDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const astrologyApi = {
  todayLocalDate,

  getProfile: () => request<BirthProfile>(BASE_URL, '/astrology/profile'),

  saveProfile: (payload: { birthDate: string; birthTime: string | null; birthPlace: string | null; latitude: number; longitude: number; preferredSystem: AstrologySystem; timezone: string }) =>
    request<BirthProfile>(BASE_URL, '/astrology/profile', { method: 'PUT', body: JSON.stringify(payload) }),

  // Identity (name, gender) - backend-persisted, decoupled from the birth
  // profile above. See UserIdentity in types/astrology.ts.
  getIdentity: () => request<UserIdentity>(BASE_URL, '/astrology/identity'),

  saveIdentity: (payload: { name: string; gender?: Gender | null; focus?: FocusArea[] }) =>
    request<UserIdentity>(BASE_URL, '/astrology/identity', { method: 'PUT', body: JSON.stringify(payload) }),

  // Step-by-step astrology onboarding draft - see OnboardingDraft. 404 from
  // getOnboardingDraft means nothing has been saved yet (brand-new user).
  getOnboardingDraft: () => request<OnboardingDraft>(BASE_URL, '/astrology/onboarding-draft'),

  saveOnboardingDraft: (payload: Partial<{
    preferredSystem: AstrologySystem | null;
    birthDate: string | null;
    birthTime: string | null;
    birthTimeSkipped: boolean;
    birthPlace: string | null;
    latitude: number | null;
    longitude: number | null;
    timezone: string | null;
  }>) => request<OnboardingDraft>(BASE_URL, '/astrology/onboarding-draft', { method: 'PATCH', body: JSON.stringify(payload) }),

  // `silent` (see apiRequest.ts): pass true from a passive background
  // prefetch - Home's own dial/widget peek, or any screen (MoonSignScreen,
  // WesternAstrologyScreen) whose own code already treats this call as a
  // best-effort enhancement to otherwise-ready content rather than the
  // screen's reason for existing (look for "never block ... on this
  // failing" nearby) - so a guest isn't shown the login sheet for merely
  // opening those. DailyHoroscopeScreen keeps the default (shows the
  // sheet): viewing the day's reading there IS the feature.
  getDaily: (localDate: string, system?: AstrologySystem, opts?: { silent?: boolean }) =>
    request<DailyHoroscope>(BASE_URL, `/astrology/daily?localDate=${localDate}${system ? `&system=${system}` : ''}`, undefined, opts),

  /** All 7 days of the homepage's date strip (anchor -3..+3) in ONE request -
   * the backend generates any missing/stale days concurrently, so this costs
   * roughly one AI round-trip's worth of wall-clock time even on a fully
   * cold week, not seven sequential ones. Used so the UI can switch between
   * already-loaded days locally/instantly instead of re-fetching per tap.
   * Called both from Home's own DailyGuidanceCard widget (silent - see
   * getDaily above) and from DailyHoroscopeScreen itself, where viewing the
   * week IS the feature, so that caller keeps the default. */
  getDailyWeek: (anchorLocalDate: string, system?: AstrologySystem, opts?: { silent?: boolean }) =>
    request<{ days: DailyHoroscope[] }>(BASE_URL, `/astrology/daily/week?localDate=${anchorLocalDate}${system ? `&system=${system}` : ''}`, undefined, opts),

  /** The full "Today's Auspicious Timings" dataset (Shubh Muhurat, Abhijit
   * Muhurat, Rahu/Yamaganda/Gulika Kaal, Choghadiya, personalized best times
   * for every activity) for one date - ONE request, cached server-side per
   * user+date. The homepage carousel fetches this once and swipes through
   * it locally; it never fetches per-card or per-swipe. */
  getTimings: (localDate: string) =>
    request<DailyTimings>(BASE_URL, `/astrology/timings?localDate=${localDate}`),

  retryDaily: (localDate: string, system?: AstrologySystem) =>
    request<DailyHoroscope>(BASE_URL, '/astrology/daily/retry', { method: 'POST', body: JSON.stringify({ localDate, system }) }),

  askFollowup: (horoscopeId: string, question: string) =>
    request<{ answer: string; crisisFlag?: boolean }>(BASE_URL, `/astrology/daily/${horoscopeId}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  createInvitation: () =>
    request<{ invitationId: string; code: string; expiresAt: string }>(BASE_URL, '/astrology/relationships/invitations', { method: 'POST' }),

  revokeInvitation: (invitationId: string) =>
    request<any>(BASE_URL, `/astrology/relationships/invitations/${invitationId}/revoke`, { method: 'POST' }),

  acceptInvitation: (code: string) =>
    request<Relationship>(BASE_URL, '/astrology/relationships/invitations/accept', { method: 'POST', body: JSON.stringify({ code }) }),

  getMyRelationship: () =>
    request<{ relationship: Relationship | null; myConsents: RelationshipConsent[] }>(BASE_URL, '/astrology/relationships/me'),

  updateConsent: (relationshipId: string, consentType: ConsentType, enabled: boolean) =>
    request<RelationshipConsent>(BASE_URL, `/astrology/relationships/${relationshipId}/consent`, {
      method: 'PATCH',
      body: JSON.stringify({ consentType, enabled }),
    }),

  disconnect: (relationshipId: string) =>
    request<Relationship>(BASE_URL, `/astrology/relationships/${relationshipId}/disconnect`, { method: 'POST' }),

  getSharedDaily: (relationshipId: string, localDate: string) =>
    request<RelationshipDailyReport>(BASE_URL, `/astrology/relationships/${relationshipId}/daily?localDate=${localDate}`),

  getRelationshipHistory: (relationshipId: string) =>
    request<{ items: RelationshipDailyReport[] }>(BASE_URL, `/astrology/relationships/${relationshipId}/history`),

  getPreferences: () => request<DailyDeliveryPreference>(BASE_URL, '/astrology/preferences'),

  savePreferences: (prefs: Partial<DailyDeliveryPreference>) =>
    request<DailyDeliveryPreference>(BASE_URL, '/astrology/preferences', { method: 'PUT', body: JSON.stringify(prefs) }),
};
