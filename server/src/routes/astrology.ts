import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { v4 as uuid } from 'uuid';
import { AiProvider } from '../ai/types';
import { ASTROLOGY_SYSTEM_PROMPT } from '../ai/astrologySystemPrompt';
import { containsCrisisLanguage, CRISIS_RESPONSE } from '../ai/crisisDetection';
import { computeNatalSummary, computeKundli, birthInstantUtc, ENGINE_VERSION, computeTransitContext } from '../astrology/engine';
import { generateDailyHoroscope, buildStaticHoroscope } from '../astrology/horoscopeService';
import { LUCKY_COLOR_METHOD_VERSION } from '../astrology/luckyColorService';
import { sunriseSunset, computeChoghadiyaWindows, ChoghadiyaWindow } from '../astrology/choghadiya';
import {
  computeRahuKaal, computeYamagandaKaal, computeGulikaKaal, computeAbhijitMuhurat,
  computeShubhMuhuratWindows, computePersonalizedBestTime, TimeWindow,
} from '../astrology/panchang';
import { generateSoulEnergyReading } from '../astrology/soulEnergyService';
import { generateSharedReport } from '../relationships/relationshipReportService';
import {
  createInvitation, acceptInvitation, revokeInvitation, disconnectRelationship, InvitationError,
} from '../relationships/invitationService';
import {
  birthProfiles, dailyHoroscopesByKey, dailyTimingsByKey, astrologyFollowupCounts,
  partnerInvitations, relationshipsById, activeRelationshipByUser, relationshipConsents,
  relationshipDailyReportsByKey, deliveryPreferences, getUserTier, primaryReadingFor,
  kundliChartsById, soulEnergyReadingsByKey, recordTransaction, userIdentities, onboardingDrafts,
} from '../data/store';
import {
  FOCUS_AREAS, AstrologySystem, BirthProfile, ConsentType, DailyHoroscope, OnboardingDraft, RelationshipDailyReport, UserIdentity,
  ActivityCategory, DailyTimings, SerializedChoghadiyaWindow,
} from '../types/astrology';
import { KundliChart, KundliChartStyle } from '../types/kundli';
import { recordCompletedReading } from '../memory/memoryService';

/** Compact factual summary for the memory layer - sign/theme facts only,
 * never the full guidance text (keeps memory cheap and premium-safe). */
function summarizeHoroscope(h: DailyHoroscope): string {
  return `${h.astrologySystem} daily horoscope for ${h.localDate}. Theme: ${h.dailyTheme}. Focus: ${h.focus?.priority ?? ''}.`;
}

/**
 * TEMPORARY testing shim: this app has no real authentication yet (same gap noted
 * in palm/tarot routes). To exercise the two-sided relationship flow without auth,
 * we read an `x-demo-user` header and default to 'demo-user'. This must be removed
 * and replaced with real session-derived identity before this ever ships - a client
 * must never be trusted to assert its own user ID in production.
 */
function currentUserId(req: Request): string {
  // Prefers the real resolved auth context (see auth/middleware.ts's
  // attachAuthContext, mounted globally in index.ts) - falls back to the
  // legacy header read directly only for a test harness that builds this
  // router's Express app without that middleware mounted.
  if (req.auth?.userId) return req.auth.userId;
  return (req.headers['x-demo-user'] as string) || 'demo-user';
}

const CONTENT_VERSION = 'solune-astrology-1.0';
const MAX_FOLLOWUP_FREE = 0; // follow-up AI questions are Premium-only

const birthProfileSchema = z.object({
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  // Exact birth time materially changes Moon sign/nakshatra and transit
  // results, so the editing flow (AstrologyProfileSetupScreen) still always
  // collects it via a time picker. During step-by-step onboarding, though,
  // a user may genuinely not know their exact birth time - that is an
  // honest "I don't know" case, not missing data, so null is accepted here
  // and threaded through to BirthProfile.birthTime/natal.birthTimeKnown
  // exactly like it already is for the daily horoscope's partial/full
  // dataCompleteness framing.
  birthTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable().optional(),
  birthPlace: z.string().min(1).max(200),
  // Real city-center coordinates from the client's city picker (see
  // app/src/data/birthplaces.ts) - required so ascendant/house/dasha
  // calculation never needs to ask the user for raw latitude/longitude.
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  preferredSystem: z.enum(['vedic', 'western']),
  timezone: z.string().min(1),
});

const localDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Seven "YYYY-MM-DD" dates, `anchor` -3 to +3 - mirrors the app's own
 * sevenDayRange() so the week endpoint always returns exactly the dates the
 * homepage's 7-day strip shows. UTC-noon arithmetic avoids any DST edge
 * nudging a date across a day boundary (same convention used elsewhere in
 * this file/engine for date-string math). */
function sevenDayRangeAround(anchor: string): string[] {
  const center = new Date(`${anchor}T12:00:00Z`);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(center);
    d.setUTCDate(d.getUTCDate() + (i - 3));
    return d.toISOString().slice(0, 10);
  });
}

// Identity (name, gender) is collected during onboarding, before any birth
// date/time/place exists, so it cannot be validated/stored as part of
// birthProfileSchema above (birthDate etc. are required there). name is
// required because every screen that renders a profile (AppHeader, Home,
// ProfileScreen) expects one; gender stays optional/nullable - callers that
// render it (AIAvatar) already fall back to 'prefer-not-to-say' when it is
// absent (see OnboardingScreen's `gender={gender ?? 'prefer-not-to-say'}`),
// so storage-level optionality does not break any existing render path.
const userIdentitySchema = z.object({
  name: z.string().min(1).max(100),
  gender: z.enum(['woman', 'man', 'non-binary', 'prefer-not-to-say']).nullable().optional(),
  // Omitted = keep what is stored (so saving just a new name never wipes the focus areas).
  focus: z.array(z.enum(FOCUS_AREAS)).max(FOCUS_AREAS.length).optional(),
});

/** Wide range so this never needs to stay in sync with how many avatar
 * images actually exist per gender - the client takes `avatarIndex % (its
 * own array length)` when rendering, so the server never needs to know
 * that count. */
const AVATAR_INDEX_RANGE = 1000;

// Step-by-step astrology onboarding: every field optional, since this
// record is saved incrementally (system first, then date, then time/place).
// A PATCH here merges the provided fields onto whatever is already stored
// for this user rather than replacing the whole record - the one thing that
// must never happen is a later partial save silently wiping an earlier
// one's fields (e.g. saving birthDate must not erase a previously-saved
// preferredSystem). See astrology.partialSave.test.ts.
const onboardingDraftSchema = z.object({
  preferredSystem: z.enum(['vedic', 'western']).nullable().optional(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  birthTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable().optional(),
  birthTimeSkipped: z.boolean().optional(),
  birthPlace: z.string().min(1).max(200).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  timezone: z.string().min(1).nullable().optional(),
});

function emptyDraft(userId: string): OnboardingDraft {
  return {
    userId,
    preferredSystem: null,
    birthDate: null,
    birthTime: null,
    birthTimeSkipped: false,
    birthPlace: null,
    birthLatitude: null,
    birthLongitude: null,
    timezone: null,
    updatedAt: new Date().toISOString(),
  };
}

function requireProfile(res: Response, userId: string): BirthProfile | undefined {
  const profile = birthProfiles.get(userId);
  if (!profile) {
    res.status(400).json({ error: 'Birth profile not set up yet.', code: 'NO_PROFILE' });
    return undefined;
  }
  return profile;
}

export function buildAstrologyRouter(aiProvider: AiProvider) {
  const router = Router();

  // --- Birth profile ---------------------------------------------------------
  router.put('/profile', (req, res) => {
    const userId = currentUserId(req);
    const parsed = birthProfileSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

    const { birthDate, birthTime, birthPlace, latitude, longitude, preferredSystem, timezone } = parsed.data;
    const natal = computeNatalSummary(birthDate, birthTime ?? null, timezone);

    const profile: BirthProfile = {
      userId,
      birthDate,
      birthTime: birthTime ?? null,
      birthPlace: birthPlace ?? null,
      birthLatitude: latitude,
      birthLongitude: longitude,
      preferredSystem,
      timezone,
      natal,
      updatedAt: new Date().toISOString(),
    };
    birthProfiles.set(userId, profile);
    res.json(profile);
  });

  router.get('/profile', (req, res) => {
    const profile = birthProfiles.get(currentUserId(req));
    if (!profile) return res.status(404).json({ error: 'No birth profile set up yet.' });
    res.json(profile);
  });

  // --- Identity (name, gender) - backend-persisted, decoupled from the birth
  // profile above so it can be set during onboarding before birth details
  // exist. See UserIdentity in types/astrology.ts for why this is a separate
  // record rather than merged fields on BirthProfile. -----------------------
  router.get('/identity', (req, res) => {
    const identity = userIdentities.get(currentUserId(req));
    if (!identity) return res.status(404).json({ error: 'No identity set up yet.' });
    res.json(identity);
  });

  router.put('/identity', (req, res) => {
    const userId = currentUserId(req);
    const parsed = userIdentitySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

    const existing = userIdentities.get(userId);
    const gender = parsed.data.gender ?? null;
    // Assign an avatar index the first time gender becomes known (and only
    // then - genders with no dedicated avatar set, like 'non-binary' or
    // 'prefer-not-to-say', just get the initials fallback client-side).
    // Never re-rolled once set, even if gender later changes, so a user's
    // avatar never changes out from under them on an unrelated edit.
    const avatarIndex = existing?.avatarIndex != null
      ? existing.avatarIndex
      : gender
        ? Math.floor(Math.random() * AVATAR_INDEX_RANGE)
        : null;

    const identity: UserIdentity = {
      userId,
      name: parsed.data.name,
      gender,
      focus: parsed.data.focus ? [...new Set(parsed.data.focus)] : existing?.focus ?? [],
      avatarIndex,
      avatarKey: existing?.avatarKey ?? null,
      updatedAt: new Date().toISOString(),
    };
    userIdentities.set(userId, identity);
    res.json(identity);
  });

  // Explicit "pick any avatar" choice from the Profile screen's picker -
  // separate from the main identity save above so changing the avatar
  // never requires resending name/gender/focus, and so it can be set even
  // before a birth profile/full identity exists.
  const avatarKeySchema = z.object({ avatarKey: z.string().min(1).max(40).nullable() });
  router.put('/identity/avatar', (req, res) => {
    const userId = currentUserId(req);
    const parsed = avatarKeySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

    const existing = userIdentities.get(userId);
    if (!existing) return res.status(404).json({ error: 'No identity set up yet.' });

    const identity: UserIdentity = { ...existing, avatarKey: parsed.data.avatarKey, updatedAt: new Date().toISOString() };
    userIdentities.set(userId, identity);
    res.json(identity);
  });

  // --- Onboarding draft (partial, incremental astrology profile save) -------
  // See OnboardingDraft in types/astrology.ts. GET returns the merged
  // record so far (404 only if nothing has ever been saved); PATCH merges
  // the provided fields onto it. The final "Confirm and continue" step
  // builds a full payload from this draft and calls PUT /profile above to
  // create the real BirthProfile - this draft is never read by any
  // calculation or AI grounding path.
  router.get('/onboarding-draft', (req, res) => {
    const draft = onboardingDrafts.get(currentUserId(req));
    if (!draft) return res.status(404).json({ error: 'No onboarding draft yet.' });
    res.json(draft);
  });

  router.patch('/onboarding-draft', (req, res) => {
    const userId = currentUserId(req);
    const parsed = onboardingDraftSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

    const existing = onboardingDrafts.get(userId) ?? emptyDraft(userId);
    const d = parsed.data;
    // Merge: only overwrite a field if the caller actually included that key
    // in this request. `in` (not a truthy/undefined check) so an explicit
    // `null` sent on purpose (e.g. clearing a previously-picked birthplace)
    // is honored, while a key left out entirely leaves the existing value
    // untouched. This is the one piece of logic that must never regress -
    // a partial save must never wipe fields a previous partial save stored.
    const merged: OnboardingDraft = {
      ...existing,
      preferredSystem: 'preferredSystem' in d ? d.preferredSystem ?? null : existing.preferredSystem,
      birthDate: 'birthDate' in d ? d.birthDate ?? null : existing.birthDate,
      birthTime: 'birthTime' in d ? d.birthTime ?? null : existing.birthTime,
      birthTimeSkipped: 'birthTimeSkipped' in d ? !!d.birthTimeSkipped : existing.birthTimeSkipped,
      birthPlace: 'birthPlace' in d ? d.birthPlace ?? null : existing.birthPlace,
      birthLatitude: 'latitude' in d ? d.latitude ?? null : existing.birthLatitude,
      birthLongitude: 'longitude' in d ? d.longitude ?? null : existing.birthLongitude,
      timezone: 'timezone' in d ? d.timezone ?? null : existing.timezone,
      updatedAt: new Date().toISOString(),
    };
    onboardingDrafts.set(userId, merged);
    res.json(merged);
  });

  // A record computed by an older version of a calculation must never be
  // served as current just because the engine/profile versions still
  // match - a fixed bug in the colour/numerology method itself, not the
  // chart engine, wouldn't otherwise trigger regeneration.
  function isCurrentHoroscope(existing: DailyHoroscope | undefined, profile: BirthProfile): existing is DailyHoroscope {
    if (!existing) return false;
    const hasNewFields = !!existing.numerology && !!existing.luckyColor;
    const luckyColorIsCurrent = existing.luckyColor?.methodVersion === LUCKY_COLOR_METHOD_VERSION;
    const matchesProfile = existing.profileVersion === profile.updatedAt;
    return !!existing.calculationReference?.startsWith(ENGINE_VERSION) && hasNewFields && matchesProfile && luckyColorIsCurrent;
  }

  /** Cache-or-generate for one user+date+system - the single shared path
   * behind both /daily (one date) and /daily/week (seven dates generated
   * concurrently via Promise.all, so a week of un-cached days costs one AI
   * round-trip's worth of wall-clock time, not seven sequential ones). */
  async function getOrGenerateDailyHoroscope(userId: string, profile: BirthProfile, localDate: string, system: AstrologySystem, recentColorNames: string[] = []): Promise<DailyHoroscope> {
    const key = `${userId}:${localDate}:${system}`;
    const existing = dailyHoroscopesByKey.get(key);
    if (isCurrentHoroscope(existing, profile)) return existing;

    try {
      const content = await generateDailyHoroscope(profile, localDate, system, aiProvider, recentColorNames);
      const horoscope: DailyHoroscope = {
        id: uuid(),
        userId,
        localDate,
        timezone: profile.timezone,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        generationStatus: 'ready',
        ...content,
      };
      dailyHoroscopesByKey.set(key, horoscope);
      // Genuine completion point: generation succeeded. The failure branch
      // below never records a memory - a failed horoscope is not a memory.
      recordCompletedReading(userId, 'astrology', horoscope.id, getUserTier(userId), summarizeHoroscope(horoscope));
      return horoscope;
    } catch (err) {
      const failed: DailyHoroscope = {
        id: uuid(),
        userId,
        localDate,
        timezone: profile.timezone,
        astrologySystem: system,
        calculationReference: ENGINE_VERSION,
        transitContext: null as any,
        summary: '', dailyTheme: '', focus: { priority: '', action: '' }, careerGuidance: '',
        relationshipGuidance: '', selfCarePrompt: '', doSuggestions: [], mindfulOfSuggestions: [],
        dailyChallenge: '', reflectionQuestion: '', astrologicalExplanation: '',
        dataCompleteness: profile.natal.birthTimeKnown ? 'full' : 'partial',
        numerology: { personalYear: 0, personalMonth: 0, personalDay: 0, luckyNumber: 0, methodVersion: 'none' },
        luckyColor: { name: '', hex: '#000000', reason: '', category: 'wearable_clothing', personalization: 'moon-sign-only', methodVersion: 'none' },
        contentVersion: CONTENT_VERSION,
        profileVersion: profile.updatedAt,
        generationStatus: 'failed',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      dailyHoroscopesByKey.set(key, failed);
      throw Object.assign(new Error('Generation failed'), { horoscope: failed });
    }
  }

  /** The lucky-colour names already on file for the 1-2 real calendar days
   * immediately before `localDate`, for THIS user+system - lets a single
   * /daily call avoid repeating yesterday's wearable colour even when
   * nothing has pre-computed a whole week around it (e.g. the very first
   * call before /daily/week has ever run, or a date outside any
   * previously-fetched week). Only looks at already-cached, CURRENT
   * records - never triggers generation itself. */
  function recentColorNamesBefore(userId: string, localDate: string, system: AstrologySystem, profile: BirthProfile, lookbackDays = 2): string[] {
    const names: string[] = [];
    for (let i = 1; i <= lookbackDays; i++) {
      const d = new Date(`${localDate}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() - i);
      const priorDate = d.toISOString().slice(0, 10);
      const prior = dailyHoroscopesByKey.get(`${userId}:${priorDate}:${system}`);
      if (isCurrentHoroscope(prior, profile) && prior.luckyColor?.name) names.push(prior.luckyColor.name);
    }
    return names;
  }

  /** Pure, synchronous prediction of what lucky-colour name `localDate`
   * WOULD get, given `recentColorNames` - no AI call, no cache write. Used
   * only to chain the colour-diversity window across a batch of dates
   * before any of their real (possibly concurrent, possibly AI-involving)
   * generation happens - see /daily/week below for why this has to be a
   * separate up-front pass rather than threaded through the real
   * concurrent generation calls themselves. */
  function predictColorName(profile: BirthProfile, localDate: string, system: AstrologySystem, recentColorNames: string[]): string {
    const transit = computeTransitContext(localDate);
    return buildStaticHoroscope(profile, transit, system, localDate, recentColorNames).luckyColor.name;
  }

  // --- Daily horoscope (lazy-generated, idempotent per user+date+system) -----
  router.get('/daily', async (req, res) => {
    const userId = currentUserId(req);
    const profile = requireProfile(res, userId);
    if (!profile) return;

    const dateParsed = localDateSchema.safeParse(req.query.localDate);
    if (!dateParsed.success) return res.status(400).json({ error: 'Query param localDate=YYYY-MM-DD is required' });
    const localDate = dateParsed.data;
    const system = (req.query.system as AstrologySystem) || profile.preferredSystem;
    if (system !== 'vedic' && system !== 'western') return res.status(400).json({ error: 'system must be vedic or western' });

    try {
      const recentColorNames = recentColorNamesBefore(userId, localDate, system, profile);
      const horoscope = await getOrGenerateDailyHoroscope(userId, profile, localDate, system, recentColorNames);
      res.json(horoscope);
    } catch (err: any) {
      res.status(500).json({ error: 'Generation failed. Use the retry endpoint.', horoscope: err.horoscope });
    }
  });

  // --- Daily horoscope, seven days at once (performance: date-switching on
  // the homepage must not trigger a fresh AI call per tap - the client
  // fetches this ONCE for the visible week and switches between the
  // already-loaded results locally). Days already cached and current
  // resolve instantly; only genuinely missing/stale days hit the AI
  // provider, and those run CONCURRENTLY, not one after another. -----------
  router.get('/daily/week', async (req, res) => {
    const userId = currentUserId(req);
    const profile = requireProfile(res, userId);
    if (!profile) return;

    const dateParsed = localDateSchema.safeParse(req.query.localDate);
    if (!dateParsed.success) return res.status(400).json({ error: 'Query param localDate=YYYY-MM-DD (the center/anchor date) is required' });
    const anchor = dateParsed.data;
    const system = (req.query.system as AstrologySystem) || profile.preferredSystem;
    if (system !== 'vedic' && system !== 'western') return res.status(400).json({ error: 'system must be vedic or western' });

    const dates = sevenDayRangeAround(anchor);

    // Colour diversity (avoiding yesterday's exact wearable shade) requires
    // knowing the PRECEDING day's colour before computing the next one -
    // inherently sequential. But the real generation below (AI calls for
    // whichever days are missing/stale) needs to run CONCURRENTLY for
    // performance. Resolving this: a cheap, synchronous, zero-I/O pre-pass
    // walks the 7 dates in order, using each cached day's REAL stored
    // colour where one already exists, and otherwise PREDICTING (via the
    // same pure function the real generation will use) what colour an
    // un-cached day would get - which is deterministic, so the prediction
    // and the real later computation always agree. This gives every date
    // its correct "recent colours" window up front, so the real generation
    // calls that follow can then all run in parallel with no ordering
    // dependency between them.
    const recentColorNamesForDate: string[][] = [];
    let recentWindow: string[] = recentColorNamesBefore(userId, dates[0], system, profile);
    for (const d of dates) {
      recentColorNamesForDate.push([...recentWindow]);
      const existing = dailyHoroscopesByKey.get(`${userId}:${d}:${system}`);
      const name = isCurrentHoroscope(existing, profile) ? existing.luckyColor.name : predictColorName(profile, d, system, recentWindow);
      recentWindow = [name, ...recentWindow].slice(0, 2);
    }

    const results = await Promise.allSettled(dates.map((d, i) => getOrGenerateDailyHoroscope(userId, profile, d, system, recentColorNamesForDate[i])));
    const days = results.map((r, i) => (r.status === 'fulfilled' ? r.value : (r.reason as any).horoscope as DailyHoroscope));
    const allFailed = results.every((r) => r.status === 'rejected');
    res.status(allFailed ? 500 : 200).json({ days });
  });

  // --- "Today's Auspicious Timings" carousel: Shubh Muhurat, Abhijit
  // Muhurat, Rahu/Yamaganda/Gulika Kaal, Choghadiya, and personalized best
  // times for every activity category - all computed deterministically
  // from real sunrise/sunset + the user's real birth location, never AI,
  // never random, never hardcoded. One request returns the WHOLE day's
  // dataset so swiping the carousel never triggers a new calculation or
  // network call. -----------------------------------------------------------
  const TIMINGS_CALCULATION_VERSION = 'panchang-1.0';
  const ACTIVITY_CATEGORIES: ActivityCategory[] = ['career', 'business', 'finance', 'relationships', 'travel', 'education'];

  function serializeWindow(w: TimeWindow | null): { start: string; end: string } | null {
    return w ? { start: w.start.toISOString(), end: w.end.toISOString() } : null;
  }
  function serializeChoghadiya(windows: ChoghadiyaWindow[] | null): SerializedChoghadiyaWindow[] | null {
    return windows ? windows.map((w) => ({ name: w.name, quality: w.quality, start: w.start.toISOString(), end: w.end.toISOString() })) : null;
  }

  function computeDailyTimings(userId: string, profile: BirthProfile, localDate: string): DailyTimings {
    const now = new Date().toISOString();
    const existing = dailyTimingsByKey.get(`${userId}:${localDate}`);
    const isCurrent = existing?.calculationVersion === TIMINGS_CALCULATION_VERSION && existing?.profileVersion === profile.updatedAt;
    if (existing && isCurrent) return existing;

    const hasLocation = profile.birthLatitude != null && profile.birthLongitude != null;
    const date = new Date(`${localDate}T12:00:00Z`);
    const lat = profile.birthLatitude ?? 0;
    const lon = profile.birthLongitude ?? 0;

    // Every one of these independently returns null (never a guessed value)
    // if sunrise/sunset can't be found for the location - the response is
    // then honestly "data unavailable" for that field, never fabricated.
    const sun = hasLocation ? sunriseSunset(date, lat, lon) : null;
    const choghadiya = hasLocation ? computeChoghadiyaWindows(date, lat, lon) : null;
    const personalizedBestTimes: DailyTimings['personalizedBestTimes'] = {};
    if (hasLocation) {
      for (const activity of ACTIVITY_CATEGORIES) {
        const best = computePersonalizedBestTime(date, lat, lon, activity);
        if (best) personalizedBestTimes[activity] = { ...best, window: serializeWindow(best.window)! };
      }
    }

    const timings: DailyTimings = {
      id: uuid(), // always fresh on a genuine (re)computation, matching the daily-horoscope regeneration convention
      userId,
      localDate,
      timezone: profile.timezone,
      profileVersion: profile.updatedAt,
      calculationVersion: TIMINGS_CALCULATION_VERSION,
      dataAvailable: hasLocation && !!sun,
      sunrise: sun?.sunrise.toISOString() ?? null,
      sunset: sun?.sunset.toISOString() ?? null,
      abhijitMuhurat: hasLocation ? serializeWindow(computeAbhijitMuhurat(date, lat, lon)) : null,
      rahuKaal: hasLocation ? serializeWindow(computeRahuKaal(date, lat, lon)) : null,
      yamagandaKaal: hasLocation ? serializeWindow(computeYamagandaKaal(date, lat, lon)) : null,
      gulikaKaal: hasLocation ? serializeWindow(computeGulikaKaal(date, lat, lon)) : null,
      choghadiya: serializeChoghadiya(choghadiya),
      shubhMuhurat: serializeChoghadiya(hasLocation ? computeShubhMuhuratWindows(date, lat, lon) : null),
      personalizedBestTimes,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    dailyTimingsByKey.set(`${userId}:${localDate}`, timings);
    return timings;
  }

  router.get('/timings', (req, res) => {
    const userId = currentUserId(req);
    const profile = requireProfile(res, userId);
    if (!profile) return;

    const dateParsed = localDateSchema.safeParse(req.query.localDate);
    if (!dateParsed.success) return res.status(400).json({ error: 'Query param localDate=YYYY-MM-DD is required' });

    res.json(computeDailyTimings(userId, profile, dateParsed.data));
  });

  router.post('/daily/retry', async (req, res) => {
    const userId = currentUserId(req);
    const profile = requireProfile(res, userId);
    if (!profile) return;

    const dateParsed = localDateSchema.safeParse(req.body.localDate);
    if (!dateParsed.success) return res.status(400).json({ error: 'localDate=YYYY-MM-DD is required' });
    const localDate = dateParsed.data;
    const system: AstrologySystem = req.body.system || profile.preferredSystem;
    const key = `${userId}:${localDate}:${system}`;

    const existing = dailyHoroscopesByKey.get(key);
    if (existing && existing.generationStatus === 'ready') return res.json(existing); // already succeeded - idempotent

    const content = await generateDailyHoroscope(profile, localDate, system, aiProvider);
    const horoscope: DailyHoroscope = {
      id: existing?.id ?? uuid(),
      userId, localDate, timezone: profile.timezone,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      generationStatus: 'ready',
      ...content,
    };
    dailyHoroscopesByKey.set(key, horoscope);
    recordCompletedReading(userId, 'astrology', horoscope.id, getUserTier(userId), summarizeHoroscope(horoscope));
    res.json(horoscope);
  });

  router.post('/daily/:id/ask', async (req, res) => {
    const userId = currentUserId(req);
    const horoscope = [...dailyHoroscopesByKey.values()].find((h) => h.id === req.params.id);
    if (!horoscope || horoscope.userId !== userId) return res.status(404).json({ error: 'Not found' });

    const question = String(req.body.question ?? '').trim();
    if (!question) return res.status(400).json({ error: 'question is required' });
    if (containsCrisisLanguage(question)) return res.json({ answer: CRISIS_RESPONSE, crisisFlag: true });

    const askedSoFar = astrologyFollowupCounts.get(horoscope.id) ?? 0;
    if (getUserTier(userId) !== 'premium' && askedSoFar >= MAX_FOLLOWUP_FREE) {
      return res.status(403).json({ error: 'Follow-up questions are a Premium feature. Upgrade to ask more.', code: 'LIMIT_REACHED' });
    }

    let answer: string;
    try {
      answer = await aiProvider.complete([
        { role: 'system', content: ASTROLOGY_SYSTEM_PROMPT },
        { role: 'user', content: `Today's reading summary: ${horoscope.summary}\n\nFollow-up question: ${question}` },
      ]);
    } catch {
      answer = 'Unable to generate a follow-up response right now - please try again shortly.';
    }
    astrologyFollowupCounts.set(horoscope.id, askedSoFar + 1);
    res.json({ answer });
  });

  // --- Relationship: invitations -----------------------------------------------
  router.post('/relationships/invitations', (req, res) => {
    try {
      const { invitation, plaintextCode } = createInvitation(currentUserId(req));
      res.json({ invitationId: invitation.id, code: plaintextCode, expiresAt: invitation.expiresAt });
    } catch (err) {
      if (err instanceof InvitationError) return res.status(409).json({ error: err.message, code: err.code });
      throw err;
    }
  });

  router.post('/relationships/invitations/:id/revoke', (req, res) => {
    try {
      const inv = revokeInvitation(req.params.id, currentUserId(req));
      res.json(inv);
    } catch (err) {
      if (err instanceof InvitationError) return res.status(409).json({ error: err.message, code: err.code });
      throw err;
    }
  });

  router.post('/relationships/invitations/accept', (req, res) => {
    const code = String(req.body.code ?? '');
    if (!code) return res.status(400).json({ error: 'code is required' });
    try {
      const relationship = acceptInvitation(code, currentUserId(req));
      res.json(relationship);
    } catch (err) {
      if (err instanceof InvitationError) return res.status(409).json({ error: err.message, code: err.code });
      throw err;
    }
  });

  // --- Relationship: status, consent, disconnect -------------------------------
  router.get('/relationships/me', (req, res) => {
    const userId = currentUserId(req);
    const relId = activeRelationshipByUser.get(userId);
    if (!relId) return res.json({ relationship: null });
    const relationship = relationshipsById.get(relId);
    const consents = [...relationshipConsents.values()].filter((c) => c.relationshipId === relId && c.userId === userId);
    res.json({ relationship, myConsents: consents });
  });

  router.patch('/relationships/:id/consent', (req, res) => {
    const userId = currentUserId(req);
    const rel = relationshipsById.get(req.params.id);
    if (!rel || (rel.userAId !== userId && rel.userBId !== userId)) return res.status(404).json({ error: 'Not found' });

    const consentType = req.body.consentType as ConsentType;
    const enabled = Boolean(req.body.enabled);
    const key = `${rel.id}:${userId}:${consentType}`;
    const existing = relationshipConsents.get(key);
    if (!existing) return res.status(400).json({ error: 'Unknown consent type' });

    existing.enabled = enabled;
    existing.updatedAt = new Date().toISOString();
    res.json(existing);
  });

  router.post('/relationships/:id/disconnect', (req, res) => {
    try {
      const rel = disconnectRelationship(req.params.id, currentUserId(req));
      res.json(rel);
    } catch (err) {
      if (err instanceof InvitationError) return res.status(409).json({ error: err.message, code: err.code });
      throw err;
    }
  });

  // --- Relationship: shared daily report ---------------------------------------
  router.get('/relationships/:id/daily', async (req, res) => {
    const userId = currentUserId(req);
    const rel = relationshipsById.get(req.params.id);
    if (!rel || rel.status !== 'active' || (rel.userAId !== userId && rel.userBId !== userId)) {
      return res.status(404).json({ error: 'Relationship not found' });
    }

    const myConsent = relationshipConsents.get(`${rel.id}:${userId}:receiveSharedReadings`);
    if (!myConsent?.enabled) {
      return res.status(403).json({ error: 'You have opted out of shared relationship readings.' });
    }

    const dateParsed = localDateSchema.safeParse(req.query.localDate);
    if (!dateParsed.success) return res.status(400).json({ error: 'Query param localDate=YYYY-MM-DD is required' });
    const localDate = dateParsed.data;

    const key = `${rel.id}:${localDate}`;
    const existing = relationshipDailyReportsByKey.get(key);
    if (existing) return res.json(existing);

    const profileA = birthProfiles.get(rel.userAId);
    const profileB = birthProfiles.get(rel.userBId);
    if (!profileA || !profileB) {
      return res.status(400).json({ error: 'Both partners need a birth profile set up before a shared reading can be generated.' });
    }

    // Additive only (see relationshipReportService.ts's buildPalmInsight) - a partner with no saved palm
    // reading, or an undetected/uncertain hand shape, just means a one-sided or absent palm note.
    const shapeFor = (uid: string) => {
      const shape = primaryReadingFor(uid)?.analysis?.handShape?.shape;
      return shape && shape !== 'uncertain' ? shape : null;
    };
    const content = await generateSharedReport(
      profileA, profileB, localDate, aiProvider, shapeFor(rel.userAId), shapeFor(rel.userBId)
    );
    const report: RelationshipDailyReport = {
      id: uuid(),
      relationshipId: rel.id,
      localDate,
      createdAt: new Date().toISOString(),
      generationStatus: 'ready',
      ...content,
    };
    relationshipDailyReportsByKey.set(key, report);
    res.json(report);
  });

  router.get('/relationships/:id/history', (req, res) => {
    const userId = currentUserId(req);
    const rel = relationshipsById.get(req.params.id);
    if (!rel || (rel.userAId !== userId && rel.userBId !== userId)) return res.status(404).json({ error: 'Not found' });

    const reports = [...relationshipDailyReportsByKey.values()]
      .filter((r) => r.relationshipId === rel.id)
      .sort((a, b) => b.localDate.localeCompare(a.localDate));
    res.json({ items: reports });
  });

  // --- Delivery preferences (no real push wiring yet - see README) -------------
  router.get('/preferences', (req, res) => {
    const userId = currentUserId(req);
    const prefs = deliveryPreferences.get(userId) ?? {
      userId, dailyHoroscopeEnabled: false, relationshipMessageEnabled: false,
      preferredLocalTime: '08:00', quietHoursStart: null, quietHoursEnd: null,
      previewMode: 'discreet' as const, updatedAt: new Date().toISOString(),
    };
    res.json(prefs);
  });

  router.put('/preferences', (req, res) => {
    const userId = currentUserId(req);
    const prefs = {
      userId,
      dailyHoroscopeEnabled: Boolean(req.body.dailyHoroscopeEnabled),
      relationshipMessageEnabled: Boolean(req.body.relationshipMessageEnabled),
      preferredLocalTime: req.body.preferredLocalTime ?? '08:00',
      quietHoursStart: req.body.quietHoursStart ?? null,
      quietHoursEnd: req.body.quietHoursEnd ?? null,
      previewMode: req.body.previewMode === 'detailed' ? ('detailed' as const) : ('discreet' as const),
      updatedAt: new Date().toISOString(),
    };
    deliveryPreferences.set(userId, prefs);
    res.json(prefs);
  });

  // --- Kundli (Vedic chart) generation ----------------------------------------
  //
  // Free tier gets exactly ONE real kundli generation (any style) lifetime,
  // same MAX_*_FREE=1 pattern as routes/gemstone.ts and routes/vastu.ts.
  // "Other person's astrology" always requires premium, regardless of the
  // free quota, since it's a separate feature from the user's own free slot.
  const MAX_KUNDLI_FREE = 1;

  const kundliCreateSchema = z.object({
    style: z.enum(['northIndia', 'southIndia', 'western']),
    subject: z.enum(['self', 'other']),
    subjectName: z.string().min(1).max(100).optional(),
    birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    birthTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
    // Only required for subject 'other' (city picked from the client's
    // BIRTHPLACES list, same as the profile setup flow). For 'self' the
    // coordinates already live on the saved birth profile and are never
    // re-asked from the user.
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    // IANA zone of the birthplace (for 'other'); 'self' uses the saved profile's timezone.
    timezone: z.string().min(1).optional(),
  });

  router.get('/kundli/limits', (req, res) => {
    const userId = currentUserId(req);
    const tier = getUserTier(userId);
    const count = kundliChartsById.valuesForUser(userId).length;
    res.json({
      tier,
      canGenerateSelf: tier === 'premium' || count < MAX_KUNDLI_FREE,
      canGenerateOther: tier === 'premium',
      generationsUsed: count,
      freeLimit: MAX_KUNDLI_FREE,
    });
  });

  router.post('/kundli', async (req, res) => {
    const userId = currentUserId(req);
    const parsed = kundliCreateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
    const { style, subject } = parsed.data;

    let birthDate: string;
    let birthTime: string;
    let latitude: number;
    let longitude: number;
    let timezone: string | null = null;
    if (subject === 'self') {
      const profile = requireProfile(res, userId);
      if (!profile) return;
      if (!profile.birthTime) {
        return res.status(400).json({
          error: 'Lagna/houses require an exact birth time. Add your birth time in Daily Cosmic Guidance first.',
          code: 'BIRTH_TIME_REQUIRED',
        });
      }
      if (profile.birthLatitude == null || profile.birthLongitude == null) {
        return res.status(400).json({
          error: 'Lagna/houses require a birthplace. Add your birthplace in Daily Cosmic Guidance first.',
          code: 'BIRTHPLACE_REQUIRED',
        });
      }
      birthDate = profile.birthDate;
      birthTime = profile.birthTime;
      latitude = profile.birthLatitude;
      longitude = profile.birthLongitude;
      timezone = profile.timezone ?? null;
    } else {
      if (
        !parsed.data.birthDate || !parsed.data.birthTime || !parsed.data.subjectName
        || parsed.data.latitude === undefined || parsed.data.longitude === undefined
      ) {
        return res.status(400).json({
          error: 'subjectName, birthDate, birthTime and a birthplace are required for "other" subject.',
        });
      }
      birthDate = parsed.data.birthDate;
      birthTime = parsed.data.birthTime;
      latitude = parsed.data.latitude;
      longitude = parsed.data.longitude;
      timezone = parsed.data.timezone ?? null;
    }

    const tier = getUserTier(userId);
    const existingCount = kundliChartsById.valuesForUser(userId).length;

    if (subject === 'other' && tier !== 'premium') {
      return res.status(403).json({
        error: "Other person's astrology is a premium feature. Upgrade to generate another person's kundli.",
        code: 'PREMIUM_REQUIRED',
      });
    }
    if (subject === 'self' && tier !== 'premium' && existingCount >= MAX_KUNDLI_FREE) {
      return res.status(403).json({
        error: `Free plan allows ${MAX_KUNDLI_FREE} kundli generation. Upgrade for additional chart generations.`,
        code: 'LIMIT_REACHED',
      });
    }

    const chartData = computeKundli({ date: birthInstantUtc(birthDate, birthTime, timezone), latitude, longitude });

    const chart: KundliChart = {
      id: uuid(),
      userId,
      subject,
      subjectName: subject === 'other' ? parsed.data.subjectName ?? null : null,
      style,
      birthDate,
      birthTime,
      latitude,
      longitude,
      chart: chartData,
      createdAt: new Date().toISOString(),
    };
    kundliChartsById.set(chart.id, chart);

    // Charge exactly once per generation that goes beyond the free self-slot,
    // mirroring the gemstone/vastu recordTransaction call sites: this slot
    // genuinely required premium to reach (either the "other" gate above, or
    // the free self quota already being used up), so it's one real unlock.
    if (tier === 'premium' && (subject === 'other' || existingCount >= MAX_KUNDLI_FREE)) {
      recordTransaction(userId, 'astrology_premium_report');
    }
    recordCompletedReading(
      userId, 'astrology', chart.id, tier,
      `Kundli chart (${style}) generated for ${subject === 'self' ? 'self' : chart.subjectName ?? 'another person'}. Ascendant: ${chartData.ascendantSign}. Current dasha: ${chartData.currentDasha.lord}.`
    );
    res.json(chart);
  });

  router.get('/kundli', (req, res) => {
    const userId = currentUserId(req);
    const items = kundliChartsById.valuesForUser(userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ items });
  });

  router.get('/kundli/:id', (req, res) => {
    const chart = kundliChartsById.get(req.params.id);
    if (!chart || chart.userId !== currentUserId(req)) return res.status(404).json({ error: 'Chart not found' });
    res.json(chart);
  });

  // --- Soul Energy Reading (AI personality reading) ---------------------------
  // One real AI-generated reading per user per local day, same idempotent-per-
  // key shape as the daily horoscope. No premium gate (matches the existing
  // entitlementCheck.ts note that astrology has no premium gate beyond kundli).
  router.get('/soul-energy', async (req, res) => {
    const userId = currentUserId(req);
    const profile = requireProfile(res, userId);
    if (!profile) return;

    const dateParsed = localDateSchema.safeParse(req.query.localDate);
    if (!dateParsed.success) return res.status(400).json({ error: 'Query param localDate=YYYY-MM-DD is required' });
    const localDate = dateParsed.data;

    const key = `${userId}:${localDate}`;
    const existing = soulEnergyReadingsByKey.get(key);
    if (existing) return res.json(existing); // idempotent, same as daily horoscope

    // Ascendant requires exact coordinates, which the birth profile does not
    // store (only a free-text place name) - so this grounds on Sun/Moon/
    // nakshatra only, honestly, with no fabricated rising sign.
    try {
      const content = await generateSoulEnergyReading(profile, null, aiProvider);
      const reading = { id: uuid(), userId, localDate, createdAt: new Date().toISOString(), ...content };
      soulEnergyReadingsByKey.set(key, reading);
      recordCompletedReading(
        userId, 'astrology', reading.id, getUserTier(userId),
        `Soul Energy Reading generated for ${localDate}. Core personality: ${reading.corePersonality.slice(0, 80)}...`
      );
      res.json(reading);
    } catch (err) {
      console.warn('[soul-energy] generation failed:', err);
      res.status(502).json({ error: 'Soul Energy Reading generation failed. Please try again.' });
    }
  });

  return router;
}
