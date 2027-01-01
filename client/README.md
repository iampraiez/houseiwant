<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/readme/logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="../assets/readme/logo-light.svg" />
    <img src="../assets/readme/logo-light.svg" alt="HOUSEIWANT Client" width="210" />
  </picture>
</p>

<h2 align="center">HOUSEIWANT Web Client — Next.js 16.5 App Router + MSW-First Frontend</h2>

<p align="center">
  <a href="../README.md"><strong>Monorepo Root</strong></a> ·
  <a href="../PRD.md"><strong>PRD</strong></a> ·
  <a href="../USER_FLOWS.md"><strong>User Flows</strong></a> ·
  <a href="#development--build"><strong>Development</strong></a> ·
  <a href="#backend-cutover-zero-component-rewrites"><strong>Backend Cutover</strong></a>
</p>

<p align="center">
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16.5-0F172A?logo=next.js&logoColor=white" alt="Next.js" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS" /></a>
  <a href="https://mswjs.io/"><img src="https://img.shields.io/badge/API_Mocking-MSW_v3-FF6A33" alt="MSW v3" /></a>
</p>

---

## Why MSW-First?

Every login, search query, tour request, offer counter, document signature, and admin moderation action in `client/` runs end-to-end through real HTTP calls intercepted by **Mock Service Worker (`msw` v3)**. When the real `server/` backend is ready, cutting over to production requires changing only two environment variables — with **zero frontend component rewrites**.

---

## Tech Stack

- **Framework**: Next.js 16.5 (App Router, Turbopack, static export `output: "export"` into `dist/`)
- **Language**: TypeScript (strict)
- **Styling & Motion**: Tailwind CSS v4, `motion` (Framer Motion), subtle tactile haptics (`navigator.vibrate`)
- **API Layer & Mocking**: Single typed HTTP client (`lib/api/client.ts`) with `credentials: 'include'`, in-flight GET deduplication, bounded 200-entry LRU cache, and `useApiQuery` (`lib/api/use-query.ts`) SWR + `AbortController` hooks, intercepted by Mock Service Worker (`msw` v3)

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

## Security & Performance Hardening

- **Auth, RBAC & Anti-IDOR**: Strict email-verification gate and role-isolated routing in `AppShell`, Account Suspension lockout screen with Help Centre appeal path, Admin RBAC guard on `/admin` (read-only moderation preview on listings), owner-only listing edit guard on `/my-listings/new`, per-record ownership checks in [`mocks/handlers.ts`](./mocks/handlers.ts), locked verified legal identity fields, and 3-step TOTP 2FA setup.
- **Input & Upload Hardening**: Strict image/video MIME validation (rejecting `image/svg+xml` XSS vectors), `sanitizeExternalUrl()` blocking `javascript:`/`data:` schemes, `safeInternalPath()` blocking open redirects, and `sanitizeCsvCell()` neutralizing CSV formula injection.
- **Headers**: Strict CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS, and immutable `/_next/static/*` cache headers in [`vercel.json`](./vercel.json).

---

<details>
<summary><strong>Route Map (62 static routes)</strong></summary>

| Surface | Routes |
| :--- | :--- |
| **Marketing & Editorial** | `/`, `/about`, `/careers`, `/press`, `/contact`, `/help`, `/guides/*`, `/privacy`, `/terms`, `/cookies`, `/fair-housing`, `/accessibility`, `/sitemap-page` |
| **Auth & Billing** | `/signup`, `/login`, `/verify-email` (demo OTP `482916`, expired `000000`), `/checkout`, `/onboarding`, `/forgot-password`, `/reset-password` |
| **Buyer & Renter** | `/dashboard`, `/search`, `/listing/[id]`, `/listing/view`, `/saved`, `/saved/shared`, `/tours`, `/messages`, `/activity`, `/offer/[id]`, `/offer/view`, `/documents` |
| **Seller & Landlord** | `/my-listings`, `/my-listings/new`, `/my-listings/preview` |
| **Account & Admin** | `/account`, `/admin` |

</details>

<details>
<summary><strong>Directory Structure</strong></summary>

```text
client/
├── app/                     # App Router pages ((app) shared layout, landing, auth, consumer, seller, account, admin)
├── components/
│   ├── app/                 # AppShell, CommandPalette (⌘K), PageCoachmark, Listing/Offer clients
│   ├── landing/             # Navbar, Hero, HowItWorks, Pricing, Testimonials, Footer, EditorialPage
│   ├── providers/           # MswProvider (singleton browser worker init)
│   └── ui/                  # LiquidMetalButton, RangeSlider, ToggleSwitch, ConfirmModal, PlusInlinePrompt, etc.
├── lib/
│   ├── api/                 # Single HTTP client (client.ts) + SWR hook (use-query.ts)
│   ├── data/                # Typed domain models (types.ts) & 20-listing multi-currency seed (seed.ts)
│   ├── store/               # HouseIWantProvider reactive workspace state
│   ├── entitlements.ts      # Free vs. Plus plan limits & upgrade gates
│   ├── format.ts            # Multi-currency formatter (USD monthly / NGN annual rent)
│   ├── haptics.ts           # Tactile vibration helpers
│   ├── image-resize.ts      # Client-side canvas compression for uploads
│   ├── routes.ts            # Static-export-safe dynamic URL & map bbox helpers
│   └── security.ts          # URL, redirect, CSV formula & file MIME sanitization helpers
├── mocks/                   # MSW v3 browser worker, handlers.ts & Turbopack SSR noop alias
└── vercel.json              # Production CSP, HSTS, X-Frame-Options, Permissions-Policy & cache headers
```

</details>
