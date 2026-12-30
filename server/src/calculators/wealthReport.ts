// Wealth report ("Artha" report): an in-depth, deterministic reading of the
// wealth-related parts of a birth chart. Every number is derived from the
// chart with a formula shown in the report itself; nothing is AI-generated
// or random. Classical basis: the 2nd (savings), 11th (gains), 9th (fortune),
// 10th (work) and 5th (speculation, merit) houses, their lords' dignity,
// Sarvashtakavarga bindus, wealth yogas and the Vimshottari timeline.

import { TROPICAL_SIGNS, type KundliPlanet } from '../astrology/engine';
import * as calc from './index';
import {
  ashtakavarga, detectYogas, dignity, DIGNITY_SCORE, lordOfHouse, ordinal, antardashas, signOf, houseOf,
  type Placement, type Graha7,
} from './advanced';
import { buildGemstoneDefinition } from '../gemstone/recommendationEngine';

const BENEFICS: KundliPlanet[] = ['Jupiter', 'Venus', 'Mercury', 'Moon'];
const MALEFICS: KundliPlanet[] = ['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun'];

const PLANET_WORK: Record<string, string> = {
  Sun: 'government, administration, leadership roles, medicine and anything with authority',
  Moon: 'public-facing work, hospitality, food, healthcare, travel and anything to do with liquids',
  Mars: 'engineering, property and construction, defence, sport, surgery and competitive fields',
  Mercury: 'trade, commerce, accounting, writing, media, software and communication',
  Jupiter: 'teaching, finance and banking, law, advisory work and counselling',
  Venus: 'arts, design, fashion, beauty, luxury goods, entertainment and hospitality',
  Saturn: 'industry, manufacturing, mining, labour-intensive or long-term structured work',
  Rahu: 'technology, foreign links, aviation, research and unconventional or new fields',
  Ketu: 'research, technical specialisation, healing and spiritual or behind-the-scenes work',
};

const BEEJ_MANTRA: Record<string, string> = {
  Sun: 'Om Hraam Hreem Hraum Sah Suryaya Namah',
  Moon: 'Om Shraam Shreem Shraum Sah Chandraya Namah',
  Mars: 'Om Kraam Kreem Kraum Sah Bhaumaya Namah',
  Mercury: 'Om Braam Breem Braum Sah Budhaya Namah',
  Jupiter: 'Om Graam Greem Graum Sah Gurave Namah',
  Venus: 'Om Draam Dreem Draum Sah Shukraya Namah',
  Saturn: 'Om Praam Preem Praum Sah Shanaye Namah',
  Rahu: 'Om Bhraam Bhreem Bhraum Sah Rahave Namah',
  Ketu: 'Om Sraam Sreem Sraum Sah Ketave Namah',
};
const CHARITY: Record<string, string> = {
  Sun: 'wheat or jaggery on Sundays', Moon: 'rice, milk or white cloth on Mondays', Mars: 'red lentils on Tuesdays',
  Mercury: 'green moong dal on Wednesdays', Jupiter: 'chana dal, turmeric or yellow items on Thursdays',
  Venus: 'rice, curd or white sweets on Fridays', Saturn: 'black sesame or mustard oil on Saturdays',
  Rahu: 'blankets or black gram on Saturdays', Ketu: 'blankets or sesame to those in need on Tuesdays',
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
// Sarvashtakavarga: 28 is the classical average per house; scale 18..38 to 0..100.
const savScore = (b: number) => clamp(((b - 18) / 20) * 100);

function houseStrength(ps: Placement[], sav: number[], house: number) {
  const lord = lordOfHouse(ps, house);
  const d = dignity(lord, signOf(ps, lord))!;
  const lordHouse = houseOf(ps, lord);
  const lordPlacement = [6, 8, 12].includes(lordHouse) ? -15 : [1, 4, 5, 7, 9, 10, 11].includes(lordHouse) ? 10 : 0;
  const occupants = ps.filter((p) => p.planet !== 'Lagna' && p.house === house).map((p) => p.planet);
  const occ = occupants.reduce((a, p) => a + (BENEFICS.includes(p) ? 8 : MALEFICS.includes(p) ? -6 : 0), 0);
  const score = clamp(0.45 * DIGNITY_SCORE[d] + 0.4 * savScore(sav[house - 1]) + lordPlacement + occ + 8);
  return { house, lord, lordDignity: d, lordHouse, occupants, bindus: sav[house - 1], score };
}

export function wealthReport(input: calc.BirthInput, now = new Date()) {
  const k = calc.kundli(input);
  const ps: Placement[] = k.placements.map((p) => ({ planet: p.planet, signIndex: TROPICAL_SIGNS.indexOf(p.sign), house: p.house, longitude: p.longitude }));
  const av = ashtakavarga(ps);
  const sav = av.houses.map((h) => h.total);
  const yogas = detectYogas(ps, Boolean(input.birthTime));
  const wealthYogaNames = ['Dhana', 'Raja', 'Gajakesari', 'Chandra-Mangal', 'Sunapha', 'Durudhara', 'Mahapurusha', 'Yogakaraka', 'Viparita', 'Adhi'];
  const wealthYogas = yogas.filter((y) => wealthYogaNames.some((n) => y.name.includes(n)));

  const h2 = houseStrength(ps, sav, 2);
  const h11 = houseStrength(ps, sav, 11);
  const h9 = houseStrength(ps, sav, 9);
  const h10 = houseStrength(ps, sav, 10);
  const h5 = houseStrength(ps, sav, 5);
  const jup = dignity('Jupiter', signOf(ps, 'Jupiter'))!;
  const ven = dignity('Venus', signOf(ps, 'Venus'))!;

  const scores = {
    savings: h2.score,
    income: h11.score,
    luck: clamp(0.6 * h9.score + 0.4 * DIGNITY_SCORE[jup]),
    potential: clamp((h2.score + h11.score + h9.score + h10.score) / 4 + Math.min(15, wealthYogas.filter((y) => y.kind === 'auspicious').length * 4)),
  };
  const overall = clamp((scores.savings + scores.income + scores.luck + scores.potential) / 4);

  // Key planets for wealth, deduplicated.
  const keyPlanets = [...new Set<KundliPlanet>([h2.lord, h11.lord, h9.lord, h10.lord, 'Jupiter', 'Venus'])].map((pl) => {
    const p = k.placements.find((x) => x.planet === pl)!;
    const roles = [2, 5, 9, 10, 11].filter((h) => lordOfHouse(ps, h) === pl).map((h) => `${ordinal(h)} lord`);
    if (pl === 'Jupiter') roles.push('natural significator of wealth');
    if (pl === 'Venus') roles.push('natural significator of comfort and luxury');
    const d = dignity(pl, TROPICAL_SIGNS.indexOf(p.sign))!;
    return {
      planet: pl, roles, sign: p.sign, house: p.house, nakshatra: p.nakshatra, dignity: d,
      reading: `${pl} is ${d} in ${p.sign} in your ${ordinal(p.house)} house. ${DIGNITY_SCORE[d] >= 80 ? 'This is a strong placement, so its themes tend to deliver.' : DIGNITY_SCORE[d] >= 45 ? 'This is a workable placement that responds to steady effort.' : 'This is a weaker placement, traditionally a planet to support rather than rely on.'}`,
    };
  });

  // Income channels: planets in the 10th, the 10th lord, and the strongest wealth planet.
  const channelPlanets = [...new Set<KundliPlanet>([
    ...ps.filter((p) => p.house === 10 && p.planet !== 'Lagna').map((p) => p.planet),
    h10.lord,
    h11.lord,
  ])];
  const channels = channelPlanets.map((pl) => ({ planet: pl, why: pl === h10.lord ? '10th lord (career)' : pl === h11.lord ? '11th lord (gains)' : 'placed in your 10th house', fields: PLANET_WORK[pl] }));

  // Life map across the Vimshottari cycle.
  const d = calc.dasha(input);
  const wealthLords = new Set([h2.lord, h11.lord, h9.lord, h10.lord, h5.lord]);
  const dusthanaLords = new Set([6, 8, 12].map((h) => lordOfHouse(ps, h)));
  const rate = (lord: KundliPlanet) => {
    const p = ps.find((x) => x.planet === lord)!;
    const dig = dignity(lord, p.signIndex);
    let s = 0;
    if (wealthLords.has(lord)) s += 2;
    if (lord === 'Jupiter' || lord === 'Venus') s += 1;
    if (dusthanaLords.has(lord) && !wealthLords.has(lord)) s -= 1;
    if (dig && DIGNITY_SCORE[dig] >= 80) s += 1;
    if (dig && DIGNITY_SCORE[dig] <= 25) s -= 1;
    if ([2, 9, 10, 11].includes(p.house)) s += 1;
    return s >= 3 ? 'Strong for wealth' : s >= 1 ? 'Supportive' : s === 0 ? 'Neutral' : 'Go carefully';
  };
  const lifeMap = d.mahadashas.map((m) => ({
    lord: m.lord, startDate: m.startDate, endDate: m.endDate, rating: rate(m.lord),
    current: new Date(m.startDate) <= now && now <= new Date(m.endDate),
  }));

  // When to act: wealth-lord antardashas in the next 6 years.
  const horizon = now.getTime() + 6 * 365.25 * 864e5;
  const windows = d.mahadashas.flatMap((m) => antardashas(m).map((a) => ({ maha: m.lord, ...a })))
    .filter((a) => new Date(a.endDate).getTime() > now.getTime() && new Date(a.startDate).getTime() < horizon)
    .map((a) => ({ ...a, rating: wealthLords.has(a.lord) ? (wealthLords.has(a.maha) ? 'Strong window' : 'Good window') : dusthanaLords.has(a.lord) ? 'Consolidate, avoid big risks' : 'Steady' }));

  const strengths: string[] = [];
  const watch: string[] = [];
  for (const h of [h2, h11, h9, h10]) {
    (h.score >= 60 ? strengths : h.score < 40 ? watch : []).push(
      `${ordinal(h.house)} house (${{ 2: 'savings', 11: 'gains', 9: 'fortune', 10: 'career' }[h.house as 2 | 11 | 9 | 10]}): ${h.bindus} bindus, lord ${h.lord} ${h.lordDignity} in house ${h.lordHouse}.`,
    );
  }
  for (const y of wealthYogas) (y.kind === 'auspicious' ? strengths : watch).push(`${y.name}: ${y.formedBy}.`);
  for (const p of keyPlanets) if (p.dignity === 'debilitated') watch.push(`${p.planet} is debilitated in ${p.sign}, so the areas it rules need conscious effort.`);

  // Remedies for the weakest wealth lord.
  const weakest = [h2, h11, h9, h10].sort((a, b) => a.score - b.score)[0];
  const gem = buildGemstoneDefinition(weakest.lord as any);
  const remedies = {
    focusPlanet: weakest.lord,
    why: `${weakest.lord} rules your ${ordinal(weakest.house)} house and is the least supported of your wealth lords.`,
    mantra: BEEJ_MANTRA[weakest.lord],
    charity: CHARITY[weakest.lord],
    gemstone: gem ? `${gem.nameEnglish} (${gem.nameHindi}), worn on ${gem.traditionalDay}` : null,
    caution: dusthanaLords.has(weakest.lord)
      ? `${weakest.lord} also rules a 6th, 8th or 12th house, so many astrologers would not strengthen it with a gemstone; mantra and charity are the gentler route.`
      : 'Gemstones are a traditional practice, not a proven remedy. Consult an astrologer before wearing one.',
  };

  const num = calc.numerology(input.birthDate, now, input.name ?? null);

  const actionPlan = [
    windows.find((w) => w.rating === 'Strong window' || w.rating === 'Good window')
      ? `Plan major financial moves (investments, job change, business launch) for ${windows.filter((w) => w.rating.endsWith('window')).slice(0, 2).map((w) => `${w.maha}/${w.lord} (${fmt(w.startDate)} to ${fmt(w.endDate)})`).join(' or ')}.`
      : 'No strong wealth window falls in the next six years by dasha, so favour steady saving and skill-building over big bets.',
    scores.savings < scores.income
      ? 'Your chart earns more readily than it holds: automate saving the moment income arrives.'
      : 'Your chart holds money better than it multiplies it: look for one additional income stream.',
    `Lean into work linked with ${channels[0]?.planet ?? h10.lord}: ${channels[0]?.fields ?? PLANET_WORK[h10.lord]}.`,
    `Strengthen ${remedies.focusPlanet} through its day and mantra, and by the qualities it stands for.`,
    `Your Bhagyank is ${num.bhagyank.number} (${num.bhagyank.planet}); traditionally its weekday is a good day to begin financial commitments.`,
  ];

  return {
    meta: { generatedAt: now.toISOString(), birthTimeKnown: Boolean(input.birthTime), ascendant: k.ascendant },
    scores: { overall, ...scores },
    scoring:
      'Each house score blends its lord’s dignity (45%), its Sarvashtakavarga bindus (40%, where 28 is average) and adjustments for the lord’s house and benefic or malefic occupants. Luck adds Jupiter’s dignity; Potential averages the 2nd, 9th, 10th and 11th and adds up to 15 points for wealth yogas.',
    houses: [h2, h11, h9, h10, h5],
    yogas: wealthYogas,
    keyPlanets,
    channels,
    lifeMap,
    windows,
    strengths,
    watch,
    remedies,
    numerology: num,
    actionPlan,
    summary: `${overall >= 65 ? 'A strong' : overall >= 45 ? 'A balanced' : 'A modest'} wealth chart: ${scores.income >= scores.savings ? 'income' : 'savings'} is the stronger side, ${wealthYogas.length} wealth-related yoga${wealthYogas.length === 1 ? '' : 's'} found, and the current ${lifeMap.find((l) => l.current)?.lord ?? ''} Mahadasha reads as ${(lifeMap.find((l) => l.current)?.rating ?? 'neutral').toLowerCase()}.`,
    note: input.birthTime ? null : 'Birth time unknown: house lords and house-based scores depend on the Ascendant and may be wrong. Add an exact birth time for a reliable report.',
    disclaimer: 'A traditional astrological reading for reflection. It is not financial advice; make money decisions with a qualified adviser.',
  };
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
export type { Graha7 };
