import {
  birthInstantUtc, computeKundli, moonLongitude, siderealLongitude, sunLongitude, nakshatraFromSidereal,
  TROPICAL_SIGNS, NAKSHATRAS, KundliPlanet,
} from '../astrology/engine';
import { navamsaSignIndex } from './navamsa';
import { DoshaResult, MatchCalculationResult } from './types';
import { MatchAiInterpretations } from './interpretationService';

/**
 * Builds the downloadable "Marriage Compatibility Report" as one
 * self-contained, print-ready HTML document (A4 pages). The app turns it
 * into a PDF on the device (expo-print) - so the file, the share sheet and
 * the print dialog all come from the same single source of truth.
 *
 * Every number comes from the stored calculationResult; the only prose is
 * the AI interpretation already saved on the report. Remedies are a fixed,
 * traditional table keyed by each person's Moon-sign ruler (never AI output).
 */

export interface ReportPerson {
  name: string;
  gender: string | null;
  birthDate: string;
  birthTime: string | null;
  birthPlace: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string;
  sunSignTropical: string;
}

export interface ReportDocumentInput {
  reportId: string;
  createdAt: string;
  orderedBy: string;
  a: ReportPerson;
  b: ReportPerson;
  result: MatchCalculationResult;
  ai: MatchAiInterpretations | null;
}

const esc = (v: unknown): string =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const SIGN_GLYPH = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const PLANET_ABBR: Record<KundliPlanet, string> = {
  Lagna: 'Asc', Sun: 'Su', Moon: 'Mo', Mars: 'Ma', Mercury: 'Me', Jupiter: 'Ju', Venus: 'Ve', Saturn: 'Sa', Rahu: 'Ra', Ketu: 'Ke',
};
// Vimshottari lord of each nakshatra (cycles through the same 9 lords three times).
const NAKSHATRA_LORDS = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
const SIGN_RULER = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];

const REMEDIES: Record<string, { gem: string; mantra: string; charity: string; caution?: string }> = {
  Sun: { gem: 'Ruby (Manik)', mantra: 'Om Suryaya Namah', charity: 'wheat or jaggery on Sundays' },
  Moon: { gem: 'Pearl (Moti)', mantra: 'Om Chandraya Namah', charity: 'rice, milk or white sweets on Mondays' },
  Mars: { gem: 'Red Coral (Moonga)', mantra: 'Om Angarakaya Namah', charity: 'red lentils (masoor) on Tuesdays' },
  Mercury: { gem: 'Emerald (Panna)', mantra: 'Om Budhaya Namah', charity: 'green moong or support for a child’s education on Wednesdays' },
  Jupiter: { gem: 'Yellow Sapphire (Pukhraj)', mantra: 'Om Gurave Namah', charity: 'chana dal, turmeric or books on Thursdays' },
  Venus: { gem: 'Diamond or White Sapphire', mantra: 'Om Shukraya Namah', charity: 'white rice, sugar or clothes on Fridays' },
  Saturn: {
    gem: 'Blue Sapphire (Neelam)', mantra: 'Om Shanaishcharaya Namah', charity: 'black sesame, blankets or oil on Saturdays',
    caution: 'Blue Sapphire is a strong stone - try it only after an in-person consultation.',
  },
};

function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
function fmtTime(t: string | null): string {
  if (!t) return 'Not known';
  const [hh, mm] = t.split(':').map(Number);
  const h12 = ((hh + 11) % 12) + 1;
  return `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${hh >= 12 ? 'PM' : 'AM'}`;
}
function fmtLongDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';
const firstName = (name: string) => name.split(/\s+/)[0] ?? name;

interface PersonChart {
  ascendant: string | null;
  sunVedic: string;
  moonSign: string;
  moonSignIndex: number;
  nakshatra: string;
  charan: number;
  nakshatraLord: string;
  d1: Record<number, string[]> | null; // signIndex -> planet abbreviations
  d9: Record<number, string[]> | null;
  ascSign: number | null;
  d9AscSign: number | null;
}

function computeChart(p: ReportPerson): PersonChart {
  const date = birthInstantUtc(p.birthDate, p.birthTime, p.timezone);
  const moonSid = siderealLongitude(moonLongitude(date), date);
  const moonSignIndex = Math.floor(moonSid / 30);
  const { nakshatra, pada } = nakshatraFromSidereal(moonSid);
  const sunVedic = TROPICAL_SIGNS[Math.floor(siderealLongitude(sunLongitude(date), date) / 30)];
  const chart: PersonChart = {
    ascendant: null, sunVedic, moonSign: TROPICAL_SIGNS[moonSignIndex], moonSignIndex,
    nakshatra, charan: pada, nakshatraLord: NAKSHATRA_LORDS[NAKSHATRAS.indexOf(nakshatra) % 9],
    d1: null, d9: null, ascSign: null, d9AscSign: null,
  };
  if (p.birthTime && p.latitude !== null && p.longitude !== null) {
    const k = computeKundli({ date, latitude: p.latitude, longitude: p.longitude });
    const d1: Record<number, string[]> = {};
    const d9: Record<number, string[]> = {};
    let d9Asc = 0;
    for (const pl of k.placements) {
      const deg = pl.degreeInSign.deg + pl.degreeInSign.min / 60;
      const n = navamsaSignIndex(pl.signIndex, deg);
      if (pl.planet !== 'Lagna') {
        (d1[pl.signIndex] ??= []).push(PLANET_ABBR[pl.planet]);
        (d9[n] ??= []).push(PLANET_ABBR[pl.planet]);
      } else {
        d9Asc = n;
      }
    }
    chart.ascendant = k.ascendantSign;
    chart.ascSign = Math.floor(k.ascendantSiderealLongitude / 30);
    chart.d1 = d1;
    chart.d9 = d9;
    chart.d9AscSign = d9Asc;
  }
  return chart;
}

// ---------- SVG helpers ----------------------------------------------------

function northIndianChart(planets: Record<number, string[]>, ascSign: number): string {
  // House label anchors inside the 300x300 square.
  const pos: [number, number][] = [
    [150, 82], [75, 34], [34, 75], [75, 150], [34, 225], [75, 266], [150, 218], [225, 266], [266, 225], [225, 150], [266, 75], [225, 34],
  ];
  let labels = '';
  for (let h = 0; h < 12; h++) {
    const sign = (ascSign + h) % 12;
    const [x, y] = pos[h];
    const pl = (planets[sign] ?? []).join(' ');
    labels += `<text x="${x}" y="${y - (pl ? 6 : 0)}" class="hn">${h === 0 ? 'Asc · ' : ''}${sign + 1}</text>`;
    if (pl) labels += `<text x="${x}" y="${y + 10}" class="hp">${esc(pl)}</text>`;
  }
  return `<svg viewBox="0 0 300 300" class="kundli"><rect x="2" y="2" width="296" height="296" class="kl"/>
    <path d="M2 2 L298 298 M298 2 L2 298 M150 2 L298 150 L150 298 L2 150 Z" class="kl" fill="none"/>${labels}</svg>`;
}

function gauge(value: number, max: number, caption: string, big = false): string {
  const ticks = 24;
  const filled = Math.round((Math.max(0, Math.min(value, max)) / max) * ticks);
  const cx = 110, cy = 110, r1 = 80, r2 = 98;
  let t = '';
  for (let i = 0; i < ticks; i++) {
    const ang = Math.PI - (i / (ticks - 1)) * Math.PI;
    const x1 = cx + Math.cos(ang) * r1, y1 = cy - Math.sin(ang) * r1;
    const x2 = cx + Math.cos(ang) * r2, y2 = cy - Math.sin(ang) * r2;
    const on = i < filled;
    const hue = 28 + (i / (ticks - 1)) * 60;
    t += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${on ? `hsl(${hue.toFixed(0)},85%,55%)` : '#2a2f45'}" stroke-width="6" stroke-linecap="round"/>`;
  }
  const fs = big ? 28 : 22;
  return `<div class="gauge${big ? ' big' : ''}"><svg viewBox="0 0 220 125">${t}
    <text x="110" y="${big ? 88 : 90}" text-anchor="middle" class="gv" style="font-size:${fs}px">${esc(+value.toFixed(1))} / ${max}</text></svg>
    <div class="gc">${esc(caption)}</div></div>`;
}

function arcMini(value: number, max: number): string {
  const frac = Math.max(0, Math.min(value / max, 1));
  const r = 20, c = Math.PI * r;
  return `<svg viewBox="0 0 50 30" width="70" height="42"><path d="M5 27 A20 20 0 0 1 45 27" fill="none" stroke="#2a2f45" stroke-width="5" stroke-linecap="round"/>
    <path d="M5 27 A20 20 0 0 1 45 27" fill="none" stroke="#e0b45a" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(c * frac).toFixed(1)} ${c.toFixed(1)}"/></svg>`;
}

// ---------- Verdict --------------------------------------------------------

function verdictFor(result: MatchCalculationResult) {
  const g = result.gunaMilan.totalObtained;
  const highDosha = result.doshas.find((d) => d.presence && d.severity === 'high');
  let tone: 'bad' | 'mid' | 'good';
  let text: string;
  let stamp: string;
  if (g < 18) {
    tone = 'bad'; stamp = 'NOT APPROVED';
    text = 'The match is not recommended as the Guna Milan score is below the traditional acceptable threshold of 18 out of 36.';
  } else if (g < 25) {
    tone = 'mid'; stamp = 'ACCEPTABLE';
    text = 'The match is acceptable. The Guna Milan score clears the traditional threshold, and the couple may need some adjustment in a few areas.';
  } else if (g < 33) {
    tone = 'good'; stamp = 'APPROVED';
    text = 'The match is recommended. The Guna Milan score shows good compatibility across most areas of married life.';
  } else {
    tone = 'good'; stamp = 'HIGHLY APPROVED';
    text = 'The match is highly recommended. The Guna Milan score shows excellent harmony across nearly every area.';
  }
  if (highDosha) text += ` Note: ${highDosha.name} is present with high severity and is worth discussing with a qualified astrologer.`;
  return { tone, text, stamp };
}

// ---------- Document -------------------------------------------------------

const CSS = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; padding: 0; background: #070914; }
body { font-family: 'Segoe UI', 'Noto Sans', 'Noto Sans Devanagari', Roboto, Helvetica, Arial, sans-serif; color: #e8eaf6; font-size: 11.5pt; line-height: 1.55; }
.page { position: relative; width: 210mm; min-height: 297mm; padding: 22mm 18mm 20mm; page-break-after: always; break-after: page; overflow: hidden;
  background: radial-gradient(ellipse at 20% 0%, #1a1f3d 0%, #0b0e20 45%, #070914 100%); }
.page:last-child { page-break-after: auto; break-after: auto; }
.page::before { content: ''; position: absolute; inset: 8mm; border: 0.3mm solid rgba(190,205,255,0.18); border-radius: 4mm; pointer-events: none; }
.stars { position: absolute; inset: 0; background-image: radial-gradient(1px 1px at 12% 18%, #fff8, transparent), radial-gradient(1px 1px at 78% 12%, #fff6, transparent), radial-gradient(1.5px 1.5px at 40% 70%, #fff5, transparent), radial-gradient(1px 1px at 90% 60%, #fff7, transparent), radial-gradient(1px 1px at 22% 88%, #fff5, transparent), radial-gradient(1px 1px at 66% 90%, #fff6, transparent); pointer-events: none; }
.run { position: absolute; top: 12mm; left: 18mm; right: 18mm; display: flex; justify-content: space-between; font-size: 8.5pt; color: #8d93b3; }
.run b { color: #c9b6ff; font-weight: 600; letter-spacing: .08em; }
.foot { position: absolute; bottom: 11mm; left: 0; right: 0; text-align: center; font-size: 8.5pt; color: #6c7294; }
h1 { font-size: 30pt; line-height: 1.15; margin: 0; font-weight: 700; color: #fff; }
h2 { font-size: 20pt; margin: 6mm 0 3mm; font-weight: 700; color: #fff; }
h3 { font-size: 13pt; margin: 0 0 2mm; color: #fff; }
p { margin: 0 0 3mm; color: #c5c9e0; }
.muted { color: #8d93b3; }
.gold { color: #e0b45a; }
.center { text-align: center; }
.brand { letter-spacing: .35em; font-weight: 600; color: #fff; font-size: 17pt; }
.mark { width: 22mm; height: 22mm; border-radius: 50%; margin: 0 auto 4mm; background: linear-gradient(135deg, #7c5cff, #c04bd6); display: flex; align-items: center; justify-content: center; font-size: 26pt; color: #fff; box-shadow: 0 0 30px #7c5cff66; }
.card { background: rgba(26,31,61,0.72); border: 0.25mm solid rgba(190,205,255,0.16); border-radius: 3.5mm; padding: 5mm 6mm; margin-bottom: 4mm; break-inside: avoid; page-break-inside: avoid; }
.score { display: inline-block; min-width: 16mm; text-align: center; padding: 0.8mm 3mm; border-radius: 2mm; border: 0.25mm solid rgba(190,205,255,0.25); color: #e0b45a; font-weight: 700; font-size: 10.5pt; margin-right: 3mm; }
.rowtitle { display: flex; align-items: center; margin-bottom: 2mm; }
.rowtitle h3 { margin: 0; }
.cover { display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; min-height: 250mm; }
.cover .ring { width: 58mm; height: 80mm; border-radius: 3mm; margin: 12mm 0; background: linear-gradient(160deg, #1d2247, #0d1026); border: 0.4mm solid rgba(224,180,90,0.5); display: flex; align-items: center; justify-content: center; font-size: 46pt; box-shadow: 0 0 40px #c04bd633; }
.cover .names { font-size: 17pt; color: #e9d7ff; margin: 3mm 0; }
.coverfoot { position: absolute; left: 18mm; right: 18mm; bottom: 20mm; display: flex; justify-content: space-between; border-top: 0.25mm solid rgba(190,205,255,0.2); padding-top: 5mm; text-align: center; }
.coverfoot div { flex: 1; } .coverfoot small { display: block; color: #8d93b3; font-size: 9pt; } .coverfoot span { font-size: 13pt; color: #e8eaf6; }
.cert { background: linear-gradient(160deg, rgba(40,46,92,.85), rgba(14,17,38,.92)); border: 0.5mm solid rgba(190,205,255,0.28); border-radius: 6mm; padding: 9mm 8mm; margin: 8mm 6mm 0; position: relative; }
.people { display: flex; justify-content: center; align-items: flex-start; gap: 14mm; margin: 6mm 0; }
.person { text-align: center; width: 48mm; }
.avatar { width: 20mm; height: 20mm; border-radius: 50%; margin: 0 auto 2mm; display: flex; align-items: center; justify-content: center; font-size: 15pt; font-weight: 700; color: #fff; background: linear-gradient(135deg, #7c5cff, #c04bd6); border: 0.5mm solid rgba(255,255,255,0.35); }
.avatar.b { background: linear-gradient(135deg, #2a3466, #1a1f3d); }
.heart { font-size: 22pt; color: #ff6fa6; padding-top: 6mm; }
.minis { display: flex; justify-content: space-around; margin-top: 4mm; }
.mini { text-align: center; font-size: 9pt; color: #8d93b3; } .mini b { display: block; color: #e8eaf6; font-size: 9.5pt; margin-top: -1mm; }
.verdict { margin-top: 6mm; padding-top: 5mm; border-top: 0.25mm solid rgba(190,205,255,0.2); position: relative; padding-right: 36mm; min-height: 28mm; }
.stamp { position: absolute; right: 0; bottom: 0; transform: rotate(-14deg); border: 0.7mm solid; border-radius: 50%; width: 32mm; height: 32mm; display: flex; align-items: center; justify-content: center; text-align: center; font-weight: 800; font-size: 9pt; letter-spacing: .06em; padding: 3mm; line-height: 1.2; }
.stamp.bad { color: #e5833a; border-color: #e5833a; } .stamp.mid { color: #e0b45a; border-color: #e0b45a; } .stamp.good { color: #4ade80; border-color: #4ade80; }
table.facts { width: 100%; border-collapse: collapse; }
table.facts td { padding: 2.6mm 2mm; font-size: 11pt; border-bottom: 0.2mm solid rgba(190,205,255,0.08); }
table.facts td.l { text-align: left; width: 34%; color: #fff; } table.facts td.m { text-align: center; color: #8d93b3; font-size: 9.5pt; width: 32%; } table.facts td.r { text-align: right; width: 34%; color: #fff; }
table.facts tr.head td { font-size: 15pt; font-weight: 700; padding-bottom: 5mm; }
table.facts tr.sep td { border-bottom: 0.3mm solid rgba(190,205,255,0.2); padding: 1mm; }
.charts { display: flex; gap: 6mm; } .chartbox { flex: 1; background: rgba(20,24,48,.8); border-radius: 3mm; padding: 4mm; text-align: center; border: 0.2mm solid rgba(190,205,255,0.12); }
.chartbox .t { color: #d7b6ec; font-size: 11pt; margin-bottom: 2mm; }
svg.kundli { width: 100%; height: auto; } svg .kl { stroke: #6b7194; stroke-width: 1.4; fill: none; } svg .hn { fill: #9aa0c3; font-size: 11px; text-anchor: middle; } svg .hp { fill: #f3d58c; font-size: 12px; font-weight: 700; text-anchor: middle; }
.gauge { text-align: center; margin: 2mm auto 5mm; width: 90mm; } .gauge.big { width: 110mm; } .gauge svg { width: 100%; } .gv { fill: #b6f24a; font-weight: 700; } .gc { color: #8d93b3; margin-top: -3mm; }
.grid2 { display: flex; flex-wrap: wrap; gap: 4mm; } .grid2 > .card { width: calc(50% - 2mm); margin-bottom: 0; }
.dosha { text-align: center; }
.pill { display: inline-block; padding: 1.2mm 8mm; border-radius: 10mm; font-weight: 700; font-size: 10.5pt; color: #fff; }
.pill.no { background: #2a8247; } .pill.yes { background: #b8452d; } .pill.mid { background: #b8862d; }
.numbers { font-size: 34pt; font-weight: 700; color: #fff; } .numbers small { color: #8d93b3; font-size: 18pt; }
.colour { display: inline-flex; align-items: center; margin-right: 6mm; font-weight: 600; font-size: 10.5pt; }
.colour i { width: 4mm; height: 4mm; border-radius: 50%; display: inline-block; margin-right: 2mm; border: 0.2mm solid rgba(255,255,255,.4); }
.twocol { display: flex; gap: 4mm; } .twocol > .card { flex: 1; }
.disclaimer { font-size: 9pt; color: #8d93b3; text-align: center; margin-top: 8mm; }
.tight .card { padding: 3.2mm 5mm; margin-bottom: 2.6mm; } .tight .gauge { width: 70mm; margin-bottom: 2mm; } .tight p { margin-bottom: 2mm; } .tight h2 { margin-top: 0; }
.note { font-size: 9.5pt; color: #8d93b3; text-align: center; margin-top: 3mm; }
`;

const COLOUR_HEX: Record<string, string> = {
  red: '#e03131', blue: '#3b82f6', 'light blue': '#a5d8e6', green: '#2f9e44', yellow: '#facc15', white: '#f1f3f5', pink: '#f783ac',
  orange: '#fd7e14', purple: '#9775fa', gold: '#e0b45a', silver: '#ced4da', cream: '#f5ecd5', maroon: '#7a1f2b', black: '#2b2b2b', brown: '#8b5a3c', violet: '#845ef7', saffron: '#f59f00', grey: '#868e96', gray: '#868e96',
};

function page(inner: string, ctx: { title: string; sub: string; n: number; total: number }): string {
  return `<section class="page"><div class="stars"></div>
    <div class="run"><div><b>${esc(ctx.title)}</b><br/><i>${esc(ctx.sub)}</i></div><div class="brand" style="font-size:9pt;letter-spacing:.3em">PALM SETU</div></div>
    ${inner}<div class="foot">Page ${ctx.n} of ${ctx.total}</div></section>`;
}

function kootaCard(name: string, obtained: number, max: number, text?: string): string {
  return `<div class="card"><div class="rowtitle"><span class="score">${esc(obtained)}/${esc(max)}</span><h3>${esc(name)}</h3></div>
    ${text ? `<p>${esc(text)}</p>` : '<p class="muted">Written explanation is unavailable for this item.</p>'}</div>`;
}

function doshaBlock(d: DoshaResult, a: ReportPerson, b: ReportPerson, text?: string): string {
  const sev = d.presence ? (d.severity === 'high' ? 'yes' : 'mid') : 'no';
  return `<div class="dosha"><h2 style="margin-top:0">${esc(d.name)}</h2>
    <div class="people" style="margin:3mm 0 1mm"><div class="person"><div class="avatar">${esc(initials(a.name))}</div>${esc(firstName(a.name))}<div class="muted" style="font-size:9pt">${esc(d.perProfile.profileA)}</div></div>
    <div class="heart">♥</div><div class="person"><div class="avatar b">${esc(initials(b.name))}</div>${esc(firstName(b.name))}<div class="muted" style="font-size:9pt">${esc(d.perProfile.profileB)}</div></div></div>
    <span class="pill ${sev}">${d.presence ? `Present${d.severity ? ` · ${esc(d.severity)}` : ''}` : 'Not present'}</span>
    <p style="margin-top:3mm">${esc(text ?? d.basis)}</p></div>`;
}

export function buildReportDocument(input: ReportDocumentInput): { html: string; filename: string } {
  const { a, b, result, ai } = input;
  const ca = computeChart(a);
  const cb = computeChart(b);
  const verdict = verdictFor(result);
  const title = 'Marriage Compatibility';
  const sub = `For ${a.name} and ${b.name}`;
  const created = fmtLongDate(input.createdAt);
  const certNo = input.reportId.replace(/\D/g, '').padEnd(11, '7').slice(0, 11);

  const ex = (m: Record<string, string> | undefined, k: string) => m?.[k];
  const pages: string[] = [];
  const add = (inner: string) => pages.push(inner);

  // 1. Cover
  add(`<div class="cover"><div class="mark">✦</div><div class="brand">PALM SETU</div><div class="muted" style="margin-top:2mm">Vedic astrology, palmistry &amp; wellness</div>
    <div class="ring">💍</div><h1>Marriage Compatibility<br/>Report</h1><div class="muted" style="margin-top:8mm">For</div>
    <div class="names">${esc(a.name)} and ${esc(b.name)}</div><div class="gold" style="font-weight:600">Guidance for Lifetime</div></div>
    <div class="coverfoot"><div><small>Ordered By :</small><span>${esc(input.orderedBy)}</span></div><div><small>Created on :</small><span>${esc(created)}</span></div></div>`);

  // 2. Certificate
  add(`<div class="center" style="margin-top:6mm"><div class="mark" style="width:16mm;height:16mm;font-size:18pt">✦</div><div class="brand" style="font-size:14pt">PALM SETU</div></div>
    <div class="cert"><div class="center"><h2 style="margin-top:0;color:#c9ccea">Marriage Compatibility</h2></div>
      <div class="people"><div class="person"><div class="avatar">${esc(initials(a.name))}</div><b>${esc(firstName(a.name))}</b></div><div class="heart">♥</div><div class="person"><div class="avatar b">${esc(initials(b.name))}</div><b>${esc(firstName(b.name))}</b></div></div>
      <div class="minis"><div class="mini">${arcMini(result.gunaMilan.totalObtained, 36)}<b>${esc(result.gunaMilan.totalObtained)}/36</b>Guna Milan</div>
        <div class="mini">${arcMini(result.bhavaMilan.totalObtained, 30)}<b>${esc(result.bhavaMilan.totalObtained)}/30</b>Bhava Milan</div>
        <div class="mini">${arcMini(result.grahaMilan.totalObtained, 30)}<b>${esc(result.grahaMilan.totalObtained)}/30</b>Graha Milan</div></div>
      <div class="verdict"><p style="font-size:12.5pt;color:#fff">${esc(verdict.text)}</p>
        <div class="stamp ${verdict.tone}">${esc(verdict.stamp)}</div>
        <div class="muted" style="font-size:9pt;margin-top:4mm">Certificate #${esc(certNo)} issued by <span style="color:#c9b6ff">Palm Setu</span></div></div></div>
    <div class="coverfoot"><div><small>Ordered By :</small><span>${esc(input.orderedBy)}</span></div><div><small>Created on :</small><span>${esc(created)}</span></div></div>`);

  // 3. Birth details
  const cell = (l: string, m: string, r: string) => `<tr><td class="l">${esc(l)}</td><td class="m">${esc(m)}</td><td class="r">${esc(r)}</td></tr>`;
  const genderLabel = (g: string | null) => (g === 'woman' ? 'Female' : g === 'man' ? 'Male' : g && g !== 'unspecified' && g !== 'prefer-not-to-say' ? g : 'Not specified');
  add(`<div class="card" style="margin-top:10mm"><table class="facts">
    <tr class="head"><td class="l" colspan="1">${esc(a.name)}</td><td></td><td class="r">${esc(b.name)}</td></tr>
    ${cell(genderLabel(a.gender), 'Gender', genderLabel(b.gender))}
    ${cell(fmtDate(a.birthDate), 'Date of Birth', fmtDate(b.birthDate))}
    ${cell(a.birthPlace ?? 'Not given', 'Place of Birth', b.birthPlace ?? 'Not given')}
    ${cell(fmtTime(a.birthTime), 'Time of Birth', fmtTime(b.birthTime))}
    <tr class="sep"><td colspan="3"></td></tr>
    ${cell(ca.ascendant ?? 'Needs birth time', 'Ascendant', cb.ascendant ?? 'Needs birth time')}
    ${cell(ca.sunVedic, 'Sun Sign (Vedic)', cb.sunVedic)}
    ${cell(a.sunSignTropical, 'Sun Sign (Western)', b.sunSignTropical)}
    ${cell(ca.moonSign, 'Moon Sign', cb.moonSign)}
    <tr class="sep"><td colspan="3"></td></tr>
    ${cell(ca.nakshatra, 'Nakshatra', cb.nakshatra)}
    ${cell(String(ca.charan), 'Nakshatra Charan', String(cb.charan))}
    ${cell(ca.nakshatraLord, 'Nakshatra Lord', cb.nakshatraLord)}
    </table></div><p class="note">NOTE: Sun sign predictions in this report are calculated using Vedic (sidereal) astrology.</p>`);

  // 4. Kundlis
  const chartPair = (p: ReportPerson, c: PersonChart) =>
    c.d1 && c.d9 && c.ascSign !== null && c.d9AscSign !== null
      ? `<h2 class="center" style="margin-top:2mm">${esc(firstName(p.name))}'s Kundli</h2><div class="charts">
          <div class="chartbox"><div class="t">Janam kundali (D1)</div>${northIndianChart(c.d1, c.ascSign)}</div>
          <div class="chartbox"><div class="t">Navmansh kundali (D9)</div>${northIndianChart(c.d9, c.d9AscSign)}</div></div>`
      : `<h2 class="center" style="margin-top:2mm">${esc(firstName(p.name))}'s Kundli</h2><div class="card center muted">A kundli chart needs an exact birth time and birth place. These were not available for ${esc(firstName(p.name))}, so the chart is not shown.</div>`;
  add(`<div style="margin-top:6mm">${chartPair(a, ca)}<div style="height:6mm"></div>${chartPair(b, cb)}</div>
    <p class="note">Signs are numbered 1 (Aries) to 12 (Pisces). Su Sun · Mo Moon · Ma Mars · Me Mercury · Ju Jupiter · Ve Venus · Sa Saturn · Ra Rahu · Ke Ketu.</p>`);

  // 5-6. Guna Milan
  const kootas = result.gunaMilan.kootas;
  add(`<h2 style="margin-top:4mm">Guna Milan (Ashtakoota Matching)</h2>
    <p>Guna Milan is the traditional system of matching 36 qualities (gunas) between two horoscopes to assess compatibility in marriage. It looks at harmony in mental, emotional and physical aspects of the relationship.</p>
    ${gauge(result.gunaMilan.totalObtained, 36, 'Guna Milan Score', true)}
    ${kootas.slice(0, 2).map((k) => kootaCard(k.name, k.obtainedPoints, k.maxPoints, ex(ai?.kootaExplanations, k.name))).join('')}`);
  add(`<div style="margin-top:6mm">${kootas.slice(2).map((k) => kootaCard(k.name, k.obtainedPoints, k.maxPoints, ex(ai?.kootaExplanations, k.name))).join('')}</div>`);

  // 7. Bhava + Graha
  const cats = <T extends { name: string; maxPoints: number; result: any }>(items: T[], expl?: Record<string, string>) =>
    items.map((c) => c.result.available
      ? kootaCard(c.name, c.result.obtainedPoints, c.maxPoints, expl?.[c.name] ?? who(c.result.basis))
      : `<div class="card"><div class="rowtitle"><span class="score" style="color:#8d93b3">—/${esc(c.maxPoints)}</span><h3>${esc(c.name)}</h3></div><p class="muted">${esc(c.result.reason)}</p></div>`).join('');
  const who = (t: string) => t.replace(/Profile A/g, firstName(a.name)).replace(/Profile B/g, firstName(b.name));
  add(`<div class="tight"><h2 style="margin-top:4mm">Bhava Milan (House Matching)</h2>
    <p>Bhava Milan compares the houses (bhavas) of both charts to see how family, career, wealth and children line up for the couple.</p>
    ${gauge(result.bhavaMilan.totalObtained, 30, 'Bhava Milan Score')}
    ${result.bhavaMilan.unavailableMax > 0 ? `<p class="note">${esc(result.bhavaMilan.unavailableMax)} points could not be scored because an exact birth time and place are needed.</p>` : ''}
    ${cats(result.bhavaMilan.categories, ai?.bhavaExplanations)}</div>`);
  add(`<div class="tight"><h2 style="margin-top:4mm">Graha Milan (Planet Matching)</h2>
    <p>Graha Milan studies the planets in both charts and how they influence the relationship, prosperity, health and stability of the marriage.</p>
    ${gauge(result.grahaMilan.totalObtained, 30, 'Graha Milan Score')}
    ${result.grahaMilan.unavailableMax > 0 ? `<p class="note">${esc(result.grahaMilan.unavailableMax)} points could not be scored because an exact birth time and place are needed.</p>` : ''}
    ${cats(result.grahaMilan.categories, ai?.grahaExplanations)}</div>`);

  // 8. Much more to know
  const nums = ai?.muchMoreToKnow.compatibleNumbers ?? [];
  const cols = ai?.muchMoreToKnow.compatibleColours ?? [];
  add(`<h2 style="margin-top:4mm">Much More to Know</h2>
    <div class="twocol"><div class="card"><div class="muted">Compatible Numbers</div><div class="numbers">${nums.length ? nums.map(esc).join(' <small>&amp;</small> ') : '—'}</div></div>
      <div class="card"><div class="muted" style="margin-bottom:2mm">Compatible Colours</div>${cols.length ? cols.map((c) => `<div class="colour" style="display:flex;margin-bottom:2mm"><i style="background:${COLOUR_HEX[c.toLowerCase()] ?? '#9aa0c3'}"></i>${esc(c.toUpperCase())}</div>`).join('') : '<span class="muted">—</span>'}</div></div>
    ${ai?.muchMoreToKnow.note ? `<p class="note">${esc(ai.muchMoreToKnow.note)}</p>` : ''}
    <h2>Karmic Connection</h2><div class="card"><p style="margin:0">${esc(ai?.karmicConnection ?? 'Interpretation unavailable for this report.')}</p></div>`);

  // 9. Doshas (two per page)
  const doshaText = (d: DoshaResult) => ai?.doshaExplanations[d.name];
  for (let i = 0; i < result.doshas.length; i += 2) {
    add(`<div class="card" style="margin-top:8mm">${result.doshas.slice(i, i + 2).map((d) => doshaBlock(d, a, b, doshaText(d))).join('<hr style="border:0;border-top:0.2mm solid rgba(190,205,255,.18);margin:6mm 0"/>')}</div>`);
  }

  // 10. Remedies
  const remedyFor = (p: ReportPerson, c: PersonChart) => {
    const ruler = SIGN_RULER[c.moonSignIndex];
    return { name: firstName(p.name), ruler, ...REMEDIES[ruler] };
  };
  const ra = remedyFor(a, ca), rb = remedyFor(b, cb);
  const manglik = result.doshas.find((d) => d.name === 'Mangal Dosha' && d.presence);
  add(`<h2 style="margin-top:4mm" class="center">Remedies to Strengthen Marriage</h2>
    <div class="card"><h3>Mantras &amp; Rituals</h3>
      <p>${manglik
        ? 'A Mangal Dosha is present in this match. Chanting “Om Angarakaya Namah” 108 times on Tuesdays, reciting the Hanuman Chalisa and offering red flowers are the traditional remedies.'
        : 'Neither chart shows a Mangal Dosha issue that needs a special remedy. For a smooth path towards a happy marriage, chant “Om Shreem Hreem Mangale Gauri Vivaha Badha Nashaya Swaha” 108 times daily.'}</p>
      <p>${esc(ra.name)}: “${esc(ra.mantra)}”. ${esc(rb.name)}: “${esc(rb.mantra)}”. Chant each 108 times on the weekday of the ruling planet.</p></div>
    ${[ra, rb].map((r) => `<div class="card"><h3>Gemstone (${esc(r.name)})</h3><p>With a ${esc(r.ruler)}-ruled Moon sign, ${esc(r.name)}'s traditional gemstone is <b>${esc(r.gem)}</b>. It is said to support emotional steadiness and harmony at home.${r.caution ? ` ${esc(r.caution)}` : ''}</p></div>`).join('')}
    <div class="card"><h3>Charity</h3><p>${esc(ra.name)}: donate ${esc(ra.charity)}. ${esc(rb.name)}: donate ${esc(rb.charity)}. Giving without expectation is traditionally believed to bring positive karma to the marriage.</p></div>
    <p class="note">These are traditional suggestions for reflection, not medical or financial advice. Please consult a qualified astrologer before wearing any gemstone.</p>`);

  // 11. Closing
  add(`<div class="center" style="margin-top:20mm"><div class="mark">✦</div><div class="brand">PALM SETU</div>
    <h2 style="margin-top:12mm">A Note from Palm Setu</h2>
    <p style="max-width:130mm;margin:0 auto 6mm">Thank you ${esc(input.orderedBy)} for choosing this report. We created Palm Setu to offer thoughtful astrological insight that works as a gentle guide, not a verdict. Every relationship is shaped by the choices two people make together.</p>
    <div class="disclaimer"><b>Disclaimer:</b> This report is based on the information you provided and traditional astrological principles. It is for guidance and reflection and is not a substitute for professional advice. Please do not make major life decisions based only on this report.</div>
    <p class="note" style="margin-top:10mm">support@palmsetu.com · palmsetu.com</p></div>`);

  const total = pages.length;
  const body = pages.map((inner, i) => (i === 0 || i === 1 || i === total - 1)
    ? `<section class="page"><div class="stars"></div>${i > 1 ? '' : ''}${inner}</section>`
    : page(inner, { title, sub, n: i + 1, total })).join('\n');

  const safeName = `${firstName(a.name)}-${firstName(b.name)}`.replace(/[^A-Za-z0-9-]+/g, '') || 'Report';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
    <title>Marriage Compatibility Report - ${esc(a.name)} and ${esc(b.name)}</title><style>${CSS}</style></head><body>${body}</body></html>`;
  return { html, filename: `Palm-Setu-Marriage-Report-${safeName}.pdf` };
}
