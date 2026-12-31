# HOUSEIWANT — Product Requirements Document (PRD)

**Document Version:** 1.0  
**Product:** HOUSEIWANT (Consumer Residential Real Estate Platform — Buy, Sell & Rent)  
**Target Markets:** Nigeria-first (NGN / annual rent cadence / direct-to-landlord workflows) + International (USD / monthly rent cadence / MLS & formal workflows)  
**Intended Audience:** Frontend Engineers, Backend Engineers, Product Designers, QA & Security Engineers  

---

## 1. Executive Summary & Product Vision

**HOUSEIWANT** is a calm, trustworthy digital coordination and marketplace layer for residential real estate. It brings discovery, property publishing, walkthrough videos, saved shortlists, tour scheduling, private messaging, structured offer/rental application tracking, direct off-platform follow-ups, and optional document exchange into one unified experience.

Unlike cluttered classifieds or over-engineered brokerage tools, HOUSEIWANT is designed to feel restrained, transparent, and honest about what software can and cannot do.

### Core Value Proposition
1. **For Buyers & Renters**: Discover verified homes with real maps and walkthrough videos, organise shareable shortlists, compare up to 4 homes side by side, book conflict-free viewings, message hosts without exposing personal phone/email, and track formal offers *or* informal direct landlord deals cleanly.
2. **For Sellers & Landlords**: Publish properties in a guided 5-step wizard with photo ordering and room-by-room walkthrough videos, configure showing availability windows, monitor performance metrics (only once live), and manage offers/applications in one place.
3. **For Platform Operations (Admins)**: Monitor traffic and conversion demand, test Layer 2 external integrations live, moderate new listings and user reports in a focused review workspace, manage account trust/suspensions, and maintain an exportable audit log.

---

## 2. Strict Sector Scope Boundaries (Layer 1 / Layer 2 / Layer 3)

Every feature, copy string, API contract, and workflow **must** obey this three-layer boundary model:

| Layer | Definition | Permitted Capabilities |
| :--- | :--- | :--- |
| **Layer 1 — Software Core** | Lives 100% inside HOUSEIWANT software | Search & filtering, saved shortlists & public shared links, side-by-side comparison, listing wizard & media/video management, tour scheduling & `.ics` export, private relay messaging, versioned offer/application tracking (`v1 → vN`), off-platform follow-up check-ins, Document Centre vault, account/2FA, notifications, admin console |
| **Layer 2 — External Interfaces** | Connects to licensed third-party APIs/webhooks (must clearly display data provenance & limitations) | Regional MLS / listing feeds, municipal/public property & tax records, identity verification (NIN / Passport / Driver's License via external KYC partner), e-signature status relays, OpenStreetMap + Google Maps deep links, payment gateways (Paystack / Stripe), email/SMS OTP providers |
| **Layer 3 — Outside Software (Hard Non-Goals)** | **Never claimed, executed, or underwritten by HOUSEIWANT** | Physical property inspections or formal appraisals; final title search & underwriting liability (e.g., C of O, Governor's Consent, Deed of Assignment, county title insurance); mortgage capital provision or lending; wet-ink notarisation & legal title transfer/recording |

> **Engineering Rule:** Any UI touching Layer 3 (affordability calculators, offer timelines, property records, document signing) must explicitly clarify that HOUSEIWANT coordinates status, guidance, and files while independent licensed professionals complete inspections, title checks, lending, and legal closing offline.

---

## 3. Target Markets & Localization Rules

HOUSEIWANT is built to feel first-class for **Nigerian users** while remaining cleanly usable globally:

| Dimension | Nigeria (`NGN`) | Global / US (`USD`) |
| :--- | :--- | :--- |
| **Rent Cadence** | Annual (`/yr`) by default | Monthly (`/mo`) by default |
| **Terminology** | Service charge / estate dues, Caution / security deposit, Title docs (C of O, Deed of Assignment, Governor's Consent) | Service / HOA dues, Security deposit, Public county records |
| **Property Types** | House / Duplex (Detached & Semi-Detached), Townhome / Terrace, Apartment / Flat (incl. Mini-Flat), Condo / Serviced | House, Townhome, Apartment, Condo |
| **Address Format** | Street/Estate name + Neighbourhood + City + State (Postal code **optional**) | Street + Neighbourhood + City + State + ZIP |
| **Informal Rental Support** | Full support for **Direct / Off-Platform** rentals where tenants vet, pay the landlord directly, and move in with **zero required paperwork** | Full support for structured applications & optional e-sign |
| **Checkout** | Card + Instant Bank Transfer (Paystack-ready); `₦12,000/mo` or `₦9,000/mo` (`₦108,000/yr`, `-25%`) | Card + Transfer (Stripe-ready); `$12/mo` or `$9/mo` (`$108/yr`, `-25%`) |
| **Native Listing Currency** | Every listing stores its native `currency` (`NGN` or `USD`) as entered by the seller/landlord. Signup phone country code (`+234` → `NGN`, `+1`/`+44`/etc. → `USD`) sets default account currency; cross-currency listings convert cleanly for display without distorting native local prices. | Same — US listings store `USD` natively and convert cleanly for `NGN` viewers. |

---

## 3.5 Monetization & Entitlements Matrix (Free vs. Plus)

**Core Philosophy**: Never paywall core real-estate transactions (browsing, messaging, tour requests, or making offers/applications). Make **Free** genuinely lovable for casual searchers and 1-property owners, and trigger calm inline **`✦ Plus`** upgrade prompts (`PlusInlinePrompt`) only at natural **speed, scale, and power** thresholds. Backend (`server/`) MUST enforce the same limits (`402` / `403 PLAN_LIMIT_REACHED`):

| Capability | **Free (`₦0` / `$0`)** | **Plus (`₦9,000/mo` or `$9/mo` yearly)** |
| :--- | :--- | :--- |
| **Discovery, Maps, Walkthrough Video, Messaging, Tours & Offers** | Unlimited (never paywalled) | Unlimited |
| **Saved Search Alerts** | Up to **1** active alert (`Daily` or `Weekly` digest) | **Unlimited** alerts + real-time **`Instant`** notifications |
| **Collections & Comparison** | Up to **1** custom collection + **2-home** side-by-side comparison | **Unlimited** collections + **4-home** side-by-side comparison |
| **Document Centre** | Up to **3** stored files (manual exchange) | **Unlimited** vault + one-click **E-Signature requests** |
| **Seller / Landlord Listings** | **1** active listing (`live` / `pending_review` / `under_offer`) + unlimited drafts; Views metric | **Unlimited** active listings + **Priority placement** in Recommended search + full analytics (`Saves`, `Inquiries`, `Tours`) |

---

## 4. User Personas, Roles & RBAC Matrix

| Role / Flag | Self-Selectable? | Accessible Surfaces | Restrictions |
| :--- | :--- | :--- | :--- |
| **Guest (Unauthenticated)** | N/A | `/`, 14 public editorial/legal pages, `/saved/shared`, `/login`, `/signup`, `/forgot-password`, `/reset-password` | Cannot access authenticated workspaces without signing up & verifying email |
| **Unverified Account** (`verifications.email = false`) | N/A | `/verify-email` only | Hard-redirected by `AppShell` away from `/dashboard` and all app routes until 6-digit OTP is confirmed |
| **Consumer — Buyer / Renter** (`isAdmin = false`) | Yes (`Buyer` ↔ `Renter` ↔ `Seller`) | `/dashboard`, `/search`, `/listing/[id]`, `/saved`, `/tours`, `/messages`, `/activity`, `/offer/[id]`, `/documents`, `/account`, `/checkout`, `/help` | Cannot access `/admin`; cannot edit another user's listing; cannot submit offers/tours on own or off-market listings |
| **Consumer — Seller / Landlord** (`persona = 'seller'`) | Yes (consumer toggle) | All consumer routes + `/my-listings`, `/my-listings/new`, `/my-listings/preview` | Can only edit/manage listings where `isOwnListing === true` |
| **Platform Administrator** (`isAdmin = true`) | **NO** — strictly server-issued claim | Dedicated Admin-only chrome (`/admin`, `/help`, `/my-listings/preview`) | Consumer nav & persona switcher stripped; redirected from `/dashboard` to `/admin`; all high-stakes actions logged to immutable Audit Trail |

---

## 5. Detailed Functional Requirements

### 5.1 Marketing Landing Page (`/`) & Public Editorial Pages
- **Landing Structure**: Navbar → Hero (Buy/Rent/Sell tabs + working search form routing directly to `/search` or `/my-listings/new`) → Feature Carousel → Frameless 5-Step How It Works (vertical progress rail + live UI snapshot stage) → Editorial Statement → Light-Mode Pricing (`$ USD` / `₦ NGN` toggle, **Free** + **Plus** with Monthly/Yearly `-25%` toggle passing exact `plan`, `billing`, `currency` params to `/signup`) → 3D Perspective Testimonials Marquee → Final CTA → Doodle Crew Footer.
- **Dedicated Editorial & Legal Pages**: 14 standalone routes (`/about`, `/careers`, `/press`, `/contact`, `/help`, `/guides/buyers`, `/guides/renters`, `/guides/market`, `/privacy`, `/terms`, `/cookies`, `/fair-housing`, `/accessibility`, `/sitemap-page`) using compact typographic layouts and a minimal single-line footer, plus an editorial serif `/not-found` (`404`) page with **`← Go back`**.

### 5.2 Authentication, Strict Email OTP, Checkout & One-Time Onboarding
- **Split-Screen Auth (`/login`, `/signup`, `/verify-email`, `/forgot-password`, `/reset-password`)**: Frameless form directly on `#fafaf8` + framed editorial photo panel on right; Eye/Eye-Off password visibility toggles; in-button `<Spinner />` loading states.
- **Strict Email OTP Gate (`/verify-email`)**:
  - Account creation sets `verifications.email = false` and dispatches a 6-digit OTP (demo valid: `482916`, demo expired: `000000`).
  - Handles `idle`, `verifying`, `invalid` (shake + auto-clear all 6 boxes + focus box 1), `expired` (30s resend cooldown), and `verified` states.
  - `AppShell` enforces `user.verifications.email === true` before rendering any workspace.
- **Plan-Aware Checkout (`/checkout`)**:
  - Users entering from landing **Plus** CTA land on `/checkout` immediately after email verification (carrying selected `billing` and `currency`).
  - Supports Card and Instant Bank Transfer. On payment success, displays an editorial **Payment Confirmed** receipt modal (Plan, Amount, Reference ID, Renewal Date — no generic top icon box) before continuing to `/onboarding`.
  - Includes a zero-pressure frameless **"Free plan"** link fallback so users not ready to pay can immediately switch to Free and continue to `/onboarding`.
- **One-Time Onboarding (`/onboarding`)**:
  - Runs only after signup or first login (`hasCompletedOnboarding === false`).
  - Captures location (with browser geolocation reverse lookup `GET /api/geo/reverse`), currency (`USD` / `NGN`), and budget (custom hairline `<RangeSlider />`).

### 5.3 Consumer Dashboard (`/dashboard`)
- **Flat Typographic KPI Strip**: Active inquiries/offers, upcoming viewings, saved homes, unread messages.
- **Needs Your Attention**: Balanced 3-column desktop grid (1-col mobile) surfacing counter-offers, under-review applications, and upcoming confirmed tours.
- **Saved / Recommended Gallery Toggle**: Unobstructed photography with heart icon beside price below the photo.

### 5.4 Search / Explore (`/search`) & Listing Detail (`/listing/[id]`)
- **Search (`/search`)**:
  - Unified Buy/Rent mode toggle + search input + Save Search alert trigger.
  - Wrapping soft sky-blue filter chips (zero horizontal overflow) + inline Price/Rent Range popover (closes on click-outside and `Escape`).
  - Grid-first view + full-width **Real OpenStreetMap** toggle preserving all active filter state, plus one-click **"Open in Google Maps ↗"** deep links.
  - Strictly displays `live` and `under_offer` listings (never `draft`, `pending_review`, `sold`, `rented`, or `expired`).
- **Listing Detail (`/listing/[id]`)**:
  - Full-bleed media gallery with **`Photos | Video | Floor plan | Virtual tour`** tabs, fullscreen lightbox, and native inline **walkthrough video player** (reduces unnecessary virtual tours).
  - Icon-only top micro-actions: **Heart (Save)**, **Share** (instant clipboard copy + inline checkmark, no modal), **Report** (flag icon).
  - Host card with blue verified check-tick icon.
  - Cost estimator with hairline sliders and Layer 3 planning-only disclaimer; public-record provenance; OpenStreetMap + Google Maps link.
  - **Contextual Action Guards**: Own listings display `Edit listing` & `Manage in My Listings`; `sold`/`rented`/`expired`/`draft` listings disable buyer offer/tour buttons.

### 5.5 Saved Shortlists (`/saved`, `/saved/shared`)
- Custom collections (`All saved`, `+ New collection`, delete collection with `<ConfirmModal />`, click-outside/`Escape` popovers).
- Instant-copy **Public Shared Shortlist** link (`/saved/shared?title=...&ids=...`) — works cleanly for any independent unauthenticated visitor with a one-click **"Save all to my shortlist"** button.
- Inline private notes per home, price-drop & off-market (`Sold`/`Rented`/`Off market`) badges, bulk actions, **Side-by-Side Comparison** (2–4 homes), and a 3-column desktop grid for **Saved Searches & Alerts**.

### 5.6 Viewing / Tour Scheduling (`/tours`)
- Filter tabs (`All`, `Upcoming`, `Completed`, `Cancelled`) and 2-column desktop grid.
- Inline scheduler with auto-detected local timezone (e.g., `Lagos (UTC+1)`), In-person vs. Virtual format, excluding own listings, and **double-booking conflict detection**.
- Real **`.ics` calendar invite download**, Google Maps pin icon (in-person) / sanitized Join Room link (virtual), inline `Reschedule`, `Confirm`, `Mark completed`, confirmation-gated `Cancel`, and **1–5 star post-viewing ratings + private notes**.

### 5.7 Private Relay Messaging (`/messages`)
- 3-pane desktop layout (searchable thread list + active thread + right linked property context panel; responsive list ↔ thread on mobile).
- Keeps personal phone & email hidden; supports read ticks (`✓✓`), file attachments, quick-reply template chips, mute toggle, report modal, and **one-click Convert to Offer / Rental Application**.

### 5.8 Activity Hub (`/activity`) & Offer / Application Detail (`/offer/[id]`)
- **Activity Hub**: Filterable split view with a **5-step Vertical Milestone Timeline**, immutable audit log (`Platform` vs. `External update` provenance badges), and **Direct / Off-Platform Check-in** controls.
- **Offer / Application Detail**:
  - Side-by-side **`v1 → v2` term diff table** highlighting changed price, deposit, target date, and conditions.
  - Inline **Propose counter-terms** composer appending `v(N+1)`.
  - **`Continue directly / off-platform`** + **Follow-up Check-in** (`Paid & moved in` / `Passed`) so direct informal agreements complete cleanly with zero mandatory paperwork.
  - Confirmation-gated `Accept`, `Withdraw`, `Paid & moved in`, and `Passed` actions.

### 5.9 Document Centre (`/documents`)
- Party-scoped vault (`Party-only` vs. `Private`) organized by property and category (`Offer / Contract`, `Rental Application`, `Disclosure`, `Identity / Proof`, `Tour Notes`).
- **Upload Document Modal** with centered icon dropzone, strict MIME/extension & 15 MB size validation.
- Optional **Layer 2 E-Signature** status tracking (`Not requested → Sent → Viewed → Signed`) with confirmation-gated `Request e-sign`, Download record, instant Copy reference link, and destructive confirmation-gated Delete.

### 5.10 Seller & Landlord Workspace (`/my-listings`, `/my-listings/new`, `/my-listings/preview`)
- **Workspace (`/my-listings`)**: Flat KPI strip, status lifecycle tabs (`All`, `Live`, `Pending review`, `Drafts`, `Under offer`, `Sold / Rented`), per-listing metrics (**hidden on Draft/Pending** so unpublished listings never show fake live views; paused listings clearly label prior views), confirmation-gated `Mark sold/rented`, and **Showing Availability Calendar** with dirty-state save indicator + `<UnsavedChangesGuard />`.
- **5-Step Listing Wizard (`/my-listings/new`)**: Supports Create & Edit (`?edit=<id>`, owner-only authorization guard), wrapping pill property-type selector, photo upload/reorder (strict MIME blocking `image/svg+xml`), walkthrough video upload/URL (sanitized), Nigerian + global amenities, USD/NGN pricing preview, editorial Review & Publish step with jump-to-edit pencil icons, autosaved draft, and `<UnsavedChangesGuard />`.
- **Owner Preview (`/my-listings/preview?id=<id>`)**: Static-export-safe preview route for drafts, pending, and newly created listings.

### 5.11 Account, Settings & Help Centre (`/account`, `/help`)
- **Account (`/account`)**: Clean horizontal underline tab bar (`Profile · Verification · Notifications · Security & privacy`):
  - **Custom `<UserAvatar />`** with photo upload (JPEG/PNG/WEBP/AVIF ≤ 10 MB) and remove control.
  - **Locked Verified Identity**: Legal full name (once identity-verified), email, and phone are permanently locked with lock + verified-tick icons.
  - **Instant Auto-Save**: Currency, primary mode, primary city (on blur/`Enter`), and notification channel toggles apply immediately.
  - **Subscription Lifecycle**: Displays active plan (`Free` vs `✦ Plus`). Paid Plus members can **`Cancel renewal`** (stays active until `renewsAt`, with `Resume auto-renewal`) — no mid-cycle instant downgrade.
  - **3-Step 2FA (TOTP) Setup Modal**: QR/setup key → 6-digit OTP verification → 6 copyable/downloadable single-use recovery codes (and destructive confirmation to disable).
  - **Data & Privacy**: JSON data export, Replay walkthrough hints, confirmation-gated account deletion.
- **Help Centre (`/help`)**: Searchable categorized accordion KB + **Support Ticket Form & Ticket History** (`POST /api/support/tickets`).

### 5.12 Admin Operations Console (`/admin`)
- **Strict RBAC**: Accessible only when server-issued `user.isAdmin === true` (predefined staging account: `admin@houseiwant.com`). Dedicated Admin-only sidebar with zero consumer clutter.
- **Overview & Traffic**: 6-metric KPI strip, interactive **7d / 30d SVG Line + Area Traffic Graph** with hover readout, top neighbourhoods conversion table, and **live pingable Layer 2 Integrations** (`POST /api/admin/integrations/:id/ping`).
- **Master-Detail Moderation Queue**: Left scannable queue + right focused review workspace with listing preview, public-record cross-check, feedback input, and confirmation-gated `Approve & publish`, `Request changes`, and `Reject`.
- **User Management**: Search + role filters, confirmation-gated `Verify ID`, `Suspend`, and `Restore`.
- **Config & Audit**: Feature flags (`<ToggleSwitch />`), aggregated zero-result search demand, and **CSV Audit Log export** (with CSV formula injection neutralization).

### 5.13 Global Search (`⌘K`), Notifications & First-Visit Spotlight Coachmarks
- **Global Search (`⌘K`)**: Role-aware empty state (Admin operations vs. Consumer live items needing attention + saved homes + persona shortcuts) and full keyboard-navigable (`↑↓↵Esc`) search across all 7 domains.
- **Notifications Drawer**: Live-filtered by the user's `In-app` notification preferences from `/account`, `Escape`/backdrop close, per-item mark-read, and `Mark all read` via MSW.
- **First-Visit Spotlight Coachmarks**: Full-screen SVG `<mask>` cutout matching each target element's exact computed `borderRadius`, anchored tooltip card, persisted per route in `localStorage`, replayable from `/account`.

---

## 6. Backend API Contract & Data Model Specification

The frontend currently communicates exclusively through `apiFetch()` (`client/lib/api/client.ts`) against MSW (`client/mocks/handlers.ts`). Implementing the endpoints below in `server/` enables **zero-rewrite cutover** by setting `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_API_MOCKING=false`.

### 6.1 Required REST Endpoints

| Domain | Method & Path | Purpose & Auth Requirement |
| :--- | :--- | :--- |
| **Bootstrap** | `GET /api/bootstrap` | Returns authenticated user's initial workspace slice (`401` when unauthenticated so guests never hydrate seeded data). |
| **Auth** | `POST /api/auth/signup` | Create clean user (`emailVerified: false`, `phoneVerified: false`, `identity: 'unstarted'`), send 6-digit OTP email, return `201`. |
| **Auth** | `POST /api/auth/verify-email` | Verify 6-digit OTP (`410` if expired, `400` if invalid); mark `emailVerified: true` and issue HttpOnly session cookie. |
| **Auth** | `POST /api/auth/resend-verification` | Rate-limited OTP resend (`30s` cooldown). |
| **Auth** | `POST /api/auth/login` | Authenticate credentials (`401` on invalid). Returns `{ requires2fa: true }` when `mfaEnabled` is true, or `{ user, isAdmin, needsOnboarding }` and issues HttpOnly session cookie. |
| **Auth 2FA** | `POST /api/auth/2fa/challenge`, `POST /api/auth/2fa/setup`, `POST /api/auth/2fa/verify`, `POST /api/auth/2fa/disable` | Complete TOTP / recovery-code lifecycle for login challenges and `/account` setup. |
| **Auth Session** | `POST /api/auth/logout` | Clear HttpOnly session cookie and terminate server session. |
| **Auth Recovery** | `POST /api/auth/forgot-password` / `reset-password` | Time-limited single-use reset token flow. |
| **Phone OTP** | `POST /api/auth/phone/send-otp`, `POST /api/auth/phone/verify-otp` | Send & verify 6-digit SMS code; once verified, locks `phone` permanently. |
| **Identity KYC** | `POST /api/kyc/submit` | Submit NIN / Passport / Driver's License check to Layer 2 KYC partner; transitions `identity` to `'pending'` and queues Admin review. |
| **Billing** | `POST /api/billing/subscribe` | Initiate Paystack/Stripe checkout or activate Free plan; webhook updates `subscription` & `renewsAt`. |
| **User** | `PATCH /api/user`, `POST /api/user/avatar`, `DELETE /api/user` | Update mutable preferences (incl. `showingAvailability`), upload compressed avatar, or delete account. **Server MUST reject mutations to locked `email`, verified `phone`, verified `name`, and `isAdmin`.** |
| **Geo** | `GET /api/geo/reverse?lat=&lng=` | Reverse geocode coordinates to city/region label + country code. |
| **Saved** | `POST /api/saved/:listingId/toggle`, `PATCH /api/saved/:listingId/note` | Toggle saved listing & save owner-scoped private notes. |
| **Collections** | `POST /api/collections`, `POST /api/collections/:id/toggle`, `DELETE /api/collections/:id` | CRUD for custom saved collections. |
| **Alerts** | `POST /api/saved-searches`, `DELETE /api/saved-searches/:id` | Create/remove saved search alerts (prices normalized to base USD). |
| **Listings Search** | `GET /api/listings?mode=&q=&maxPrice=&minBeds=&propertyType=&sort=&page=&limit=` (or `?ids=`) | **Indexed, server-paginated search** returning `{ items, total, page, limit, totalPages, hasMore, tookMs }`, plus `?ids=` lookup for public `/saved/shared` shortlists. |
| **Listing Detail** | `GET /api/listings/:id` | Fetch single listing record (supports direct deep links & paginated results). |
| **Global Search** | `GET /api/search?q=&limit=` | **Federated `⌘K` search** across properties, offers, tours, messages, documents, collections, alerts (and admin moderation queue for `isAdmin`). Role-scoped server-side. |
| **Listings CRUD** | `POST /api/listings`, `PATCH /api/listings/:id`, `PATCH /api/listings/:id/status` | Create/edit/transition owner listings (**strictly active consumer + owner-only: `listing.owner_id === session.userId`; Admins are rejected with `403`**), enqueue moderation on `pending_review`, and sync search index. |
| **Tours** | `POST /api/tours`, `PATCH /api/tours/:id` | Schedule, conflict-check, confirm (host-only), reschedule, cancel, and store private post-viewing notes/ratings. |
| **Messages** | `POST /api/conversations`, `POST /api/conversations/:id/messages`, `POST /api/conversations/:id/read`, `PATCH /api/conversations/:id/mute` | Start property-threaded conversation, append messages/attachments, persist read state, and persist mute preferences. |
| **Transactions** | `GET /api/transactions/:id`, `POST /api/transactions`, `POST /api/transactions/:id/counter`, `PATCH /api/transactions/:id/status` | Fetch single deal, create offer/application, append immutable version `v(N+1)`, update status (`accepted`, `declined`, `withdrawn`, `off_platform`, `completed`), and append immutable audit entry. |
| **Documents** | `POST /api/documents`, `POST /api/documents/:id/esign`, `POST /api/documents/:id/sign`, `DELETE /api/documents/:id` | Upload validated file to object storage, request e-sign (`not_requested → sent`), record view/signature (`sent → viewed → signed`), and delete with party-access verification. |
| **Moderation** | `POST /api/moderation/flag`, `PATCH /api/admin/moderation/:id` | User report submission + Admin-only (`isAdmin === true`) approve/request-changes/reject for listings and KYC checks. |
| **Notifications** | `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all` | Persist individual and bulk notification read state. |
| **Support & Contact** | `GET /api/support/tickets`, `POST /api/support/tickets`, `POST /api/contact` | Persist authenticated support tickets and public contact submissions. |
| **Admin Ops** | `GET /api/admin/overview`, `PATCH /api/admin/users/:id`, `PATCH /api/admin/flags/:key`, `POST /api/admin/integrations/:id/ping` | Admin-only user verification/suspension/restoration, persisted feature flags, exportable audit log, and live Layer 2 adapter health pings. |

### 6.2 Core Entities (PostgreSQL / Relational Schema Guide)
- **`users`**: `id`, `email` (unique, immutable), `phone` (immutable once verified), `name` (locked when `identity_status = 'verified'`), `avatar_url`, `location`, `persona`, `is_admin` (default `false`), `account_status` (`'active' | 'suspended'`, default `'active'`), `suspension_reason` (nullable text), `currency` (`'USD' | 'NGN'`), `email_verified`, `phone_verified`, `identity_status`, `mfa_enabled`, `mfa_secret_encrypted`, `subscription_plan`, `subscription_billing`, `renews_at`, `cancel_at_period_end`, `notifications_json`, `created_at`.
- **`listings`**: `id`, `owner_id`, `title`, `address`, `neighborhood`, `city`, `state`, `zip`, `mode`, `currency` (`'USD' | 'NGN'`), `price`, `previous_price`, `beds`, `baths`, `sqft`, `year_built`, `property_type`, `status`, `images_json`, `video_url`, `video_duration`, `description`, `amenities_json`, `provenance_json`, `service_dues`, `deposit_amount`, `available_from`, `has_floor_plan`, `has_virtual_tour`, `metrics_json`, `moderation_feedback`, `created_at`, `updated_at`.
- **`transactions`** & **`offer_versions`** & **`audit_entries`** (append-only immutable audit trail).
- **`tours`**, **`conversations`**, **`messages`**, **`documents`**, **`saved_listings`**, **`collections`**, **`saved_searches`**, **`moderation_items`**, **`support_tickets`**, **`admin_audit_logs`**.

---

## 7. Non-Functional Requirements (Performance, Caching & Security)

### 7.1 Performance, Search Scaling & Caching Architecture
- **Persistent Workspace Layout (`app/(app)/layout.tsx`)**: All authenticated routes live inside the `(app)` Next.js route group so `<AppShell>`, the collapsible sidebar (persisted in `localStorage`), `<UserAvatar />`, and top bar mount **once** and never remount or flicker across workspace transitions. Heavy overlays (`CommandPalette`, `NotificationsDrawer`, `PageCoachmark`) and `FullWidthMapView` are code-split via `next/dynamic({ ssr: false })` so they only download when opened.
- **Scalable Search & Query Caching (`apiFetch` + `useApiQuery`)**:
  - **Frontend**: `/search` and `⌘K` never filter an unbounded in-memory listing array. Instead, inputs are debounced (`240ms` search / `160ms` slider / `200ms` `⌘K`), stale in-flight requests are aborted via `AbortController`, responses are served from a bounded LRU stale-while-revalidate cache (`staleTimeMs: 30s`, `keepPreviousData: true` for zero layout jump), and mutations automatically invalidate cached query prefixes.
  - **Backend Search Engine Requirement**: `GET /api/listings` and `GET /api/search` MUST NOT run unindexed `SELECT ... WHERE title LIKE '%q%'` scans on the primary OLTP database. Use **PostgreSQL `tsvector` + `pg_trgm` GIN indexes + PostGIS** (with Redis query caching for hot filters) up to ~500k listings, or sync listings asynchronously to **Meilisearch / Typesense** for typo-tolerant instant faceted search and geo-radius queries at scale.
- **Rendering & State Hygiene**: `HouseIWantProvider` exposes `savedIdSet` (`O(1)` lookup), debounces `localStorage` persistence into `requestIdleCallback`, and listing grids apply CSS `content-visibility: auto` to skip offscreen layout/paint work.
- **Media & Core Web Vitals**: `loading="eager"` + `fetchPriority="high"` on above-the-fold LCP images; `loading="lazy"` below the fold; `<PageSkeleton />` shimmer fallbacks (zero plain `"Loading..."` text and zero layout shift); immutable `Cache-Control: public, max-age=31536000, immutable` for `/_next/static/*`.

### 7.2 Security & Threat Model Requirements
- **Frontend Hardening (Implemented)**:
  - Zero `dangerouslySetInnerHTML`, `innerHTML`, or `eval()`.
  - Strict `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security` in `client/vercel.json`.
  - `sanitizeExternalUrl()` blocking `javascript:` / `data:` schemes; `safeInternalPath()` preventing open redirects; `sanitizeCsvCell()` preventing Excel DDE formula injection.
  - Strict client MIME validation blocking `image/svg+xml` uploads; `rel="noopener noreferrer"` on all external links.
- **Backend Enforcement (Mandatory for `server/` — Mirrored 1:1 in `client/mocks/handlers.ts`)**:
  - **Session & Per-Request Verification**: Issue **HttpOnly, Secure, SameSite=Lax** session cookies (never store auth JWTs in `localStorage`). On **every** API request, resolve `userId`, `isAdmin`, and `accountStatus` fresh from the server-side session/database — never trust role, status, or owner IDs sent in request payloads or headers.
  - **Standard Auth/AuthZ Error Codes**:
    - `401 UNAUTHENTICATED` — missing/expired session on any protected route (`/api/bootstrap`, `/api/search`, `/api/notifications/*`, `/api/auth/2fa/*`, `/api/support/tickets`, `DELETE /api/user`, and all consumer/admin mutations).
    - `403 FORBIDDEN` — non-admin calling `/api/admin/*`, or consumer accessing an unpublished (`draft` / `pending_review`) listing they do not own.
    - `403 ADMIN_CONSUMER_FORBIDDEN` — Admin attempting to read/mutate consumer-owned resources (`/api/user`, `/api/saved/*`, `/api/collections/*`, `/api/saved-searches/*`, `/api/listings` writes, `/api/tours/*`, `/api/conversations/*`, `/api/transactions/*`, `/api/documents/*`, `/api/kyc/submit`, `/api/auth/phone/*`, `/api/billing/subscribe`, `/api/moderation/flag`). Admins inspect listings strictly in read-only moderation mode; `/api/bootstrap` and `/api/search` strip all consumer private slices for Admins.
    - `403 ACCOUNT_SUSPENDED` — suspended user (`account_status = 'suspended'`) attempting any consumer write (only `/api/support/tickets`, `/api/auth/logout`, and `/api/bootstrap` remain accessible so they can view their suspension reason and appeal).
    - `403 NOT_OWNER` — any user (consumer or Admin) attempting `PATCH /api/listings/:id` or `PATCH /api/listings/:id/status` on a listing they do not own.
    - `404 NOT_FOUND` — any `GET`, `POST`, `PATCH`, or `DELETE` referencing a foreign or nonexistent `collection`, `saved_search`, `tour`, `conversation`, `transaction`, `document`, or `notification` ID (returns `404` rather than leaking existence).
  - **Full Read + Write Anti-IDOR & Visibility Rules**:
    - Every `GET`, `PATCH`, `POST`, and `DELETE` on `saved_listings`, `collections`, `saved_searches`, `tours`, `conversations`, `messages`, `transactions`, `documents`, `notifications`, and `support_tickets` MUST scope DB queries by `WHERE owner_id = session.userId` (or verified buyer/seller/landlord party membership).
    - Creating a save, note, collection item, tour, conversation, or transaction MUST verify the target listing is `live` or `under_offer` (never another user's `draft`/`pending_review`); tours and transactions MUST also reject `listing.owner_id === session.userId`.
    - Uploading a document linked to a `transactionId` MUST verify the caller is a party to that transaction.
    - `PATCH /api/user` MUST use an explicit field allowlist and strip/ignore `email`, `isAdmin`, `accountStatus`, `suspensionReason`, verified `phone`, and verified legal `name`.
  - Server-side magic-byte file verification + antivirus scanning before storing uploads in private object storage with short-lived signed download URLs.
  - Rate limiting on `/api/auth/*`, `/api/support/tickets`, and `/api/moderation/flag`.

---

## 8. Design & Interaction Standards Summary

- **Aesthetic**: Calm, light-first warm off-white canvas (`#fafaf8`) with sky-blue accents (`#62B2FE` / `#1f74d1` / `#EAF4FF`) and a subtle living ambient background.
- **Frameless Discipline**: Forms, empty states, and editorial pages sit directly on `#fafaf8` with hairline dividers; distinct rounded cards are reserved for photography, showcase panels, and genuine dialogs.
- **Haptics & Feedback**: Zero floating toast banners — tactile `navigator.vibrate`, micro-spring `whileHover`/`whileTap` states, in-button `<Spinner />` loaders, slow (`0.85s`) `.link-fill` hover wipes with no underline, icon-first micro-actions, `<ConfirmModal />` on every irreversible action, and `<UnsavedChangesGuard />` on editable forms.
- **Mobile Craft**: `viewportFit: 'cover'` status-bar blending, `16px` mobile inputs preventing auto-zoom, wrapping filter chips, and zero duplicate mobile nav actions.
