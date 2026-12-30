import type { Metadata } from 'next';
import { ChatApp } from '@/components/chat/ChatApp';
import { PLANS, SITE } from '@/lib/content';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: { absolute: 'Palm Setu: ask an AI astrologer about your own chart' },
  description:
    'Ask Palm Setu\'s AI Astrologer about love, career, money and timing, answered from your own Vedic or Western birth chart. First question free.',
  alternates: { canonical: '/' },
};

function jsonLd() {
  const app = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE.name,
    url: SITE.url,
    description: SITE.description,
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'iOS, Android, Web',
    image: `${SITE.url}/opengraph-image`,
    offers: [
      { '@type': 'Offer', name: 'Free', price: '0', priceCurrency: 'INR' },
      ...PLANS.map((p) => ({ '@type': 'Offer', name: `Premium (${p.label})`, price: String(p.price), priceCurrency: 'INR' })),
    ],
  };
  return JSON.stringify(app).replace(/</g, '\\u003c');
}

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd() }} />
      <ChatApp />
    </>
  );
}
