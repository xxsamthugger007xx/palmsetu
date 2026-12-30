// Original Palm Setu articles. Each links to the calculator that puts the
// idea to work. House style: no em dashes; interpretive, not predictive.

export type Article = {
  slug: string;
  title: string;
  summary: string;
  tag: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  calculator?: { id: string; label: string };
  sections: { heading?: string; body: string[] }[];
};

export const ARTICLES: Article[] = [
  {
    slug: 'shani-sade-sati-explained',
    title: 'Shani Sade Sati, explained without the fear',
    summary: 'What the seven and a half years actually are, how the three phases work, and why most of what you have heard is only half the story.',
    tag: 'Transits',
    date: '2026-12-22',
    minutes: 5,
    calculator: { id: 'sade-sati', label: 'Check your Sade Sati dates' },
    sections: [
      {
        body: [
          'Few phrases cause as much worry in Indian households as "Sade Sati has started". Yet the idea underneath it is simple astronomy, and the traditional reading of it is far more balanced than its reputation.',
        ],
      },
      {
        heading: 'What it is',
        body: [
          'Saturn takes about 29.5 years to circle the zodiac, so it spends roughly two and a half years in each sign. Sade Sati is the stretch when Saturn passes through three consecutive signs: the one before your Moon sign, your Moon sign itself, and the one after it. Three signs at about two and a half years each gives the famous seven and a half years.',
          'Because it is counted from the Moon sign, everyone with the same Moon sign shares the same Sade Sati dates. Your own chart then decides how it feels.',
        ],
      },
      {
        heading: 'The three phases',
        body: [
          'The rising phase (Saturn in the 12th from the Moon) is traditionally linked with expenses, sleep and letting go. The peak phase (Saturn over the Moon) is the most personal: responsibility, emotional pressure and maturing. The setting phase (Saturn in the 2nd) is linked with family, money and speech.',
          'Saturn regularly turns retrograde, so it can step back into the previous sign for a few months. That is why a phase can appear twice on a calculator.',
        ],
      },
      {
        heading: 'What tradition actually says',
        body: [
          'Saturn is the planet of effort, structure and time. Its transit over the Moon asks for patience and steady work, and it rewards both. Many people complete degrees, build businesses or settle into long-term commitments during Sade Sati. Astrologers also look at whether Saturn is a friendly planet for your Ascendant, its strength in your chart, and the dasha you are running before saying anything about how heavy the period will be.',
          'A related idea, Dhaiya, covers Saturn in the 4th or 8th sign from the Moon for about two and a half years each.',
        ],
      },
      {
        heading: 'Using it well',
        body: [
          'Treat it as a long season for consolidation: finish what you start, keep commitments realistic, look after sleep and health, and avoid shortcuts. Traditional practices such as Saturday charity or Hanuman worship are offered as ways to stay steady, not as cures.',
        ],
      },
    ],
  },
  {
    slug: 'vimshottari-dasha-guide',
    title: 'How Vimshottari Dasha timing works',
    summary: 'Why your Moon’s nakshatra sets a 120-year clock, how Mahadashas divide into Antardashas, and how astrologers actually read them.',
    tag: 'Dasha',
    date: '2026-12-20',
    minutes: 6,
    calculator: { id: 'dasha', label: 'See your full dasha tree' },
    sections: [
      {
        body: ['If a birth chart is a map, the dasha system is the clock that says which part of the map is active. Vimshottari, the most widely used system, divides a 120-year life into nine planetary periods.'],
      },
      {
        heading: 'The nine periods',
        body: [
          'The order never changes: Ketu 7 years, Venus 20, Sun 6, Moon 10, Mars 7, Rahu 18, Jupiter 16, Saturn 19 and Mercury 17. Each of the 27 nakshatras belongs to one of these planets, three nakshatras each.',
          'Your Moon’s nakshatra at birth decides which period you are born into. How far the Moon had travelled through that nakshatra decides how much of that first period is left. Someone born with the Moon early in Bharani starts with most of a 20-year Venus period; someone born late in it starts with only a few years.',
        ],
      },
      {
        heading: 'Periods within periods',
        body: [
          'Each Mahadasha divides into nine Antardashas in the same order and proportions, starting with its own lord. Each Antardasha divides again into Pratyantardashas. So a moment in time is described as, for example, Jupiter Mahadasha, Saturn Antardasha, Mercury Pratyantardasha.',
        ],
      },
      {
        heading: 'How they are read',
        body: [
          'A period does not deliver the "nature" of its planet on its own. Astrologers look at where the planet sits in your chart, which houses it rules, its dignity (exalted, own sign, debilitated) and the yogas it forms. A Saturn period can be the most productive of a life for a Taurus or Libra Ascendant, for whom Saturn is the Yogakaraka.',
          'The Antardasha lord is read in relation to the Mahadasha lord: friendly planets working together are traditionally smoother than enemies.',
        ],
      },
      {
        heading: 'Why birth time matters',
        body: ['The Moon moves about half a degree an hour, so a wrong birth time shifts every dasha date. An hour can move period boundaries by several months.'],
      },
    ],
  },
  {
    slug: 'mangal-dosha-what-it-checks',
    title: 'Mangal Dosha: what the check actually looks at',
    summary: 'The six houses, the three reference points, the cancellations, and why a simple yes or no is only the start.',
    tag: 'Doshas',
    date: '2026-12-18',
    minutes: 4,
    calculator: { id: 'mangal-dosha', label: 'Run the Mangal Dosha check' },
    sections: [
      { body: ['Being called "Manglik" can feel like a verdict. In tradition it is a matching consideration with many qualifications, and those qualifications matter more than the label.'] },
      {
        heading: 'The basic rule',
        body: [
          'Mars is checked in the 1st, 2nd, 4th, 7th, 8th and 12th houses. Northern tradition usually counts from the Ascendant, and many astrologers also count from the Moon and from Venus. Some southern schools leave out the 2nd house. Mars in one of these houses is traditionally said to bring intensity or friction into partnership.',
        ],
      },
      {
        heading: 'Cancellations',
        body: [
          'Classical and later texts list many exceptions. The most common: Mars in its own signs (Aries, Scorpio) or exalted (Capricorn); certain Ascendants for whom Mars is a benefic; Jupiter’s aspect on Mars; and two partners who both have it, which is traditionally considered a match.',
          'Some families also consider age: a widespread belief holds that its effect softens after 28. That belief is popular rather than classical.',
        ],
      },
      {
        heading: 'Keeping it in proportion',
        body: ['Six of the twelve houses qualify, so about half of all charts have Mars in one of them counted from the Ascendant alone, and most charts do from at least one of the three reference points. Mangal Dosha was meant as one input in matching, alongside Guna Milan and the full charts, and never as a reason on its own to accept or reject a person.'],
      },
    ],
  },
  {
    slug: 'kundli-milan-beyond-36',
    title: 'Kundli Milan beyond the 36-point score',
    summary: 'What each of the eight kootas measures, why Nadi and Bhakoot carry so much weight, and what the score leaves out.',
    tag: 'Compatibility',
    date: '2026-12-15',
    minutes: 6,
    calculator: { id: 'kundli-milan', label: 'Match two charts' },
    sections: [
      { body: ['"How many gunas matched?" is often the first question in a marriage conversation. The number comes from Ashtakoota, a comparison of the two Moon signs and nakshatras across eight factors.'] },
      {
        heading: 'The eight kootas',
        body: [
          'Varna (1 point) compares spiritual temperament by Moon sign. Vashya (2) looks at mutual influence. Tara (3) counts the nakshatras between the two Moons for auspicious positions. Yoni (4) pairs each nakshatra with an animal for physical and instinctive compatibility. Graha Maitri (5) compares the friendship of the Moon-sign lords. Gana (6) compares temperament: Deva, Manushya or Rakshasa. Bhakoot (7) looks at the distance between the Moon signs. Nadi (8) compares the three Nadis.',
          'The weighting tells you what tradition cared about most: Nadi and Bhakoot together are 15 of the 36 points.',
        ],
      },
      {
        heading: 'Reading the score',
        body: [
          'Under 18 is traditionally discouraged, 18 to 24 is acceptable, 25 to 32 good and above 32 excellent. But two charts can score 28 with a Nadi Dosha, or 16 with every dosha cancelled.',
        ],
      },
      {
        heading: 'What it leaves out',
        body: [
          'Guna Milan only uses the Moon. Astrologers also compare the 7th houses and their lords (Bhava Milan), the strength of Venus and Jupiter, Mangal Dosha, the Navamsa charts and the running dashas. And no chart can measure the conversations, values and choices that make relationships work.',
        ],
      },
    ],
  },
  {
    slug: 'reading-the-panchang',
    title: 'Reading the Panchang: the five limbs of a day',
    summary: 'Tithi, vara, nakshatra, yoga and karana in plain language, and why everything is measured at sunrise.',
    tag: 'Panchang',
    date: '2026-12-12',
    minutes: 5,
    calculator: { id: 'panchang', label: 'Open today’s Panchang' },
    sections: [
      { body: ['A Panchang, literally "five limbs", describes each day by five astronomical quantities. Festivals, fasts and muhurats are all fixed from them.'] },
      {
        heading: 'The five limbs',
        body: [
          'Tithi is the lunar day: each time the Moon gains 12 degrees on the Sun, a new tithi begins. There are 15 in the waxing fortnight (Shukla Paksha) ending at Purnima and 15 in the waning fortnight (Krishna Paksha) ending at Amavasya.',
          'Vara is the weekday, each ruled by a planet. Nakshatra is the Moon’s position among the 27 lunar mansions. Yoga (not the exercise) is one of 27 divisions of the combined longitude of Sun and Moon. Karana is half a tithi; there are 11 karanas, of which Vishti (Bhadra) is traditionally avoided.',
        ],
      },
      {
        heading: 'Why sunrise',
        body: [
          'The limbs change at different times through the day and night. By the common rule (udaya tithi) the limb in force at local sunrise names the day. Because a tithi lasts between about 19 and 26 hours, one can occasionally skip a sunrise entirely (kshaya) or cover two (vriddhi). That is why two calendars, or two cities, can list a fast on different days.',
        ],
      },
      {
        heading: 'Timings within the day',
        body: ['The day is also divided into windows: Rahu Kaal, Yamaganda and Gulika are traditionally avoided for new starts; Abhijit Muhurat around midday is traditionally favourable; and the eight Choghadiyas give a quick guide for the rest of the day.'],
      },
    ],
  },
  {
    slug: 'rahu-kaal-and-choghadiya',
    title: 'Rahu Kaal and Choghadiya: using muhurat sensibly',
    summary: 'How these windows are calculated from sunrise and sunset, why they change every day, and how to use them without anxiety.',
    tag: 'Muhurat',
    date: '2026-12-10',
    minutes: 4,
    calculator: { id: 'panchang', label: 'See today’s timings for your city' },
    sections: [
      { body: ['Rahu Kaal is printed in newspapers and shown in apps every morning. It is not a fixed clock time: it is a share of your own day.'] },
      {
        heading: 'How Rahu Kaal is calculated',
        body: [
          'The daylight from local sunrise to sunset is split into eight equal parts. Each weekday assigns Rahu one of them: the 2nd part on Monday, 3rd on Saturday, 4th on Friday, 5th on Wednesday, 6th on Thursday, 7th on Tuesday and 8th on Sunday. In summer the parts are longer, and in a city further east the whole window moves earlier. Yamaganda and Gulika use the same method with different slots.',
        ],
      },
      {
        heading: 'Choghadiya',
        body: [
          'Day and night are each divided into eight Choghadiyas ruled in a fixed planetary order. Amrit, Shubh and Labh are favourable; Char is neutral and traditionally good for travel; Udveg, Kaal and Rog are avoided for beginnings. It is especially popular for business decisions in western India.',
        ],
      },
      {
        heading: 'Using them well',
        body: ['Tradition applies these windows to beginnings: signing, launching, travelling, buying. Work already under way does not need to stop. If an important start falls in Rahu Kaal and cannot move, many families simply begin a few minutes later, after it ends.'],
      },
    ],
  },
];
