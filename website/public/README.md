# public/

| File | Status |
| --- | --- |
| `images/palm-setu-icon.png` | Real app icon (resized from `app/assets/icon.png`). |
| `images/intro-*.webp` | Real onboarding artwork from the mobile app (`app/assets/intro/`). |

**Placeholders (not files, but components):**

- Store badges (`components/ui/StoreBadges.tsx`) are generic placeholder badges.
  Replace with the official Apple and Google badge artwork and set `STORE_LINKS`
  in `lib/content.ts` once both listings are live.
- Testimonials (`lib/content.ts` > `TESTIMONIALS`) are empty placeholders.
- Premium price (`lib/content.ts` > `PRICING.premiumPrice`) is unset.
