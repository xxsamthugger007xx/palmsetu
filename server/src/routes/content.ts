import { Router } from 'express';
import { z } from 'zod';
import { rateLimit } from '../middleware/security';
import { TROPICAL_SIGNS, type TropicalSign } from '../astrology/engine';
import { horoscope, overviewAllSigns, type Period } from '../horoscopes';
import { vratCalendar } from '../horoscopes/calendar';
import { getAllAstrologyKnowledgeEntries, getAstrologyKnowledgeEntry } from '../astrology/knowledgeBase/knowledgeBaseService';
import { wealthReport } from '../calculators/wealthReport';

// Public, read-only content for the website: Rashi horoscopes, the vrat
// calendar, the astrology library and the wealth report. Nothing here is
// stored or tied to an account; everything is computed by the shared engine.

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const tz = z.string().min(1).max(64).refine((t) => { try { new Intl.DateTimeFormat('en-US', { timeZone: t }); return true; } catch { return false; } }, 'Unknown timezone');
const PERIODS: Period[] = ['daily', 'monthly', 'yearly'];
const signFrom = (s: string) => TROPICAL_SIGNS.find((x) => x.toLowerCase() === s.toLowerCase()) as TropicalSign | undefined;
const today = (timezone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

const person = z.object({
  name: z.string().trim().max(60).nullable().optional(),
  birthDate: ymd,
  birthTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: tz,
  place: z.string().max(200).nullable().optional(),
});

export function buildContentRouter() {
  const router = Router();
  const limited = rateLimit({ name: 'content', windowMs: 60_000, max: 90 });

  router.get('/horoscopes', limited, (req, res) => {
    const period = (req.query.period as Period) ?? 'daily';
    const timezone = typeof req.query.tz === 'string' && tz.safeParse(req.query.tz).success ? req.query.tz : 'Asia/Kolkata';
    const date = typeof req.query.date === 'string' && ymd.safeParse(req.query.date).success ? req.query.date : today(timezone);
    if (!PERIODS.includes(period)) return res.status(400).json({ error: 'Unknown period', code: 'INVALID_INPUT' });
    res.set('Cache-Control', 'public, max-age=900');
    res.json({ period, date, signs: overviewAllSigns(period, date, timezone) });
  });

  router.get('/horoscopes/:sign/:period', limited, (req, res) => {
    const sign = signFrom(String(req.params.sign));
    const period = String(req.params.period) as Period;
    if (!sign || !PERIODS.includes(period)) return res.status(404).json({ error: 'Unknown sign or period', code: 'NOT_FOUND' });
    const timezone = typeof req.query.tz === 'string' && tz.safeParse(req.query.tz).success ? req.query.tz : 'Asia/Kolkata';
    const date = typeof req.query.date === 'string' && ymd.safeParse(req.query.date).success ? req.query.date : today(timezone);
    res.set('Cache-Control', 'public, max-age=900');
    res.json(horoscope(sign, period, date, timezone));
  });

  router.get('/calendar/:year', limited, (req, res) => {
    const year = Number(String(req.params.year));
    const q = z.object({ lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180), tz }).safeParse({
      lat: req.query.lat ?? 28.7041, lon: req.query.lon ?? 77.1025, tz: req.query.tz ?? 'Asia/Kolkata',
    });
    if (!Number.isInteger(year) || year < 1950 || year > 2100 || !q.success) return res.status(400).json({ error: 'Invalid year or place', code: 'INVALID_INPUT' });
    res.set('Cache-Control', 'public, max-age=86400');
    res.json({ year, days: vratCalendar(year, q.data.lat, q.data.lon, q.data.tz) });
  });

  router.get('/library', limited, (_req, res) => {
    res.set('Cache-Control', 'public, max-age=3600');
    res.json({
      items: getAllAstrologyKnowledgeEntries().map((e) => ({ id: e.featureId, category: e.category, system: e.system, name: e.name, summary: e.summary, aliases: e.aliases })),
    });
  });

  router.get('/library/:id', limited, (req, res) => {
    const e = getAstrologyKnowledgeEntry(String(req.params.id));
    if (!e) return res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' });
    res.set('Cache-Control', 'public, max-age=3600');
    res.json(e);
  });

  router.post('/reports/wealth', rateLimit({ name: 'wealth-report', windowMs: 60_000, max: 10 }), (req, res) => {
    const parsed = z.object({ person }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'INVALID_INPUT' });
    try {
      res.json(wealthReport(parsed.data.person));
    } catch (err) {
      console.warn('[reports] wealth report failed:', err);
      res.status(500).json({ error: 'Could not prepare this report. Please check the details and try again.', code: 'REPORT_FAILED' });
    }
  });

  return router;
}
