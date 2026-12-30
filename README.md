# HOUSEIWANT

> **A calm, trustworthy digital coordination and marketplace layer for residential real estate — built for Buyers, Sellers, Renters, and Landlords across Nigeria and global markets.**

---

## Product Scope (Layer 1 / Layer 2 / Layer 3)

HOUSEIWANT coordinates discovery, listings, walkthrough videos, saved shortlists, tour scheduling, private messaging, versioned offers, rental applications, direct off-platform follow-ups, and optional document exchange.

| Layer | Boundary | Examples |
| :--- | :--- | :--- |
| **Layer 1 — Software Core** | Lives entirely inside HOUSEIWANT | Discovery & filtering, listing wizard, walkthrough videos, saved collections & comparison, private messaging, viewing scheduler (`.ics`), versioned offers & direct check-ins, Document Centre, 2FA, Admin Console |
| **Layer 2 — External Interfaces** | Connects to licensed external services with clear provenance | Regional listing feeds, public property records, identity verification (NIN / Passport / Driver's License), e-signature status relays, OpenStreetMap + Google Maps, Paystack / Stripe billing |
| **Layer 3 — Outside Software** | **Never claimed or replaced by software** | Physical inspections & formal appraisals, final title search & underwriting (C of O / Deed of Assignment / Governor's Consent / county title), mortgage capital provision, wet-ink notarisation & legal title transfer |

---

## Monorepo Workspaces

| Directory | Status | Description |
| :--- | :--- | :--- |
| [`client/`](./client/README.md) | **Active** | Next.js 16.5 (App Router) frontend with MSW v3 API mocking, multi-currency (USD/NGN), and static export |
| `server/` | **Planned** | Backend API, database persistence, auth/session issuance, and Layer 2 webhook integrations (connects seamlessly to `client/` by toggling `NEXT_PUBLIC_API_MOCKING=false`) |

---

## Documentation

- **[`client/README.md`](./client/README.md)** — Frontend architecture, tech stack, route map, MSW-first backend cutover, and security headers.
- **[`USER_FLOWS.md`](./USER_FLOWS.md)** — Exhaustive Mermaid flowcharts, state machines, and edge-case/loophole guard matrix across every user role.

---

## Quick Start (Frontend)

```bash
cd client
pnpm install
pnpm dev
```

Visit [http://localhost:3000](http://localhost:3000).
