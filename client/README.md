# HOUSEIWANT — Web Client (`client/`)

[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![MSW](https://img.shields.io/badge/API_Mocking-MSW_v3-FF6A33)](https://mswjs.io/)

Next.js App Router frontend for **HOUSEIWANT**, built with an **MSW-first** API architecture so the entire client runs end-to-end against realistic HTTP endpoints during frontend development and cuts over to the `server/` backend with zero component rewrites.

---

## Tech Stack

- **Framework**: Next.js 16.5 (App Router, Turbopack, static export `output: "export"` into `dist/`)
- **Language**: TypeScript (strict)
- **Styling & Motion**: Tailwind CSS v4, `motion` (Framer Motion), subtle tactile haptics (`navigator.vibrate`)
- **API Layer & Mocking**: Single typed HTTP client (`lib/api/client.ts`) with in-flight GET deduplication + TTL response caching, intercepted by Mock Service Worker (`msw` v3)

---

## Directory Structure

```text
client/
├── app/                     # App Router pages (landing, auth, consumer, seller, account, admin)
├── components/
│   ├── app/                 # AppShell, CommandPalette (⌘K), PageCoachmark, Listing/Offer clients
│   ├── landing/             # Navbar, Hero, HowItWorks, Pricing, Testimonials, Footer, EditorialPage
│   ├── providers/           # MswProvider (singleton browser worker init)
│   └── ui/                  # LiquidMetalButton, RangeSlider, ToggleSwitch, ConfirmModal, etc.
├── lib/
│   ├── api/client.ts        # Single HTTP client with GET deduplication & TTL cache
│   ├── data/                # Typed domain models (types.ts) & seed state (seed.ts)
│   ├── store/               # HouseIWantProvider reactive workspace state
│   ├── format.ts            # Multi-currency formatter (USD monthly / NGN annual rent)
│   ├── haptics.ts           # Tactile vibration helpers
│   └── security.ts          # URL, redirect, CSV formula & file MIME sanitization helpers
├── mocks/                   # MSW v3 browser worker, handlers.ts & Turbopack SSR noop alias
└── vercel.json              # Production CSP, HSTS, X-Frame-Options, Permissions-Policy & cache headers
```

---

## Development & Build

```bash
# Install dependencies
pnpm install

# Run local dev server (MSW enabled automatically)
pnpm dev

# TypeScript verification
./node_modules/.bin/tsc --noEmit

# Production static export build (outputs to client/dist/)
pnpm build
```

---

## Backend Cutover (Zero Component Rewrites)

All HTTP requests go through `apiFetch()` in [`lib/api/client.ts`](./lib/api/client.ts). To connect to the real `server/` API:

```bash
NEXT_PUBLIC_API_BASE_URL=https://api.houseiwant.com
NEXT_PUBLIC_API_MOCKING=false
```

---

## Route Map

| Surface | Routes |
| :--- | :--- |
| **Marketing & Editorial** | `/`, `/about`, `/careers`, `/press`, `/contact`, `/help`, `/guides/*`, `/privacy`, `/terms`, `/cookies`, `/fair-housing`, `/accessibility`, `/sitemap-page` |
| **Auth & Billing** | `/signup`, `/login`, `/verify-email` (demo OTP `482916`, expired `000000`), `/checkout`, `/onboarding`, `/forgot-password`, `/reset-password` |
| **Buyer & Renter** | `/dashboard`, `/search`, `/listing/[id]`, `/saved`, `/saved/shared`, `/tours`, `/messages`, `/activity`, `/offer/[id]`, `/documents` |
| **Seller & Landlord** | `/my-listings`, `/my-listings/new`, `/my-listings/preview` |
| **Account & Admin** | `/account`, `/admin` |

---

## Security & Performance Hardening

- **Auth & RBAC**: Strict email-verification gate in `AppShell`, Admin RBAC guard on `/admin`, owner-only listing edit guard on `/my-listings/new`, locked verified legal identity fields, and 3-step TOTP 2FA setup.
- **Input & Upload Hardening**: Strict image/video MIME validation (rejecting `image/svg+xml` XSS vectors), `sanitizeExternalUrl()` blocking `javascript:`/`data:` schemes, `safeInternalPath()` blocking open redirects, and `sanitizeCsvCell()` neutralizing CSV formula injection.
- **Headers**: Strict CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS, and immutable `/_next/static/*` cache headers in [`vercel.json`](./vercel.json).
