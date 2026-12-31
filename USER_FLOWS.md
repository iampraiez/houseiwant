# HOUSEIWANT — Exhaustive User Flows & State Machines

This document maps **every user journey, branching path, state machine, and authorization boundary** across HOUSEIWANT so frontend and backend developers can inspect the full system clearly.

> All diagrams use strict **Mermaid** syntax and render natively on GitHub, VS Code, and Markdown viewers.

---

## 1. Entry, Authentication, Email Verification & Plan-Aware Checkout

```mermaid
flowchart TD
    Landing["Landing Page (/)"] -->|"Click Buy or Rent Search"| Search["/search?mode=...&q=..."]
    Landing -->|"Click List your property"| NewListing["/my-listings/new"]
    Landing -->|"Click Free CTA"| SignupFree["/signup?plan=free&currency=..."]
    Landing -->|"Click Plus CTA"| SignupPlus["/signup?plan=plus&billing=...&currency=..."]
    Landing -->|"Click Log in"| Login["/login"]

    SignupFree --> VerifyEmail["/verify-email (email verified = false)"]
    SignupPlus --> VerifyEmail

    VerifyEmail -->|"Wrong or Expired 6-digit OTP"| ClearOTP["Shake + Clear all 6 boxes + Focus box 1"]
    ClearOTP --> VerifyEmail
    VerifyEmail -->|"Valid OTP 482916"| PlanCheck{"Selected Plus plan?"}

    PlanCheck -->|"Yes"| Checkout["/checkout (USD/NGN + Monthly/Yearly)"]
    PlanCheck -->|"No"| Onboarding["/onboarding (First-time only)"]

    Checkout -->|"Pay via Card or Bank Transfer"| Receipt["Editorial Payment Confirmation Modal"]
    Receipt -->|"Continue to setup"| Onboarding
    Checkout -->|"Click Free plan link"| SetFree["Set plan = free"] --> Onboarding

    Login -->|"Admin account (admin@houseiwant.com)"| AdminConsole["/admin (Admin-only chrome)"]
    Login -->|"Returning consumer"| Dashboard["/dashboard"]
    Login -->|"First-time consumer"| Onboarding
    Login -->|"Forgot password"| Forgot["/forgot-password"] --> Reset["/reset-password"] --> Login

    Onboarding --> Dashboard

    Unverified["Unverified user visits /dashboard directly"] -.->|"Blocked by AppShell Guard"| VerifyEmail
```

### Auth & Billing Invariants
- **Signup Phone Country Code → Default Currency**: `/signup` captures phone number with a country code selector (`+234` → `₦ NGN`, `+1`/`+44`/etc. → `$ USD`), setting the user's default display & listing currency automatically.
- **Strict Email Gate**: `AppShell` checks `user.verifications.email`. Unverified accounts cannot view `/dashboard` or any authenticated workspace until OTP verification succeeds.
- **One-Time Onboarding**: `hasCompletedOnboarding` ensures `/onboarding` runs only after signup or first login, never on returning logins.
- **Free vs. Plus Soft Entitlements**: Core flows (search, messaging, tours, offers, 1 active listing, 1 saved alert, 1 collection, 2-home comparison, 3 documents) stay 100% Free. Natural scale/speed limits (`Instant` alerts, 2+ alerts/collections, 3–4 home comparison, 4+ documents, e-signature requests, 2+ active listings, full seller analytics) surface a calm inline `✦ Plus` prompt linking to `/checkout`.
- **Subscription Lifecycle**: Once subscribed to **Plus**, users cannot mid-cycle downgrade instantly; they can **`Cancel renewal`** (keeps Plus active until `renewsAt`, then reverts to Free) or **`Resume auto-renewal`** before expiry.

---

## 2. Buyer & Renter Discovery → Walkthrough Video / Tours → Saved & Shared Shortlists

```mermaid
flowchart LR
    Explore["/search (Grid + Full-Width Real Map)"] -->|"Tap listing"| Detail["/listing/[id]"]
    Detail -->|"Watch Walkthrough Video"| VideoTab["Media: Video Tab (no virtual tour needed)"]
    Detail -->|"Open Location"| GMaps["Google Maps (External)"]
    Detail -->|"Tap Share Icon"| CopyLink["Instant Clipboard Copy + Checkmark"]
    Detail -->|"Tap Save Heart"| Saved["/saved"]
    Detail -->|"Schedule Viewing"| Tours["/tours"]
    Detail -->|"Ask Question"| Messages["/messages"]

    Saved -->|"Group into Collection"| ShareCol["Copy /saved/shared?title=...&ids=..."]
    ShareCol -->|"Opened by Independent Visitor"| SharedView["/saved/shared (Read-only + Save All)"]
    Saved -->|"Select 2 to 4 Homes"| Compare["Side-by-Side Comparison Table"]

    Tours -->|"Conflict Check"| Conflict{"Same date and slot?"}
    Conflict -->|"Yes"| BlockSlot["Inline conflict warning"]
    Conflict -->|"No"| CreatedTour["Requested -> Confirmed -> Completed"]
    CreatedTour -->|"Export"| ICS["Download .ics Calendar Invite"]
    CreatedTour -->|"Post-viewing"| Rating["1 to 5 Star Rating + Private Notes"]
```

---

## 3. Offer & Rental Application Lifecycle (Formal + Direct Off-Platform)

Supports **both** structured multi-version negotiation AND direct informal landlord agreements (common in Nigeria where a renter vets a property, pays directly, and moves in without formal contracts).

```mermaid
stateDiagram-v2
    [*] --> submitted : Submit Offer or Application v1
    [*] --> inquiry_sent : Start from Messages

    submitted --> under_review : Counterparty opens review
    under_review --> countered : Propose v2 or v3 terms (Side-by-side diff)
    countered --> countered : Counter-offer vN+1

    under_review --> accepted : Accept terms (ConfirmModal)
    countered --> accepted : Accept vN terms (ConfirmModal)

    submitted --> off_platform : Continue directly off-platform
    under_review --> off_platform : Continue directly off-platform
    countered --> off_platform : Continue directly off-platform

    accepted --> completed : Follow-up check-in (Paid and moved in)
    off_platform --> completed : Follow-up check-in (No paperwork required)

    submitted --> withdrawn : Withdraw (ConfirmModal)
    under_review --> withdrawn : Withdraw (ConfirmModal)
    countered --> withdrawn : Withdraw (ConfirmModal)
    off_platform --> withdrawn : Follow-up Did not work out (ConfirmModal)

    under_review --> declined : Counterparty declines
    completed --> [*]
    withdrawn --> [*]
    declined --> [*]
```

---

## 4. Document Centre Flow (Optional & Party-Scoped)

```mermaid
flowchart TD
    Docs["/documents"] -->|"Click Upload document"| UploadModal["Upload Modal (Icon Dropzone)"]
    UploadModal -->|"Validate MIME and max 15 MB"| SaveDoc["POST /api/documents (v1)"]
    SaveDoc -->|"partyOnly = true"| PartyScope["Visible only to verified transaction parties"]
    SaveDoc -->|"partyOnly = false"| PrivateScope["Private to uploader"]

    Docs -->|"Optional E-Sign"| ConfirmESign["ConfirmModal: Request e-signature?"]
    ConfirmESign -->|"Confirm"| ESignFlow["Layer 2 E-Sign: Sent -> Viewed -> Signed"]
    Docs -->|"Download Icon"| Download["Download document record"]
    Docs -->|"Share Icon"| CopyRef["Instant copy reference link"]
    Docs -->|"Trash Icon"| ConfirmDel["ConfirmModal (Destructive) -> DELETE"]
```

---

## 5. Seller / Landlord Listing Lifecycle

```mermaid
stateDiagram-v2
    [*] --> draft : Save as draft (/my-listings/new)
    [*] --> pending_review : Submit for review (5-step wizard)

    draft --> pending_review : Submit for review
    pending_review --> live : Admin Approves (ConfirmModal)
    pending_review --> draft : Admin Requests Changes (Feedback attached)
    pending_review --> expired : Admin Rejects (ConfirmModal)

    live --> draft : Pause listing (Prior views preserved)
    live --> under_offer : Mark under offer
    under_offer --> live : Back to live

    live --> sold : Mark sold (ConfirmModal)
    live --> rented : Mark rented (ConfirmModal)
    under_offer --> sold : Mark sold (ConfirmModal)
    under_offer --> rented : Mark rented (ConfirmModal)

    sold --> draft : Relist as draft
    rented --> draft : Relist as draft
    expired --> draft : Relist as draft
```

### Seller Guards & UX Protections
- **Draft & Pending Privacy**: Drafts and pending listings never appear in public `/search` and never display fake live engagement metrics.
- **Static-Export Safe Preview**: Drafts, pending listings, and dynamically created listings (`listing-*`) open cleanly in `/my-listings/preview?id=<id>` (never 404).
- **Owner-Only Actions**: Viewing your own listing on `/listing/[id]` replaces buyer/renter offer & tour buttons with **`Edit listing`** and **`Manage in My Listings`**. Attempting to edit another user's listing via `/my-listings/new?edit=<id>` is blocked by an ownership guard.
- **Unsaved Changes Protection**: Changing Showing Availability or editing the Listing Wizard activates `<UnsavedChangesGuard />` (`Stay` / `Discard` / `Save & leave`) + browser `beforeunload`.

---

## 6. Account, Verified Identity Locking & 2FA Setup

```mermaid
flowchart TD
    Account["/account (Horizontal Tabs)"]
    Account --> Profile["Profile Tab"]
    Account --> Verify["Verification Tab"]
    Account --> Notifs["Notifications Tab"]
    Account --> Security["Security and Privacy Tab"]

    Profile -->|"Upload Photo"| Avatar["Compressed 256px UserAvatar (POST /api/user/avatar)"]
    Profile -->|"Add and Verify Phone"| PhoneOTP["2-Step SMS OTP Modal -> Permanent Phone Lock"]
    Verify -->|"Submit NIN / Passport / License"| KycFlow["Layer 2 KYC Modal -> Pending Review -> Admin Approval Locks Legal Name"]
    Profile -->|"City, Currency or Mode"| AutoSave["Instant auto-save with haptic feedback"]
    Profile -->|"Plan"| PlanAction{"Current Plan"}
    PlanAction -->|"Free"| Upgrade["Upgrade to Plus -> /checkout"]
    PlanAction -->|"Plus"| CancelRenew["Cancel renewal (ConfirmModal) -> Active until renewsAt"]

    Security -->|"Toggle 2FA ON"| Step1["Step 1: Fetch Server Secret & Scan QR"]
    Step1 --> Step2["Step 2: Verify 6-digit TOTP Code (Enforces 2FA on Next Login)"]
    Step2 --> Step3["Step 3: Copy or Download 6 Recovery Codes"]
    Security -->|"Toggle 2FA OFF"| Disable2FA["ConfirmModal -> POST /api/auth/2fa/disable"]
    Security -->|"Export Data"| JSON["Download account JSON archive"]
    Security -->|"Replay Hints"| ResetTour["Clear first-visit coachmark storage"]
    Security -->|"Sign Out"| Logout["POST /api/auth/logout -> Clear Session & Cache"]
    Security -->|"Delete Account"| ConfirmDelete["ConfirmModal -> DELETE /api/user -> Redirect /"]
```

---

## 7. Admin Operations Console (RBAC Protected)

```mermaid
flowchart TD
    VisitAdmin["Visit /admin"] --> RoleCheck{"Server-issued user.isAdmin?"}
    RoleCheck -->|"No"| Denied["403 Restricted Area Screen (Zero admin data rendered)"]
    RoleCheck -->|"Yes"| AdminUI["Admin Console (Dedicated Admin-Only Sidebar)"]

    AdminUI --> Overview["Overview and Traffic (7d/30d Line Graph + Live Layer 2 Pings)"]
    AdminUI --> ModQueue["Master-Detail Moderation Queue"]
    AdminUI --> Users["User Management (Search + Role Filter)"]
    AdminUI --> Config["Feature Flags + Zero-Result Demand + CSV Audit Export"]

    ModQueue -->|"Approve, Request Changes or Reject"| ModConfirm["ConfirmModal -> Update Listing and Log Audit"]
    Users -->|"Verify ID, Suspend or Restore"| UserConfirm["ConfirmModal -> Update User and Log Audit"]
```
