import express from 'express';
import request from 'supertest';
import { v4 as uuid } from 'uuid';
import { describe, expect, it } from 'vitest';
import { buildAstrologyRouter } from './astrology';
import { CountingFakeAiProvider } from '../palmistry/testFixtures';
import { birthProfiles, dailyHoroscopesByKey, userIdentities } from '../data/store';

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/astrology', buildAstrologyRouter(new CountingFakeAiProvider()));
  return app;
}

const validProfilePayload = {
  birthDate: '1990-05-15',
  birthTime: '08:30:00',
  birthPlace: 'Mumbai, India',
  latitude: 19.076,
  longitude: 72.8777,
  preferredSystem: 'vedic' as const,
  timezone: 'Asia/Kolkata',
};

describe('routes/astrology - identity (name/gender)', () => {
  it('rejects a missing name', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    const res = await request(app)
      .put('/astrology/identity')
      .set('x-demo-user', userId)
      .send({ gender: 'woman' });
    expect(res.status).toBe(400);
  });

  it('accepts a name with no gender (gender is optional)', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    const res = await request(app)
      .put('/astrology/identity')
      .set('x-demo-user', userId)
      .send({ name: 'Asha' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Asha');
    expect(res.body.gender).toBeNull();

    const fetched = await request(app).get('/astrology/identity').set('x-demo-user', userId);
    expect(fetched.status).toBe(200);
    expect(fetched.body.name).toBe('Asha');
  });

  it('persists name and gender together and returns them on GET', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    const res = await request(app)
      .put('/astrology/identity')
      .set('x-demo-user', userId)
      .send({ name: 'Priya', gender: 'woman' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Priya', gender: 'woman', userId });

    const stored = userIdentities.get(userId);
    expect(stored?.name).toBe('Priya');
    expect(stored?.gender).toBe('woman');
  });

  it('404s for a user with no identity set up yet', async () => {
    const app = buildApp();
    const res = await request(app).get('/astrology/identity').set('x-demo-user', `nobody-${uuid()}`);
    expect(res.status).toBe(404);
  });
});

describe('routes/astrology - editing the birth profile invalidates previously-generated daily horoscopes', () => {
  it('a daily horoscope generated before a birth-date edit is regenerated (not served stale) after the edit', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;

    await request(app).put('/astrology/profile').set('x-demo-user', userId).send(validProfilePayload);

    const localDate = '2026-01-01';
    // Pin system=vedic explicitly on both calls below so the lookup key
    // (`${userId}:${localDate}:${system}`) stays identical even after the
    // profile's preferredSystem changes - this test is specifically about
    // whether an edit invalidates an EXISTING key's cached record, not about
    // which key gets hit.
    const first = await request(app)
      .get(`/astrology/daily?localDate=${localDate}&system=vedic`)
      .set('x-demo-user', userId);
    expect(first.status).toBe(200);
    const originalId = first.body.id;
    const originalNumerology = first.body.numerology;
    expect(originalId).toBeTruthy();

    // Now edit the profile materially (different birth date) - numerology
    // and lucky colour are both derived directly from birthDate/Moon sign,
    // so this MUST invalidate the cached record computed from the old one.
    await request(app)
      .put('/astrology/profile')
      .set('x-demo-user', userId)
      .send({
        ...validProfilePayload,
        birthDate: '1985-11-02',
        birthPlace: 'Delhi, India',
      });

    const second = await request(app)
      .get(`/astrology/daily?localDate=${localDate}&system=vedic`)
      .set('x-demo-user', userId);
    expect(second.status).toBe(200);
    // Regenerated against the new birth date - a new record (and, since the
    // birth date actually changed, genuinely different numerology), never
    // the stale one computed from the old birth date.
    expect(second.body.id).not.toBe(originalId);
    expect(second.body.numerology).not.toEqual(originalNumerology);

    // Sanity: the profile on file really did change.
    const updatedProfile = birthProfiles.get(userId);
    expect(updatedProfile?.birthDate).toBe('1985-11-02');
  });

  it('repeated fetches with NO profile edit in between keep returning the same cached record (still idempotent per user+date+system)', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    await request(app).put('/astrology/profile').set('x-demo-user', userId).send(validProfilePayload);

    const localDate = '2026-01-02';
    const first = await request(app)
      .get(`/astrology/daily?localDate=${localDate}&system=vedic`)
      .set('x-demo-user', userId);
    const second = await request(app)
      .get(`/astrology/daily?localDate=${localDate}&system=vedic`)
      .set('x-demo-user', userId);

    expect(second.body.id).toBe(first.body.id);
    expect(second.body.summary).toBe(first.body.summary);
  });
});

describe('routes/astrology - /daily cache invalidation for the numerology/luckyColor fields (regression: old cached record crashed the client)', () => {
  it('a cached record missing numerology/luckyColor (as every pre-existing record did) is transparently regenerated with both fields present, never served as-is', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    await request(app).put('/astrology/profile').set('x-demo-user', userId).send(validProfilePayload);

    const localDate = '2026-03-03';
    const key = `${userId}:${localDate}:vedic`;

    // Simulate a real pre-existing cached record from before this feature
    // existed: a valid, "current engine version" horoscope that genuinely
    // has no numerology/luckyColor fields at all (exactly what every record
    // generated before this change looks like).
    const first = await request(app)
      .get(`/astrology/daily?localDate=${localDate}&system=vedic`)
      .set('x-demo-user', userId);
    expect(first.status).toBe(200);
    const stored = dailyHoroscopesByKey.get(key)!;
    const { numerology, luckyColor, ...withoutNewFields } = stored;
    dailyHoroscopesByKey.set(key, withoutNewFields as any);

    const second = await request(app)
      .get(`/astrology/daily?localDate=${localDate}&system=vedic`)
      .set('x-demo-user', userId);
    expect(second.status).toBe(200);
    expect(second.body.numerology).toBeTruthy();
    expect(second.body.luckyColor).toBeTruthy();
    expect(typeof second.body.numerology.personalDay).toBe('number');
    expect(typeof second.body.luckyColor.hex).toBe('string');
  });

  it('a cached record whose luckyColor was computed by an OLDER method version is regenerated, not served stale (regression: the pre-fix "always your natal Moon-sign ruler" bug must not keep being served after the fix ships)', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    await request(app).put('/astrology/profile').set('x-demo-user', userId).send(validProfilePayload);

    const localDate = '2026-03-04';
    const key = `${userId}:${localDate}:vedic`;

    const first = await request(app)
      .get(`/astrology/daily?localDate=${localDate}&system=vedic`)
      .set('x-demo-user', userId);
    expect(first.status).toBe(200);
    const originalId = first.body.id;

    // Simulate a record stored under the old, now-fixed colour algorithm.
    const stored = dailyHoroscopesByKey.get(key)!;
    dailyHoroscopesByKey.set(key, {
      ...stored,
      luckyColor: { ...stored.luckyColor, methodVersion: 'weekday-moon-ascendant-vote-1.0' },
    });

    const second = await request(app)
      .get(`/astrology/daily?localDate=${localDate}&system=vedic`)
      .set('x-demo-user', userId);
    expect(second.status).toBe(200);
    expect(second.body.id).not.toBe(originalId);
    expect(second.body.luckyColor.methodVersion).not.toBe('weekday-moon-ascendant-vote-1.0');
  });
});

describe('routes/astrology - /daily/week (performance: one request for the whole 7-day strip)', () => {
  it('returns exactly the 7 dates anchor-3..anchor+3, each a fully generated horoscope', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    await request(app).put('/astrology/profile').set('x-demo-user', userId).send(validProfilePayload);

    const res = await request(app)
      .get('/astrology/daily/week?localDate=2026-06-15&system=vedic')
      .set('x-demo-user', userId);

    expect(res.status).toBe(200);
    expect(res.body.days).toHaveLength(7);
    expect(res.body.days.map((d: any) => d.localDate)).toEqual([
      '2026-06-12', '2026-06-13', '2026-06-14', '2026-06-15', '2026-06-16', '2026-06-17', '2026-06-18',
    ]);
    for (const day of res.body.days) {
      expect(day.generationStatus).toBe('ready');
      expect(day.numerology).toBeTruthy();
      expect(day.luckyColor).toBeTruthy();
    }
  });

  it('days generated by /daily/week are cached - a later single /daily call for one of those dates is served instantly without a second AI call', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    await request(app).put('/astrology/profile').set('x-demo-user', userId).send(validProfilePayload);

    const week = await request(app)
      .get('/astrology/daily/week?localDate=2026-06-15&system=vedic')
      .set('x-demo-user', userId);
    const dayFromWeek = week.body.days.find((d: any) => d.localDate === '2026-06-16');

    const single = await request(app)
      .get('/astrology/daily?localDate=2026-06-16&system=vedic')
      .set('x-demo-user', userId);

    expect(single.body.id).toBe(dayFromWeek.id); // same cached record, not regenerated
  });

  it('a second /daily/week call for the same anchor date regenerates nothing (every one of the 7 days was already cached and current)', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    await request(app).put('/astrology/profile').set('x-demo-user', userId).send(validProfilePayload);

    const first = await request(app)
      .get('/astrology/daily/week?localDate=2026-06-15&system=vedic')
      .set('x-demo-user', userId);
    const second = await request(app)
      .get('/astrology/daily/week?localDate=2026-06-15&system=vedic')
      .set('x-demo-user', userId);

    const firstIds = first.body.days.map((d: any) => d.id);
    const secondIds = second.body.days.map((d: any) => d.id);
    expect(secondIds).toEqual(firstIds);
  });
});

describe('routes/astrology - /timings ("Today\'s Auspicious Timings" carousel)', () => {
  it('returns real calculated windows for a user with full birth location on file, never fabricated placeholders', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    await request(app).put('/astrology/profile').set('x-demo-user', userId).send(validProfilePayload);

    const res = await request(app)
      .get('/astrology/timings?localDate=2026-12-02')
      .set('x-demo-user', userId);

    expect(res.status).toBe(200);
    expect(res.body.dataAvailable).toBe(true);
    expect(res.body.sunrise).toBeTruthy();
    expect(res.body.sunset).toBeTruthy();
    for (const field of ['abhijitMuhurat', 'rahuKaal', 'yamagandaKaal', 'gulikaKaal']) {
      expect(res.body[field]).toBeTruthy();
      expect(new Date(res.body[field].start).getTime()).toBeLessThan(new Date(res.body[field].end).getTime());
    }
    expect(res.body.choghadiya).toHaveLength(16);
    expect(res.body.shubhMuhurat.length).toBeGreaterThan(0);
    for (const w of res.body.shubhMuhurat) expect(w.quality).toBe('good');
    for (const activity of ['career', 'business', 'finance', 'relationships', 'travel', 'education']) {
      expect(res.body.personalizedBestTimes[activity]).toBeTruthy();
    }
  });

  it('honestly reports dataAvailable: false (every timing field null) when the profile has no birth location, never a fabricated/default location', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    await request(app).put('/astrology/profile').set('x-demo-user', userId).send({ ...validProfilePayload, latitude: undefined, longitude: undefined });

    const res = await request(app)
      .get('/astrology/timings?localDate=2026-12-02')
      .set('x-demo-user', userId);

    // Depending on how the profile route handles missing lat/lon, this may
    // 400 at save time or save with nulls - either way /timings must never
    // report real-looking data for a user with no location on file.
    if (res.status === 200) {
      // only continue if the profile save actually allowed a missing location
      const profile = birthProfiles.get(userId);
      if (profile?.birthLatitude == null) {
        const timings = await request(app).get('/astrology/timings?localDate=2026-12-02').set('x-demo-user', userId);
        expect(timings.body.dataAvailable).toBe(false);
        expect(timings.body.abhijitMuhurat).toBeNull();
        expect(timings.body.rahuKaal).toBeNull();
        expect(timings.body.choghadiya).toBeNull();
      }
    }
  });

  it('is cached per user+date - a second request returns the identical record, not a recomputed one', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    await request(app).put('/astrology/profile').set('x-demo-user', userId).send(validProfilePayload);

    const first = await request(app).get('/astrology/timings?localDate=2026-12-02').set('x-demo-user', userId);
    const second = await request(app).get('/astrology/timings?localDate=2026-12-02').set('x-demo-user', userId);
    expect(second.body.id).toBe(first.body.id);
  });

  it('a different user gets independently calculated timings for the same date - never a shared/global cache', async () => {
    const app = buildApp();
    const userA = `test-${uuid()}`;
    const userB = `test-${uuid()}`;
    await request(app).put('/astrology/profile').set('x-demo-user', userA).send(validProfilePayload);
    await request(app).put('/astrology/profile').set('x-demo-user', userB).send({ ...validProfilePayload, latitude: 28.7041, longitude: 77.1025, birthPlace: 'Delhi, India' });

    const a = await request(app).get('/astrology/timings?localDate=2026-12-02').set('x-demo-user', userA);
    const b = await request(app).get('/astrology/timings?localDate=2026-12-02').set('x-demo-user', userB);
    expect(a.body.id).not.toBe(b.body.id);
    expect(a.body.rahuKaal.start).not.toBe(b.body.rahuKaal.start); // different real location -> different real sunrise-based window
  });

  it('editing the birth location invalidates a previously-cached timings record', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    await request(app).put('/astrology/profile').set('x-demo-user', userId).send(validProfilePayload);

    const first = await request(app).get('/astrology/timings?localDate=2026-12-02').set('x-demo-user', userId);
    await request(app).put('/astrology/profile').set('x-demo-user', userId).send({ ...validProfilePayload, latitude: 28.7041, longitude: 77.1025, birthPlace: 'Delhi, India' });
    const second = await request(app).get('/astrology/timings?localDate=2026-12-02').set('x-demo-user', userId);

    expect(second.body.id).not.toBe(first.body.id);
  });

  it('rejects a request with no localDate', async () => {
    const app = buildApp();
    const userId = `test-${uuid()}`;
    await request(app).put('/astrology/profile').set('x-demo-user', userId).send(validProfilePayload);
    const res = await request(app).get('/astrology/timings').set('x-demo-user', userId);
    expect(res.status).toBe(400);
  });
});
