// The website's astrology calculators. Each one is computed by the Palm Setu
// server (server/src/calculators) on the same engine the app's readings use.

export type CalcCategory = 'birth' | 'dasha' | 'compat' | 'dosha' | 'remedy' | 'numerology';
export type CalcInput = 'person' | 'pair' | 'panchang' | 'date';

export type Calculator = {
  id: string;
  title: string;
  category: CalcCategory;
  summary: string;
  input: CalcInput;
  ask: string; // a follow-up the AI Astrologer can answer
};

export const CATEGORIES: { id: CalcCategory; label: string; tint: string }[] = [
  { id: 'birth', label: 'Birth chart', tint: '#5EC8E5' },
  { id: 'dasha', label: 'Dasha & transit', tint: '#A78BFA' },
  { id: 'compat', label: 'Compatibility', tint: '#F08DB5' },
  { id: 'dosha', label: 'Doshas', tint: '#E7A98C' },
  { id: 'remedy', label: 'Remedies', tint: '#E8B85C' },
  { id: 'numerology', label: 'Numerology', tint: '#7BD3A1' },
];

export const CALCULATORS: Calculator[] = [
  { id: 'kundli', title: 'Free Kundli Maker', category: 'birth', input: 'person', summary: 'Your full Vedic birth chart: North Indian chart, all nine grahas with sign, house, nakshatra and dignity, and the yogas they form.', ask: 'What are the strongest houses in my chart?' },
  { id: 'moon-sign', title: 'Moon Sign (Rashi) & Nakshatra', category: 'birth', input: 'person', summary: 'Your Janma Rashi, birth nakshatra and pada, its ruling planet and deity, plus your Vedic and Western Sun signs.', ask: 'What does my Moon sign say about my emotional nature?' },
  { id: 'lagna', title: 'Ascendant (Lagna) Calculator', category: 'birth', input: 'person', summary: 'The sign rising at your birth, its degree and lord, and where that lord sits in your chart.', ask: 'What does my Ascendant say about my personality?' },
  { id: 'nakshatra', title: 'Nakshatra Finder', category: 'birth', input: 'person', summary: 'Your birth star and pada with its lord, deity, symbol, Gana, Yoni, Nadi and the traditional starting syllable for names.', ask: 'What does my birth nakshatra say about me?' },
  { id: 'navamsa', title: 'Navamsa (D9) Chart', category: 'birth', input: 'person', summary: 'The ninth divisional chart, read for marriage and inner strength, with Vargottama planets highlighted.', ask: 'What does the Navamsa chart show about marriage?' },
  { id: 'dasha', title: 'Vimshottari Dasha Calculator', category: 'dasha', input: 'person', summary: 'The full 120-year cycle: every Mahadasha with its nine Antardashas, and the Pratyantardashas you are in now.', ask: 'What does my current Mahadasha mean for me?' },
  { id: 'sade-sati', title: 'Shani Sade Sati Calculator', category: 'dasha', input: 'person', summary: 'Whether Saturn’s 7.5-year transit over your Moon is active, its three phases with dates, and Dhaiya periods.', ask: 'How should I approach Shani Sade Sati?' },
  { id: 'ashtakavarga', title: 'Ashtakavarga Calculator', category: 'dasha', input: 'person', summary: 'Bindu points for every house and planet (Sarvashtakavarga, 337 in total) to judge house strength and transit support.', ask: 'Which houses are strongest in my Ashtakavarga?' },
  { id: 'panchang', title: 'Panchang & Muhurat', category: 'dasha', input: 'panchang', summary: 'Tithi, vara, nakshatra, yoga and karana for any day and city, with Rahu Kaal, Abhijit Muhurat and Choghadiya.', ask: 'Is today a good day to start something new?' },
  { id: 'kundli-milan', title: 'Kundli Milan (Matchmaking)', category: 'compat', input: 'pair', summary: 'Ashtakoota Guna Milan out of 36, koota by koota, with Bhava and Graha Milan and the marriage doshas.', ask: 'What is Guna Milan and how much does the score matter?' },
  { id: 'mangal-dosha', title: 'Mangal Dosha Calculator', category: 'dosha', input: 'person', summary: 'Checks Mars in the 1st, 2nd, 4th, 7th, 8th or 12th house from the Lagna, Moon and Venus, with the classic cancellations.', ask: 'What is Mangal Dosha and how is it traditionally handled?' },
  { id: 'kaal-sarp', title: 'Kaal Sarp Dosha Calculator', category: 'dosha', input: 'person', summary: 'Whether all seven planets fall between Rahu and Ketu, and which of the 12 named types it is.', ask: 'What does Kaal Sarp Dosha mean?' },
  { id: 'gemstone', title: 'Gemstone Advisor', category: 'remedy', input: 'person', summary: 'Your Moon-sign stone plus stones by life goal (career, wealth, love, luck) from your house lords, with the classical cautions.', ask: 'Why was this gemstone suggested for me?' },
  { id: 'numerology', title: 'Numerology Calculator', category: 'numerology', input: 'date', summary: 'Moolaank, Bhagyank and personal year from your birth date, plus your Chaldean name number and how it harmonises.', ask: 'What does my destiny number mean?' },
];

export const PLANET_ABBR: Record<string, string> = {
  Lagna: 'As', Sun: 'Su', Moon: 'Mo', Mars: 'Ma', Mercury: 'Me', Jupiter: 'Ju', Venus: 'Ve', Saturn: 'Sa', Rahu: 'Ra', Ketu: 'Ke',
};

export const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
