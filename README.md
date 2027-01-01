<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/readme/logo-light.svg" />
    <img src="./assets/readme/logo-light.svg" alt="HOUSEIWANT" width="220" />
  </picture>
</p>

<h2 align="center">A calm, trustworthy digital coordination and marketplace layer for residential real estate.</h2>

<p align="center">
  <a href="./client/README.md"><strong>Client Docs</strong></a> ·
  <a href="./PRD.md"><strong>Product Requirements (PRD)</strong></a> ·
  <a href="./USER_FLOWS.md"><strong>User Flows</strong></a> ·
  <a href="#quick-start"><strong>Quick Start</strong></a> ·
  <a href="#architecture"><strong>Architecture</strong></a>
</p>

<p align="center">
  <a href="https://github.com/iampraiez/houseiwant/actions/workflows/ci.yml"><img src="https://github.com/iampraiez/houseiwant/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-1F74D1.svg" alt="MIT License" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16.5-0F172A?logo=next.js&logoColor=white" alt="Next.js 16.5" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://mswjs.io/"><img src="https://img.shields.io/badge/API_Mocking-MSW_v3-FF6A33" alt="MSW v3" /></a>
</p>

---

## Why HOUSEIWANT Exists

Buying, selling, or renting a home shouldn't live across fragmented chat threads, unverified listings, lost PDFs, and murky fee structures. **HOUSEIWANT** unifies residential discovery, walkthrough videos, saved shortlists, tour scheduling, private relay messaging, versioned offers, rental applications, direct off-platform follow-ups, and optional document exchange into one calm workspace built for Buyers, Sellers, Renters, and Landlords across Nigeria (`₦ NGN`) and global markets (`$ USD`).

---

## Quick Start

```bash
cd client
pnpm install
pnpm dev
```

Visit [http://localhost:3000](http://localhost:3000). MSW v3 intercepts API calls automatically so login, signup (`OTP: 482916`), search, offers, and the Admin Console (`admin@houseiwant.com`) work end-to-end immediately.

---

## Architecture

```mermaid
flowchart LR
  UI["Next.js 16.5 Client (client/)"] --> Client["apiFetch() + useApiQuery (SWR & LRU Cache)"]
  Client -->|"Dev / Staging (NEXT_PUBLIC_API_MOCKING=true)"| MSW["MSW v3 Mock Server (RBAC & Anti-IDOR Contract)"]
  Client -->|"Production (NEXT_PUBLIC_API_MOCKING=false)"| API["Backend API (server/ — Planned)"]
  API --> DB["PostgreSQL + Search Index"]
  API --> L2["Layer 2 Adapters (KYC · Maps · E-Sign · Paystack/Stripe)"]
```

### Monorepo Workspaces

| Directory | Status | Description |
| :--- | :--- | :--- |
| [`client/`](./client/README.md) | **Active** | Next.js 16.5 (App Router) frontend with MSW v3 API mocking, multi-currency (USD/NGN), and static export |
| `server/` | **Planned** | Backend API, database persistence, auth/session issuance, and Layer 2 webhook integrations (connects seamlessly to `client/` by toggling `NEXT_PUBLIC_API_MOCKING=false`) |

---

## Product Scope (Layer 1 / Layer 2 / Layer 3)

HOUSEIWANT coordinates discovery, listings, walkthrough videos, saved shortlists, tour scheduling, private messaging, versioned offers, rental applications, direct off-platform follow-ups, and optional document exchange — while staying explicitly honest about where software stops.

| Layer | Boundary | Examples |
| :--- | :--- | :--- |
| **Layer 1 — Software Core** | Lives entirely inside HOUSEIWANT | Discovery & filtering, listing wizard, walkthrough videos, saved collections & comparison, private messaging, viewing scheduler (`.ics`), versioned offers & direct check-ins, Document Centre, 2FA, Admin Console |
| **Layer 2 — External Interfaces** | Connects to licensed external services with clear provenance | Regional listing feeds, public property records, identity verification (NIN / Passport / Driver's License), e-signature status relays, OpenStreetMap + Google Maps, Paystack / Stripe billing |
| **Layer 3 — Outside Software** | **Never claimed or replaced by software** | Physical inspections & formal appraisals, final title search & underwriting (C of O / Deed of Assignment / Governor's Consent / county title), mortgage capital provision, wet-ink notarisation & legal title transfer |

---

## Documentation

- **[`client/README.md`](./client/README.md)** — Frontend architecture, tech stack, route map, MSW-first backend cutover, and security headers.
- **[`PRD.md`](./PRD.md)** — Full Product Requirements Document covering user journeys, Free vs. Plus entitlements, REST API contract, PostgreSQL schema guide, and backend AuthZ/Anti-IDOR error codes.
- **[`USER_FLOWS.md`](./USER_FLOWS.md)** — Exhaustive Mermaid flowcharts and state machines across every user role.

---

<p align="center">
  Released under the <a href="./LICENSE">MIT License</a>.
</p>
