// All marketing copy for palmsetu.com lives here as typed constants.
//
// Sources of truth (keep in sync when they change):
//  - Feature names, taglines, free-tier limits: app/src/i18n/locales/en.json
//    ("intro", "home.sections", "paywall" keys).
//  - Premium prices: server/src/data/subscriptionPlans.ts (DEFAULT_BASE_PRICES).
//    These are admin-editable at runtime, so if prices are changed in the admin
//    panel, update PLANS below too.
//  - AI Astrologer question allowances: server/src/data/subscriptionQuestionAllowances.ts.
//  - Palm analysis claims: server/src/palmAnalysis/README.md. The analyzer is
//    vision-assisted and confidence-gated; it does NOT trace exact line geometry.
//    Never claim otherwise in copy.
//
// Purchases happen only inside the mobile app (App Store / Google Play billing
// via RevenueCat). There is no web checkout or web login; every "buy" CTA on
// this site leads to the app download.
//
// House style: never use the em dash character anywhere in this project.

export const SITE = {
  name: 'Palm Setu',
  url: 'https://palmsetu.com',
  title: 'Palm Setu: ask an AI astrologer, read your palm, explore your chart',
  description:
    'Ask Palm Setu\'s AI Astrologer questions about love, career and money, answered from your own birth chart. Plus AI-assisted palm reading, Vedic and Western astrology, tarot and compatibility in one profile. For iOS, Android and the web.',
  termsUrl: 'https://palmsetu.com/terms',
  privacyUrl: 'https://palmsetu.com/privacy',
  deleteAccountUrl: 'https://palmsetu.com/delete-account',
  supportUrl: 'https://palmsetu.com/support',
  supportEmail: 'support@palmsetu.com',
  iosBundleId: 'com.palmsetuapp.ios',
  androidPackage: 'com.palmsetuapp.android',
} as const;

// PLACEHOLDER: add the real store URLs once both listings are live.
// While a value is null, the badge renders as a non-interactive "coming soon" badge.
export const STORE_LINKS: { appStore: string | null; googlePlay: string | null } = {
  appStore: null,
  googlePlay: null, // expected: https://play.google.com/store/apps/details?id=com.palmsetuapp.android
};

// App shell (home page). Two ways into the same AI Astrologer: personal
// questions answered from the visitor's chart, and general astrology
// questions. Both go to the same server endpoint, which handles either.
/** Longest question a user can type into the AI Astrologer. */
export const QUESTION_MAX_CHARS = 250;

export const CHAT = {
  heading: 'What do you want to know?',
  modes: [
    {
      id: 'chart',
      label: 'My chart',
      sidebarLabel: 'Ask about my chart',
      placeholder: 'Ask about your career, marriage, money or the timing of a decision...',
      suggestions: [
        'When will I achieve success in my career?',
        'When will I get married?',
        'When will I be financially stable?',
        'Will I find love this year?',
      ],
    },
    {
      id: 'learn',
      label: 'Learn',
      sidebarLabel: 'Learn astrology',
      placeholder: 'Ask about houses, planets, dashas, yogas or tarot cards...',
      suggestions: [
        'What is a Mahadasha and how does it work?',
        'What do the 12 houses in a birth chart mean?',
        'How is Vedic astrology different from Western?',
        'What does it mean when a planet is retrograde?',
      ],
    },
  ],
  explore: [
    { label: 'Horoscopes', href: '#horoscopes', icon: 'sun' },
    { label: 'Calculators', href: '#calculators', icon: 'calc' },
    { label: 'Reports', href: '#reports', icon: 'doc' },
    { label: 'Library', href: '#library', icon: 'book' },
    { label: 'Blog & calendar', href: '#blog', icon: 'news' },
  ],
  product: [
    { label: 'Palm reading', href: '#feature-palm', icon: 'hand' },
    { label: 'Tarot', href: '#feature-tarot', icon: 'cards' },
    { label: 'Kundli and charts', href: '#feature-astrology', icon: 'wheel' },
    { label: 'Compatibility', href: '#feature-relationship', icon: 'hearts' },
    { label: 'Sample reading', href: '#sample', icon: 'doc' },
    { label: 'Pricing', href: '#pricing', icon: 'rupee' },
    { label: 'Get the app', href: '#download', icon: 'download' },
    { label: 'FAQ', href: '#faq', icon: 'chat' },
  ],

  disclaimer: 'For reflection and self-understanding. Not a substitute for professional advice.',
} as const;

export const HERO = {
  eyebrow: 'AI-assisted self-discovery',
  headline: 'One profile. Every lens into yourself.',
  subhead:
    'Palm reading, astrology, tarot, numerology and compatibility, connected in one personal profile that gets more personal with every reading.',
  primaryCta: { label: 'Explore Your Palm', href: '#download' },
  secondaryCta: { label: 'Discover Your Reading', href: '#sample' },
  // Each claim below is true of the current app (see en.json home.hero / intro).
  proof: ['First palm reading free', 'First AI question free', 'Vedic and Western astrology'],
} as const;

export type FeatureKey = 'palm' | 'tarot' | 'astrology' | 'relationship' | 'companion' | 'numerology';

export type Feature = {
  key: FeatureKey;
  comingSoon?: boolean;
  title: string;
  tint: string;
  tagline: string;
  body: string;
  points: string[];
  cta: string;
};

export const FEATURES: Feature[] = [
  {
    key: 'palm',
    title: 'Palm Reading',
    tint: '#E7A98C',
    tagline: 'Discover what your hands reveal.',
    body: 'Photograph your palm and receive a detailed reading of its major lines and features, interpreted through traditional palmistry, with follow-up questions on any part of it.',
    points: ['First detailed report free', 'Ask follow-up questions', 'Saved report history'],
    cta: 'Scan my palm',
  },
  {
    key: 'tarot',
    title: 'Tarot',
    tint: '#A78BFA',
    tagline: 'Find meaning in every card.',
    body: 'Readings for love, career and self-discovery, with the symbolism of every card explained. Start with a daily card, or open a fuller spread when a question needs room.',
    points: ['One-Card daily draw', 'Three-Card to Celtic Cross', 'Card-by-card symbolism'],
    cta: 'Draw my card',
  },
  {
    key: 'astrology',
    title: 'Astrology',
    tint: '#5EC8E5',
    tagline: 'Vedic and Western, side by side.',
    body: 'Generate your full birth chart (Kundli) from your date, time and place of birth. Both the Vedic (sidereal) and Western (tropical) systems are supported natively.',
    points: ['Full Kundli generation', 'Daily transits and guidance', 'Vedic and Western systems'],
    cta: 'Generate my chart',
  },
  {
    key: 'relationship',
    title: 'Compatibility',
    tint: '#F08DB5',
    tagline: 'Readings built for two.',
    body: 'Compare two charts with traditional Kundli matching across Guna, Bhava and Graha Milan, alongside Love & Relationship tarot spreads grounded in your saved profile.',
    points: ['Guna, Bhava and Graha Milan', 'Compatibility charts', 'Love & Relationship spreads'],
    cta: 'Check compatibility',
  },
  {
    key: 'companion',
    title: 'AI Astrology Companion',
    tint: '#7BD3A1',
    tagline: 'More conversation, grounded in your own data.',
    body: 'Ask about your palm, chart or cards and get answers that already know your profile, so you never start from zero. Wellness tools like habits, breathing and journaling sit alongside.',
    points: ['Answers use your saved readings', 'Ask about any report', 'Habits, mood and journal'],
    cta: 'Ask a question',
  },
  {
    key: 'numerology',
    comingSoon: true,
    title: 'Numerology',
    tint: '#E8B85C',
    tagline: 'Coming soon to the app.',
    body: 'Your Moolaank (birth number) and Bhagyank (destiny number), explained in the tradition of Indian numerology. This lens is being built and will join your profile in a future update.',
    points: ['Moolaank, your birth number', 'Bhagyank, your destiny number', 'Coming soon'],
    cta: 'Get the app',
  },
];

// Example report wording. Clearly labelled on the page as an example, matching
// the app's own paywall sample ("Example wording. Your own report is written from your palm.").
export const SAMPLE = {
  eyebrow: 'Sample reading',
  heading: 'See what a reading looks like before you decide',
  body: 'This is the shape of a Palm Setu report. Your own is written from your palm, your chart and your cards.',
  palm: {
    tag: 'Palm report · Example',
    title: 'Your heart line, in depth',
    sections: [
      {
        label: 'Heart line',
        text: 'A long, curved heart line traditionally points to an open, expressive way of loving, someone who tends to show care through words and gestures rather than keeping it private.',
      },
      {
        label: 'Head line',
        text: 'A head line that slopes gently is read in palmistry as an imaginative, intuitive thinker, more drawn to ideas and stories than to rigid plans.',
      },
    ],
    locked: [
      { label: 'Life line and vitality', text: 'Unlocked with Premium' },
      { label: 'Mounts and finger shapes', text: 'Unlocked with Premium' },
      { label: 'Ask a follow-up', text: 'Unlimited with Premium' },
    ],
    note: 'Example wording. Your own report is written from your palm.',
  },
  tarot: {
    tag: 'Three-Card spread · Example',
    cards: [
      { position: 'Past', name: 'The Hermit' },
      { position: 'Present', name: 'Two of Cups' },
      { position: 'Future', name: 'The Star' },
    ],
    text: 'A period of reflection gives way to a meaningful connection, with a sense of renewal ahead.',
  },
  compatibility: {
    tag: 'Kundli matching · Example',
    // Guna Milan is scored out of 36 by tradition. Example figures only.
    score: 26,
    max: 36,
    rows: [
      { label: 'Guna Milan', value: '26 / 36' },
      { label: 'Bhava Milan', value: 'Reviewed' },
      { label: 'Graha Milan', value: 'Reviewed' },
    ],
  },
} as const;

// ---------- Pricing ----------
// Prices mirror server/src/data/subscriptionPlans.ts DEFAULT_BASE_PRICES (INR).
// AI Astrologer questions mirror subscriptionQuestionAllowances.ts and are a
// TOTAL per billing period, not per month.
export type PlanId = 'monthly' | 'quarterly' | 'annual';

export type Plan = {
  id: PlanId;
  label: string;
  price: number; // INR, whole rupees
  months: number;
  badge: string | null;
  astrologerQuestions: number;
};

export const PLANS: Plan[] = [
  { id: 'monthly', label: 'Monthly', price: 499, months: 1, badge: null, astrologerQuestions: 2 },
  { id: 'quarterly', label: '3 months', price: 1299, months: 3, badge: 'Popular choice', astrologerQuestions: 5 },
  { id: 'annual', label: 'Annual', price: 4599, months: 12, badge: 'Best value', astrologerQuestions: 10 },
];

export const DEFAULT_PLAN: PlanId = 'quarterly';

export type PlanRow = { label: string; free: string | boolean; premium: string | boolean };

export const PRICING = {
  eyebrow: 'Pricing',
  heading: 'Start free. Go deeper when it resonates.',
  body: 'The free plan is a real way to use Palm Setu, not a trial. Premium removes the limits across every tradition.',
  free: {
    name: 'Free',
    summary: 'A genuine first look at every lens.',
    items: [
      '1 detailed palm report',
      '1 birth chart (Kundli)',
      'One-Card daily tarot draw',
      '1 free AI Astrologer question',
      '3 wellness habits, 7-day mood history',
    ],
    cta: 'Start free',
  },
  premium: {
    name: 'Premium',
    summary: 'The full depth of every lens.',
    items: [
      'Unlimited detailed palm reports and follow-ups',
      'Every tarot spread, with AI-written reports',
      'Unlimited birth charts and compatibility reports',
      'Kundli matching: Guna, Bhava and Graha Milan',
      'Up to 200 AI Companion messages a day',
      'All wellness tools, full mood history, journal insights',
    ],
    cta: 'Get Premium in the app',
  },
  comparison: [
    { label: 'Detailed palm reports', free: '1', premium: 'Unlimited' },
    { label: 'AI follow-ups per palm reading', free: false, premium: 'Unlimited' },
    { label: 'Tarot spreads', free: 'One-Card draw', premium: 'All spreads' },
    { label: 'Tarot follow-up questions', free: false, premium: 'Up to 20 / day' },
    { label: 'Birth chart (Kundli) generations', free: '1', premium: 'Unlimited' },
    { label: 'Compatibility charts and reports', free: false, premium: true },
    { label: 'AI Companion messages', free: false, premium: 'Up to 200 / day' },
    { label: 'Active wellness habits', free: '3', premium: 'Unlimited' },
    { label: 'Mood history', free: 'Last 7 days', premium: 'Full history' },
    { label: 'AI journal insights', free: false, premium: true },
  ] satisfies PlanRow[],
  footnote:
    'Prices in INR. The final price, including taxes, is shown by the App Store or Google Play before you confirm. Fair-use limits apply to AI features. Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period, and can be managed in your store account settings.',
} as const;

// ---------- Trust ----------
export const TRUST = {
  eyebrow: 'Trust',
  heading: 'Built to be honest about what it is',
  items: [
    {
      key: 'privacy',
      title: 'Privacy first',
      body: 'Your readings, charts and journal are tied to your own account and never shared with other users. Signing up needs only an email address.',
      link: { label: 'Privacy Policy', href: 'https://palmsetu.com/privacy' },
    },
    {
      key: 'payments',
      title: 'Secure payments',
      body: 'Premium is purchased through the App Store or Google Play. Billing is handled by Apple or Google, so we never see your card details, and you can cancel from your store account.',
      link: null,
    },
    {
      key: 'ai',
      title: 'Transparent AI analysis',
      body: 'Your palm photo is first checked for sharpness and lighting. A feature is only described when it was observed with enough confidence, and unclear photos are rejected rather than guessed at.',
      link: null,
    },
    {
      key: 'deletion',
      title: 'Delete your data any time',
      body: 'Delete your account and the data tied to it from Profile in the app, or follow the steps on our account deletion page if you no longer have the app installed.',
      link: { label: 'Account deletion steps', href: 'https://palmsetu.com/delete-account' },
    },
  ],
  disclaimer:
    'Palmistry, astrology, tarot and numerology are interpretive traditions. Palm Setu offers their readings for reflection and self-understanding. They are not predictions of fact and not a substitute for professional medical, mental health, legal or financial advice.',
} as const;

// One-time purchases, mirrored from the server's live defaults
// (server/src/data/questionPackages.ts and matchPackages.ts). Amounts are in
// whole rupees; per-unit prices and discounts are computed, never typed in.
export type OneTimePack = { id: string; name: string; count: number; price: number; originalPrice: number | null; popular?: boolean };

export const QUESTION_PACKS = {
  heading: 'AI Astrologer question packs',
  body: 'Extra questions answered from your own chart, on top of any plan or without a subscription. Pay once; they never expire.',
  unit: 'question',
  packs: [
    { id: 'silver', name: 'Silver', count: 7, price: 664, originalPrice: 1399 },
    { id: 'gold', name: 'Gold', count: 12, price: 799, originalPrice: 2399, popular: true },
    { id: 'diamond', name: 'Diamond', count: 20, price: 1139, originalPrice: 3999 },
  ] as OneTimePack[],
  cta: 'Buy questions',
};

export const MATCH_PACKS = {
  heading: 'Marriage compatibility reports',
  body: 'A one-time purchase. Each credit unlocks one detailed report for you and a partner.',
  description: 'Both Kundlis, Guna, Bhava and Graha Milan, your karmic connection and remedies, in one report.',
  unit: 'report',
  packs: [
    { id: 'silver', name: 'Silver', count: 1, price: 1499, originalPrice: 2999 },
    { id: 'gold', name: 'Gold', count: 2, price: 1699, originalPrice: 5999 },
    { id: 'diamond', name: 'Diamond', count: 4, price: 1999, originalPrice: 11999 },
  ] as OneTimePack[],
  cta: 'Available in the Palm Setu app',
};

export const ALLOWANCE_NOTE = {
  heading: 'AI Astrologer questions included with Premium',
  body: 'Separate from the packs above. Each is a one-time grant for that billing period, not a monthly amount: a 3-month plan includes 5 questions for the whole 3 months.',
};

export const FAQ = {
  eyebrow: 'FAQ',
  heading: 'Questions, answered plainly',
  items: [
    {
      q: 'Is this based on real astrology and palmistry traditions?',
      a: 'Yes. Birth charts are calculated with both the Vedic (sidereal, Kundli-based) and Western (tropical) systems, palm readings follow the traditional language of palmistry, and tarot uses the established meaning of each card. AI helps explain and personalise these traditions; it does not replace them.',
    },
    {
      q: 'How does the AI palm reading work?',
      a: 'You take a photo of your palm. The image is checked for sharpness, brightness and contrast, then analysed for broad observations about the major lines and features. Only observations that pass a confidence threshold are included in your report, and if the photo is unclear you will be asked to retake it.',
    },
    {
      q: 'Do I need an account?',
      a: 'You can open the app and set up your profile before signing up, but readings and the AI Astrologer need a free account. Sign up with Google or email in the app, or with email here on the website. It is the same account everywhere, so your readings follow you.',
    },
    {
      q: 'How much does Premium cost?',
      a: 'Premium is ₹499 a month, ₹1,299 for 3 months, or ₹4,599 a year. The free plan includes 1 detailed palm report, 1 birth chart, the One-Card tarot draw, 3 habits and 7 days of mood history, and stays free.',
    },
    {
      q: 'How do I cancel or get a refund?',
      a: 'Subscriptions are managed by the store you bought through. Open Subscriptions in Google Play or your App Store account settings to cancel. For refund questions, write to support@palmsetu.com.',
    },
    {
      q: 'Is my data private, and can I delete it?',
      a: 'Your readings are tied to your own account and are not shared with other users. You can delete your account and its data from Profile in the app, or by following the steps at palmsetu.com/delete-account.',
    },
    {
      q: 'Which platforms is Palm Setu available on?',
      a: 'Palm Setu is a mobile app for iOS (iPhone) and Android.',
    },
    {
      q: 'Should I make important decisions based on a reading?',
      a: 'Palm Setu is designed for reflection, self-understanding and exploring cultural traditions. It is not a substitute for professional medical, mental health, legal or financial advice. If you are going through something difficult, please reach out to a qualified professional.',
    },
  ],
} as const;

export const DOWNLOAD = {
  eyebrow: 'Get the app',
  heading: 'Begin with your own palm.',
  body: 'Your first palm reading and your first AI Astrologer question are free with a Palm Setu account.',
} as const;

