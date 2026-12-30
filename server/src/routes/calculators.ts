import { Router } from 'express';
import { z } from 'zod';
import { rateLimit } from '../middleware/security';
import * as calc from '../calculators';

// Public, stateless astrology calculators for the website. No account needed
// (like the app's onboarding chart preview): nothing is stored, nothing costs
// AI usage, and every route is rate limited. Mounted at /calculators, which is
// deliberately outside auth/loginGate.ts's SERVICE_PREFIXES.

const birth = z.object({
  name: z.string().trim().max(60).nullable().optional(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  birthTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: z.string().min(1).max(64),
  place: z.string().max(200).nullable().optional(),
}).refine((b) => {
  const y = Number(b.birthDate.slice(0, 4));
  return y >= 1900 && y <= 2100 && !Number.isNaN(Date.parse(`${b.birthDate}T00:00:00Z`));
}, { message: 'Birth date must be a real date between 1900 and 2100' })
  .refine((b) => { try { new Intl.DateTimeFormat('en-US', { timeZone: b.timezone }); return true; } catch { return false; } }, { message: 'Unknown timezone' });

const single = z.object({ person: birth });
const pair = z.object({ a: birth, b: birth });
const panchangSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: z.string().min(1).max(64),
});
const numerologySchema = z.object({ birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), name: z.string().max(80).nullable().optional() });

const SINGLE: Record<string, (b: calc.BirthInput) => unknown> = {
  kundli: calc.kundli,
  'moon-sign': calc.moonSign,
  lagna: calc.lagna,
  navamsa: calc.navamsa,
  dasha: calc.dasha,
  'sade-sati': (b) => calc.sadeSati(b),
  'mangal-dosha': calc.mangalDosha,
  'kaal-sarp': calc.kaalSarp,
  gemstone: calc.gemstone,
  nakshatra: calc.nakshatra,
  ashtakavarga: calc.ashtakavarga,
};

export function buildCalculatorsRouter() {
  const router = Router();
  router.use(rateLimit({ name: 'calculators', windowMs: 60_000, max: 40 }));

  router.post('/kundli-milan', (req, res) => {
    const parsed = pair.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'INVALID_INPUT' });
    res.json(calc.kundliMilan(parsed.data.a, parsed.data.b));
  });

  router.post('/panchang', (req, res) => {
    const parsed = panchangSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'INVALID_INPUT' });
    const { date, latitude, longitude, timezone } = parsed.data;
    res.json(calc.panchang(date, latitude, longitude, timezone));
  });

  router.post('/numerology', (req, res) => {
    const parsed = numerologySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'INVALID_INPUT' });
    res.json(calc.numerology(parsed.data.birthDate, new Date(), parsed.data.name));
  });

  router.post('/:id', (req, res) => {
    const fn = SINGLE[req.params.id];
    if (!fn) return res.status(404).json({ error: 'Unknown calculator', code: 'NOT_FOUND' });
    const parsed = single.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input', code: 'INVALID_INPUT' });
    try {
      res.json(fn(parsed.data.person));
    } catch (err) {
      console.warn(`[calculators] ${req.params.id} failed:`, err);
      res.status(500).json({ error: 'Could not calculate this chart. Please check the details and try again.', code: 'CALC_FAILED' });
    }
  });

  return router;
}
