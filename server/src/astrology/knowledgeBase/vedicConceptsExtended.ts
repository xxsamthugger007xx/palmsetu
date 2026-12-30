import { AstrologyKnowledgeEntry } from './types';

// Extended Vedic concepts behind the website's calculators, horoscopes and
// calendar. Original wording synthesising standard, widely published
// traditional definitions. Interpretive framing only: see each `limitations`.

const SRC = 'classical Vedic texts as commonly summarised (Brihat Parashara Hora Shastra, Phaladeepika) and established reference sites, synthesized';
const V = 'kb-astro-1.1';

type Seed = { id: string; name: string; aliases: string[]; summary: string; detailed: string; limitations: string; traits?: string[] };

const SEEDS: Seed[] = [
  {
    id: 'sade-sati', name: 'Shani Sade Sati', aliases: ['sade sati', 'sadesati', 'saade saati', 'shani sade sati', 'seven and a half years of saturn'],
    summary: 'The roughly 7.5 years Saturn takes to transit the 12th, 1st and 2nd signs counted from the natal Moon sign.',
    detailed: 'Saturn spends about two and a half years in each sign. Sade Sati begins when it enters the sign before the natal Moon (rising phase), peaks while it passes over the Moon sign itself, and ends when it leaves the sign after it (setting phase). Tradition associates the period with responsibility, pressure, slower results and maturing through effort; many people also report important achievements in it. Retrograde motion can make Saturn re-enter a sign, so the phases can repeat briefly. Most people experience Sade Sati two or three times in a lifetime.',
    limitations: 'A traditional transit period to reflect on, not a prediction of misfortune; its effect is always read together with the whole chart.',
  },
  {
    id: 'dhaiya', name: 'Shani Dhaiya (Kantaka and Ashtama Shani)', aliases: ['dhaiya', 'dhaiyya', 'small panoti', 'kantaka shani', 'ashtama shani'],
    summary: 'The roughly 2.5-year transits of Saturn through the 4th or 8th sign from the natal Moon.',
    detailed: 'When Saturn transits the 4th sign from the Moon it is called Kantaka Shani, traditionally linked with domestic and emotional strain or changes of residence. In the 8th sign it is Ashtama Shani, traditionally linked with unexpected obstacles, health vigilance and transformation. Each lasts about two and a half years and is often called a smaller version of Sade Sati.',
    limitations: 'A traditional transit indicator, not a certain outcome.',
  },
  {
    id: 'mangal-dosha', name: 'Mangal Dosha (Manglik)', aliases: ['mangal dosha', 'manglik', 'kuja dosha', 'mangalik', 'bhauma dosha'],
    summary: 'A traditional marriage-matching consideration when Mars occupies the 1st, 2nd, 4th, 7th, 8th or 12th house from the Ascendant, Moon or Venus.',
    detailed: 'Mars in these houses is traditionally said to bring intensity or friction into married life. Tradition lists many cancellations: Mars in its own sign (Aries, Scorpio) or exaltation (Capricorn), certain Ascendants, aspects from Jupiter, and both partners being Manglik. Southern and northern traditions differ on whether the 2nd house counts. Because so many exceptions exist, a raw yes/no is only the first step of the traditional assessment.',
    limitations: 'A traditional matching factor, never a reason in itself to reject a person or relationship.',
  },
  {
    id: 'kaal-sarp-dosha', name: 'Kaal Sarp Dosha', aliases: ['kaal sarp', 'kalsarp', 'kaal sarp yoga', 'kala sarpa'],
    summary: 'A configuration in which all seven classical planets fall on one side of the Rahu-Ketu axis.',
    detailed: 'When the Sun, Moon, Mars, Mercury, Jupiter, Venus and Saturn are all hemmed between Rahu and Ketu, the chart is described as having Kaal Sarp. Twelve named types (Anant, Kulik, Vasuki, Shankhpal, Padma, Mahapadma, Takshak, Karkotak, Shankhachud, Ghatak, Vishdhar, Sheshnag) follow the house Rahu occupies. It is a comparatively modern addition; the oldest classical texts do not describe it, and astrologers differ sharply on its weight.',
    limitations: 'Contested even within tradition; not a predictor of hardship.',
  },
  {
    id: 'nadi-dosha', name: 'Nadi Dosha', aliases: ['nadi dosha', 'nadi koota', 'same nadi'],
    summary: 'Arises in Guna Milan when both partners share the same Nadi (Adi, Madhya or Antya), which scores 0 of 8 points.',
    detailed: 'The 27 nakshatras are divided into three Nadis in a zig-zag sequence. Nadi Koota is the most heavily weighted of the eight kootas (8 points). Matching Nadis is traditionally associated with concerns about health and progeny; tradition also lists exceptions, for example the same nakshatra with different padas, or the same Moon sign with different nakshatras.',
    limitations: 'A traditional matching factor, not a medical claim.',
  },
  {
    id: 'bhakoot-dosha', name: 'Bhakoot Dosha', aliases: ['bhakoot', 'bhakoot dosha', 'rashi koota'],
    summary: 'Arises when the partners’ Moon signs are 2/12, 5/9 or 6/8 from each other, scoring 0 of 7 points.',
    detailed: 'Bhakoot (Rashi) Koota compares the distance between the two Moon signs. The 6/8 relationship is traditionally linked with friction, 2/12 with financial strain and 5/9 with differences over children. It is traditionally cancelled when both Moon signs share the same lord or the lords are friends.',
    limitations: 'A traditional matching factor, not a prediction.',
  },
  {
    id: 'vimshottari-dasha', name: 'Vimshottari Dasha', aliases: ['vimshottari', 'mahadasha', 'dasha system', 'dasa'],
    summary: 'A 120-year cycle of planetary periods whose starting point is set by the Moon’s nakshatra at birth.',
    detailed: 'The nine periods run in a fixed order: Ketu 7 years, Venus 20, Sun 6, Moon 10, Mars 7, Rahu 18, Jupiter 16, Saturn 19, Mercury 17. The lord of the birth nakshatra starts the cycle, and the Moon’s progress through that nakshatra sets how much of the first period remains at birth. Each Mahadasha divides into nine Antardashas in the same proportions, and each of those into Pratyantardashas. The planet ruling a period is read through its placement and the houses it rules in the birth chart.',
    limitations: 'A traditional timing framework, not a guarantee that events will occur in a given period.',
  },
  {
    id: 'gochara', name: 'Gochara (transits)', aliases: ['gochar', 'gochara', 'transit', 'transits from moon'],
    summary: 'The reading of current planetary positions counted as houses from the natal Moon sign.',
    detailed: 'Vedic transit reading usually counts from the Moon sign. Each planet has houses where its transit is traditionally favourable, for example Jupiter in the 2nd, 5th, 7th, 9th and 11th, Saturn and the nodes in the 3rd, 6th and 11th, the Sun in the 3rd, 6th, 10th and 11th. Refinements include Vedha (obstruction) points and Ashtakavarga bindus. Rashi horoscopes in Palm Setu are built on this method.',
    limitations: 'Sign-level transits apply to everyone sharing a Moon sign; a personal chart adds far more detail.',
  },
  {
    id: 'ashtakavarga', name: 'Ashtakavarga', aliases: ['ashtakavarga', 'ashtakvarga', 'bindu', 'sarvashtakavarga', 'sav'],
    summary: 'A point system in which the seven planets and the Ascendant contribute benefic points (bindus) to each sign.',
    detailed: 'For each planet, eight contributors (the seven planets and the Lagna) mark the signs where they lend support, following fixed tables from Brihat Parashara Hora Shastra. The resulting planet tables (Bhinnashtakavarga) sum to the Sarvashtakavarga, which always totals 337 bindus. A house with 28 or more is traditionally strong and below 25 weak; a planet transiting a sign where it holds 4 or more of its own bindus is traditionally supportive.',
    limitations: 'A traditional strength measure, best read alongside the rest of the chart.',
  },
  {
    id: 'navamsa', name: 'Navamsa (D9 chart)', aliases: ['navamsa', 'navamsha', 'd9', 'd-9 chart'],
    summary: 'The ninth divisional chart, made by dividing each sign into nine parts of 3°20′.',
    detailed: 'The Navamsa is the most consulted divisional chart. It is traditionally read for marriage and partnership, the inner strength of planets, and dharma. A planet occupying the same sign in the birth chart and the Navamsa is called Vargottama and is traditionally considered strengthened.',
    limitations: 'Highly sensitive to birth time: a few minutes can change the Navamsa Ascendant.',
  },
  {
    id: 'yogakaraka', name: 'Yogakaraka', aliases: ['yogakaraka', 'yoga karaka'],
    summary: 'A planet that rules both a kendra (4th, 7th or 10th) and a trikona (5th or 9th) house for a given Ascendant.',
    detailed: 'Because it lords over both an angular and a trinal house, the Yogakaraka is traditionally the most beneficial planet for that Ascendant: Saturn for Taurus and Libra, Mars for Cancer and Leo, Venus for Capricorn and Aquarius. Its periods and placement are read with special attention.',
    limitations: 'Its results still depend on placement and dignity.',
  },
  {
    id: 'raja-yoga', name: 'Raja Yoga', aliases: ['raja yoga', 'rajyoga', 'raj yoga'],
    summary: 'A combination of a kendra lord and a trikona lord, traditionally linked with status and success.',
    detailed: 'Kendras (1, 4, 7, 10) represent effort and structure, trikonas (1, 5, 9) represent merit and fortune. When their lords conjoin, exchange signs or aspect each other, the combination is called a Raja Yoga. Its results tend to show most clearly in the periods of the planets involved.',
    limitations: 'Many charts contain some Raja Yoga; strength and timing matter more than its presence.',
  },
  {
    id: 'dhana-yoga', name: 'Dhana Yoga', aliases: ['dhana yoga', 'wealth yoga', 'dhan yoga'],
    summary: 'Combinations between the lords of the 2nd and 11th houses (wealth and gains) and the 5th and 9th (merit and fortune).',
    detailed: 'Classical texts list many wealth combinations; the most cited is a connection between the 2nd and 11th lords, or between either of them and the 5th or 9th lord. Their strength depends on the dignity of the planets and the houses they occupy, and they are traditionally activated in the related dasha periods.',
    limitations: 'An indication of potential, not of a guaranteed amount of money.',
  },
  {
    id: 'gajakesari-yoga', name: 'Gajakesari Yoga', aliases: ['gajakesari', 'gaja kesari', 'gajkesari'],
    summary: 'Jupiter in a kendra (1st, 4th, 7th or 10th) from the Moon.',
    detailed: 'Named after the elephant and the lion, it is traditionally associated with intelligence, a good reputation and the ability to influence others. Its strength depends on Jupiter and the Moon being well placed and not debilitated.',
    limitations: 'A common yoga; its expression varies widely with the rest of the chart.',
  },
  {
    id: 'pancha-mahapurusha', name: 'Pancha Mahapurusha Yogas', aliases: ['pancha mahapurusha', 'ruchaka', 'bhadra', 'hamsa', 'malavya', 'sasa'],
    summary: 'Five yogas formed when Mars, Mercury, Jupiter, Venus or Saturn is in its own or exaltation sign in a kendra from the Ascendant.',
    detailed: 'Mars forms Ruchaka (courage, leadership), Mercury Bhadra (intellect, commerce), Jupiter Hamsa (wisdom, virtue), Venus Malavya (refinement, comfort, art) and Saturn Sasa (discipline, authority over people). Each is traditionally said to give a distinct personality signature and success in the planet’s domain.',
    limitations: 'Traditional character descriptions, not guarantees.',
  },
  {
    id: 'kemadruma-yoga', name: 'Kemadruma Yoga', aliases: ['kemadruma', 'kemdrum'],
    summary: 'No planet (other than the Sun and the nodes) in the 2nd or 12th from the Moon, or with it.',
    detailed: 'Traditionally associated with periods of feeling unsupported or financial ups and downs. Classical texts list many cancellations, such as planets in kendras from the Moon or the Ascendant, or a strong Moon, so it is rarely read in isolation.',
    limitations: 'Frequently cancelled; not a prediction of hardship.',
  },
  {
    id: 'panchang', name: 'Panchang', aliases: ['panchang', 'panchanga', 'hindu almanac'],
    summary: 'The Hindu almanac of five limbs for each day: tithi, vara, nakshatra, yoga and karana.',
    detailed: 'Tithi is the lunar day (each 12° of the Moon’s lead over the Sun), vara the weekday, nakshatra the Moon’s lunar mansion, yoga one of 27 combinations of the Sun’s and Moon’s longitudes, and karana half a tithi. Traditionally the limbs in force at local sunrise define the day, and they are used to choose auspicious times (muhurat) and fix festival dates.',
    limitations: 'Values depend on location and the calculation conventions of each almanac.',
  },
  {
    id: 'tithi', name: 'Tithi', aliases: ['tithi', 'lunar day'],
    summary: 'A lunar day: the time for the Moon to gain 12° on the Sun. There are 30 in a lunar month.',
    detailed: 'Fifteen tithis fall in the waxing half (Shukla Paksha) ending at Purnima, and fifteen in the waning half (Krishna Paksha) ending at Amavasya. Because the Moon’s speed varies, a tithi lasts roughly 19 to 26 hours, so occasionally one is skipped (kshaya) or spans two sunrises (vriddhi).',
    limitations: 'A calendrical unit; its traditional meanings are cultural, not predictive.',
  },
  {
    id: 'rahu-kaal', name: 'Rahu Kaal', aliases: ['rahu kaal', 'rahu kalam', 'rahukaal', 'yamaganda', 'gulika kaal'],
    summary: 'One eighth of the daytime, traditionally avoided for starting new work; its slot depends on the weekday.',
    detailed: 'The time from sunrise to sunset is divided into eight equal parts. Rahu Kaal is the 2nd part on Monday, 3rd on Saturday, 4th on Friday, 5th on Wednesday, 6th on Thursday, 7th on Tuesday and 8th on Sunday. Yamaganda and Gulika Kaal are calculated the same way with their own fixed slots.',
    limitations: 'A traditional timing custom.',
  },
  {
    id: 'choghadiya', name: 'Choghadiya', aliases: ['choghadiya', 'chaughadiya', 'chowghadiya'],
    summary: 'Eight day and eight night periods, each named Amrit, Shubh, Labh, Char, Udveg, Kaal or Rog.',
    detailed: 'Day and night are each split into eight equal Choghadiyas ruled in a fixed planetary sequence starting from the weekday lord. Amrit, Shubh and Labh are favourable, Char is neutral and good for travel, and Udveg, Kaal and Rog are avoided for new beginnings. It is popular in western India for choosing quick muhurats.',
    limitations: 'A traditional timing custom.',
  },
  {
    id: 'abhijit-muhurat', name: 'Abhijit Muhurat', aliases: ['abhijit', 'abhijit muhurat', 'abhijeet muhurat'],
    summary: 'The 8th of 15 daytime muhurtas, centred on local noon, traditionally auspicious for most beginnings.',
    detailed: 'The day from sunrise to sunset is divided into 15 muhurtas; the eighth is Abhijit. It is traditionally considered strong enough to support new work when no other muhurat is available, with the common exception of Wednesdays.',
    limitations: 'A traditional timing custom.',
  },
  {
    id: 'ekadashi', name: 'Ekadashi', aliases: ['ekadashi', 'ekadasi', 'gyaras'],
    summary: 'The 11th tithi of each fortnight, observed with fasting and devotion to Vishnu.',
    detailed: 'Ekadashi falls twice a month, in the waxing and waning fortnights, giving about 24 a year (26 in a year with an Adhik month). It is usually observed on the day Ekadashi is in force at sunrise, and the fast is broken (parana) the next morning within a prescribed window. Smarta and Vaishnava traditions can observe different days when the tithi spans two sunrises.',
    limitations: 'A religious observance; dates vary slightly by location and tradition.',
  },
  {
    id: 'sankranti', name: 'Sankranti', aliases: ['sankranti', 'makar sankranti', 'solar ingress'],
    summary: 'The moment the Sun enters a new sidereal sign; twelve occur each year.',
    detailed: 'Each Sankranti marks the start of a solar month. Makar Sankranti, the Sun’s entry into sidereal Capricorn around 14 January, is the best known and is celebrated across India. Mesha Sankranti in mid-April begins the solar new year in many regions.',
    limitations: 'An astronomical event with cultural observances.',
  },
  {
    id: 'adhik-maas', name: 'Adhik Maas', aliases: ['adhik maas', 'adhik mass', 'purushottam maas', 'mal maas', 'leap month'],
    summary: 'An extra lunar month inserted about every 32.5 months, when a lunar month contains no solar ingress.',
    detailed: 'Twelve lunar months are about 11 days shorter than a solar year. When a lunation passes without the Sun changing sign, that month is repeated as Adhik (extra) and takes the name of the regular month that follows. It is traditionally devoted to spiritual practice, and new ventures such as weddings are usually avoided in it.',
    limitations: 'A calendrical adjustment with cultural observances.',
  },
  {
    id: 'moolaank-bhagyank', name: 'Moolaank and Bhagyank', aliases: ['moolank', 'moolaank', 'mulank', 'bhagyank', 'destiny number', 'birth number', 'life path number'],
    summary: 'In Indian numerology, Moolaank is the reduced birth day and Bhagyank the reduced full birth date.',
    detailed: 'Moolaank (root number) adds the digits of the day of birth until one digit remains and is traditionally read for personality. Bhagyank (destiny number) adds every digit of the full date and is read for life direction. Each number is linked to a planet: 1 Sun, 2 Moon, 3 Jupiter, 4 Rahu, 5 Mercury, 6 Venus, 7 Ketu, 8 Saturn, 9 Mars. The Chaldean system adds a name number from the letters of the name.',
    limitations: 'A traditional symbolic system, not a scientific measure.',
  },
  {
    id: 'navaratna', name: 'Navaratna (planetary gemstones)', aliases: ['gemstone', 'navaratna', 'navratna', 'planetary gems', 'ratna'],
    summary: 'Nine gemstones traditionally linked to the nine grahas, worn to strengthen a planet.',
    detailed: 'Ruby (Sun), pearl (Moon), red coral (Mars), emerald (Mercury), yellow sapphire (Jupiter), diamond (Venus), blue sapphire (Saturn), hessonite (Rahu) and cat’s eye (Ketu). Tradition recommends strengthening only planets that are beneficial for the Ascendant, and cautions against stones for lords of the 6th, 8th or 12th house. Weekday, finger and metal conventions vary between schools.',
    limitations: 'A traditional practice with no proven physical effect; never a substitute for medical, financial or professional help.',
  },
];

export const VEDIC_CONCEPT_EXTENDED_ENTRIES: AstrologyKnowledgeEntry[] = SEEDS.map((s) => ({
  featureId: `vedic-concept-${s.id}`,
  category: 'vedicConcept',
  system: 'vedic',
  name: s.name,
  aliases: s.aliases,
  summary: s.summary,
  detailed: s.detailed,
  traits: s.traits,
  limitations: s.limitations,
  sourceType: SRC,
  version: V,
}));
