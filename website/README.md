# palmsetu.com

Website for Palm Setu: AI Astrologer chat plus the product site. Next.js 16 (App Router) + TypeScript + Tailwind CSS 3, fully static.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static build; deploy to Vercel with Root Directory = website
npm run typecheck
```

- **Copy**: everything lives in `lib/content.ts`, sourced from the app's `en.json` (intro + paywall keys).
- **Design tokens**: `tailwind.config.ts` mirrors `app/src/theme/tokens.ts`. Keep them in sync.
- **Legal pages** are not built here; links point to https://palmsetu.com/terms and /privacy.
- **House rule**: no em dash character anywhere.

## Structure

The site is a single page (`/`): a sidebar plus the AI Astrologer chat (`components/chat/`). Sidebar items open panels in the main area, addressed by the URL hash, so they can be linked and the browser Back button works:

| Hash | Panel |
| --- | --- |
| (none) | AI Astrologer chat |
| `#horoscopes`, `#horoscope-<sign>-<daily\|monthly\|yearly>` | Rashi horoscopes (Gochara, computed from real transits) |
| `#calculators`, `#calc-<id>` | 14 calculators |
| `#reports`, `#report-wealth` | Reports; the Wealth Blueprint report |
| `#library`, `#learn-<id>` | Astrology library (the server knowledge base) |
| `#blog`, `#blog-<slug>`, `#calendar-<year>-<kind>` | Articles (`lib/blog.ts`) and the vrat calendar |
| `#feature-*`, `#sample`, `#pricing`, `#download`, `#faq` | Product panels |

Server endpoints used (all public, no account, rate limited): `POST /calculators/:id`, `GET /horoscopes`, `GET /horoscopes/:sign/:period`, `GET /calendar/:year`, `GET /library`, `GET /library/:id`, `POST /reports/wealth` (`server/src/routes/calculators.ts`, `server/src/routes/content.ts`).

## Calculators

14 free calculators (no account): Kundli (with yogas and dignities), Moon sign, Nakshatra Finder, Lagna, Navamsa, Vimshottari dasha (full tree), Shani Sade Sati, Ashtakavarga, Panchang, Kundli Milan, Mangal Dosha (Lagna, Moon, Venus), Kaal Sarp Dosha, Gemstone Advisor (by life goal), Numerology (with Chaldean name number). They call `POST /calculators/:id` on the server (`server/src/routes/calculators.ts`, `server/src/calculators/`), which reuses the app's astrology engine. Catalogue: `lib/calculators.ts`; UI: `components/calc/`.

## AI Astrologer web chat

The homepage chat talks to the real backend (`server/`). Nothing is mocked: accounts, free-question limits, rate limits and login rules are all enforced by the server.

Flow: visitor asks, signs up or in with email (`/auth/signup`, `/auth/login`, with Turnstile), adds birth details (`PUT /astrology/profile`), and the answer streams from `/assistant/message/stream`. When the server returns 402 (out of questions), the chat hands off to the app, where Premium and question packs are purchased.

Also wired to real endpoints: question history (`/assistant/conversations`), balance (`/questions/balance`) and buying question packs with Razorpay Checkout (`/questions/purchase` then `/verify-payment`; the server verifies the signature before crediting). Until `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` are set on the server, "Buy questions" shows that online payments are not switched on yet.

Environment variables (set in Vercel, then rebuild, since they are baked in at build time):

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | The public API base URL (the same one as the app's `EXPO_PUBLIC_API_URL`). Without it, production shows the chat as "being connected" and disables it. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | The app's `EXPO_PUBLIC_TURNSTILE_SITE_KEY`. Add `palmsetu.com` to that widget's allowed hostnames in Cloudflare. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | The app's `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (a Google OAuth Web client). Add `https://palmsetu.com` and `https://www.palmsetu.com` to its Authorised JavaScript origins, and make sure the same ID is in the server's `GOOGLE_CLIENT_IDS`. Without it the Google button is hidden. |

Server changes needed in production:

- `CORS_ORIGINS=https://palmsetu.com,https://www.palmsetu.com` (the server rejects browser calls from other origins once this is set).

Local testing: `NEXT_PUBLIC_API_URL=http://localhost:4000 npm run build && npm start`. If your local server has `TURNSTILE_SECRET_KEY` set, either add `localhost` to the Turnstile widget's hostnames or run a second server instance with `TURNSTILE_SECRET_KEY=` and a temporary `DATA_DIR`.

## Kept in sync by hand

- **Prices** (`PLANS` in `lib/content.ts`) mirror `server/src/data/subscriptionPlans.ts`. They are admin-editable at runtime, so update both if you change them.
- **AI Astrologer allowances** mirror `server/src/data/subscriptionQuestionAllowances.ts`.
- **Palm analysis claims** must stay consistent with `server/src/palmAnalysis/README.md` (vision-assisted, confidence-gated, not exact line geometry).

## Before launch (placeholders)

1. `STORE_LINKS` in `lib/content.ts`, then swap `components/ui/StoreBadges.tsx` for the official Apple/Google badge artwork. Every CTA on the site leads to these badges.
2. `TESTIMONIALS.items`: the section stays hidden until at least one real, consented quote is added.
3. `SOCIAL_LINKS` (links with a null href are hidden).
