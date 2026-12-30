import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { FEATURES, HERO, SITE } from '@/lib/content';

export const alt = `${SITE.name}: ${HERO.headline}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpengraphImage() {
  const icon = await readFile(join(process.cwd(), 'public/images/palm-setu-icon.png'));
  const iconSrc = `data:image/png;base64,${icon.toString('base64')}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          color: '#F4F5FB',
          backgroundColor: '#080C18',
          backgroundImage:
            'radial-gradient(circle at 15% 10%, rgba(106,90,240,0.45), transparent 55%), radial-gradient(circle at 90% 80%, rgba(38,150,160,0.22), transparent 50%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={iconSrc} width={72} height={72} style={{ borderRadius: 16 }} alt="" />
          <div style={{ fontSize: 36, fontWeight: 600 }}>{SITE.name}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.02em', maxWidth: 900 }}>
            {HERO.headline}
          </div>
          <div style={{ marginTop: 24, fontSize: 28, color: '#BDC5DB', maxWidth: 900 }}>
            Palm reading, Vedic and Western astrology, tarot, numerology and compatibility in one profile.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 14 }}>
          {FEATURES.map((f) => (
            <div
              key={f.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 20,
                padding: '10px 18px',
                borderRadius: 999,
                border: '1px solid rgba(160,178,230,0.18)',
                backgroundColor: 'rgba(17,23,41,0.8)',
              }}
            >
              <div style={{ width: 10, height: 10, borderRadius: 999, backgroundColor: f.tint }} />
              {f.title.replace('AI Astrology Companion', 'AI Companion')}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
