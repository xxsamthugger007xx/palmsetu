// Vrat calendar for a year and place: Ekadashi, Purnima, Amavasya and
// Sankranti, computed from the engine (no hand-entered dates).
//
// Rules used (the common "udaya tithi" convention): a tithi is observed on the
// day it is in force at local sunrise. Lunar months are named amanta-style by
// the sidereal sign the Sun occupies at the new moon that begins the month
// (Sun in Pisces -> Chaitra ...); a month with no solar ingress is Adhik.
// Local almanacs can differ by a day where a tithi is skipped or spans two
// sunrises, and Vaishnava Ekadashi can fall a day later than Smarta.

import * as Astronomy from 'astronomy-engine';
import { birthInstantUtc, moonLongitude, siderealLongitude, sunLongitude, TROPICAL_SIGNS } from '../astrology/engine';
import { sunriseSunset } from '../astrology/choghadiya';

const MONTH_BY_SUN_SIGN = ['Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada', 'Ashwin', 'Kartik', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna', 'Chaitra'];
// Sun in Aries (0) at the new moon -> Vaishakha; Pisces (11) -> Chaitra.

const SANKRANTI_NAMES: Record<string, string> = {
  Aries: 'Mesha Sankranti', Taurus: 'Vrishabha Sankranti', Gemini: 'Mithuna Sankranti', Cancer: 'Karka Sankranti',
  Leo: 'Simha Sankranti', Virgo: 'Kanya Sankranti', Libra: 'Tula Sankranti', Scorpio: 'Vrishchika Sankranti',
  Sagittarius: 'Dhanu Sankranti', Capricorn: 'Makar Sankranti', Aquarius: 'Kumbha Sankranti', Pisces: 'Meena Sankranti',
};

export type VratDay = { date: string; kind: 'Ekadashi' | 'Purnima' | 'Amavasya' | 'Sankranti'; name: string; lunarMonth: string | null; paksha: string | null; detail: string };

const sunSid = (d: Date) => siderealLongitude(sunLongitude(d), d);
const tithiIndex = (d: Date) => Math.floor(((siderealLongitude(moonLongitude(d), d) - sunSid(d) + 360) % 360) / 12); // 0-29

function localYmd(d: Date, tz: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/** New moons from shortly before the year to just after it, with month names. */
function lunarMonths(year: number) {
  const months: { start: Date; name: string; adhik: boolean }[] = [];
  let t = Astronomy.MakeTime(new Date(Date.UTC(year - 1, 10, 15)));
  const stop = new Date(Date.UTC(year + 1, 1, 15)).getTime();
  const nms: Date[] = [];
  while (true) {
    const nm = Astronomy.SearchMoonPhase(0, t, 40);
    if (!nm || nm.date.getTime() > stop) break;
    nms.push(nm.date);
    t = nm.AddDays(1);
  }
  for (let i = 0; i < nms.length - 1; i++) {
    const s1 = Math.floor(sunSid(nms[i]) / 30);
    const s2 = Math.floor(sunSid(nms[i + 1]) / 30);
    const adhik = s1 === s2; // no Sankranti inside this lunation
    // An Adhik month shares its name with the regular (Nija) month after it;
    // both begin with the Sun in the same sign.
    const name = MONTH_BY_SUN_SIGN[s1];
    months.push({ start: nms[i], name, adhik });
  }
  return months;
}

export function vratCalendar(year: number, latitude: number, longitude: number, timezone: string): VratDay[] {
  const months = lunarMonths(year);
  const monthAt = (d: Date) => {
    const m = [...months].reverse().find((x) => x.start.getTime() <= d.getTime());
    return m ? `${m.adhik ? 'Adhik ' : ''}${m.name}` : null;
  };
  const out: VratDay[] = [];
  let prevTithi: number | null = null;
  for (let day = new Date(Date.UTC(year, 0, 1)); day.getUTCFullYear() === year; day = new Date(day.getTime() + 864e5)) {
    const ymd = day.toISOString().slice(0, 10);
    const noon = birthInstantUtc(ymd, '12:00', timezone);
    const sunrise = sunriseSunset(noon, latitude, longitude)?.sunrise ?? noon;
    const ti = tithiIndex(sunrise);
    const shukla = ti < 15;
    const lunarMonth = monthAt(sunrise);
    const push = (kind: VratDay['kind'], name: string, detail: string) =>
      out.push({ date: localYmd(sunrise, timezone), kind, name, lunarMonth, paksha: shukla ? 'Shukla' : 'Krishna', detail });
    // A tithi that begins and ends between two sunrises never owns a day
    // (kshaya). If one was skipped since yesterday's sunrise, still list it.
    const skipped = prevTithi !== null && (ti - prevTithi + 30) % 30 === 2 ? (prevTithi + 1) % 30 : null;
    const label = (t: number) => (t === 10 || t === 25 ? `${t < 15 ? 'Shukla' : 'Krishna'} Ekadashi` : t === 14 ? 'Purnima (full moon)' : t === 29 ? 'Amavasya (new moon)' : null);
    if (skipped !== null && label(skipped)) {
      const kind = skipped === 14 ? 'Purnima' : skipped === 29 ? 'Amavasya' : 'Ekadashi';
      out.push({ date: localYmd(sunrise, timezone), kind, name: `${label(skipped)} (kshaya)`, lunarMonth, paksha: skipped < 15 ? 'Shukla' : 'Krishna', detail: 'This tithi began and ended between two sunrises; observance varies, so check your local almanac.' });
    }
    // Vriddhi: the same special tithi at two consecutive sunrises. List it once.
    if (ti === prevTithi && [10, 25, 14, 29].includes(ti)) {
      const last = out[out.length - 1];
      if (last) last.detail += ` It is also in force at the next sunrise (${localYmd(sunrise, timezone)}); Smarta tradition usually observes the first day and Vaishnava the second.`;
      prevTithi = ti;
      continue;
    }
    if (ti === 10 || ti === 25) push('Ekadashi', `${shukla ? 'Shukla' : 'Krishna'} Ekadashi`, 'Ekadashi tithi at sunrise. The fast is traditionally broken (parana) after sunrise the next day.');
    if (ti === 14) push('Purnima', 'Purnima (full moon)', 'Purnima tithi at sunrise.');
    if (ti === 29) push('Amavasya', 'Amavasya (new moon)', 'Amavasya tithi at sunrise.');
    prevTithi = ti;
  }
  // Sankrantis: the Sun's sidereal ingress into each sign.
  for (let day = new Date(Date.UTC(year, 0, 1)); day.getUTCFullYear() === year; day = new Date(day.getTime() + 864e5)) {
    const a = Math.floor(sunSid(day) / 30);
    const b = Math.floor(sunSid(new Date(day.getTime() + 864e5)) / 30);
    if (a !== b) {
      let lo = day.getTime();
      let hi = day.getTime() + 864e5;
      for (let i = 0; i < 20; i++) {
        const mid = (lo + hi) / 2;
        if (Math.floor(sunSid(new Date(mid)) / 30) === a) lo = mid;
        else hi = mid;
      }
      const at = new Date(hi);
      const sign = TROPICAL_SIGNS[b];
      out.push({
        date: localYmd(at, timezone),
        kind: 'Sankranti',
        name: SANKRANTI_NAMES[sign],
        lunarMonth: null,
        paksha: null,
        detail: `Sun enters ${sign} at ${at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: timezone })}.`,
      });
    }
  }
  return out.sort((x, y) => x.date.localeCompare(y.date));
}
