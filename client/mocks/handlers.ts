import { delay, http, HttpResponse } from 'msw'
import {
  SEED_COLLECTIONS,
  SEED_CONVERSATIONS,
  SEED_DOCUMENTS,
  SEED_LISTINGS,
  SEED_MODERATION,
  SEED_NOTIFICATIONS,
  SEED_SAVED_SEARCHES,
  SEED_TOURS,
  SEED_TRANSACTIONS,
  SEED_USER,
} from '@/lib/data/seed'
import { convertListingPrice } from '@/lib/format'
import { getListingHref, getOfferHref, getSavedSearchHref } from '@/lib/routes'
import type {
  AdminAuditLogEntry,
  AdminFeatureFlag,
  AdminManagedUser,
  Conversation,
  DocumentItem,
  ESignStatus,
  Listing,
  ListingStatus,
  ModerationItem,
  OfferVersion,
  SavedSearch,
  SupportTicket,
  TourRequest,
  TourStatus,
  TransactionItem,
  TransactionStatus,
  UserProfile,
} from '@/lib/data/types'

export interface MockDatabase {
  isAuthenticated: boolean
  user: UserProfile
  listings: Listing[]
  savedIds: string[]
  savedNotes: Record<string, string>
  collections: typeof SEED_COLLECTIONS
  savedSearches: SavedSearch[]
  tours: TourRequest[]
  conversations: Conversation[]
  transactions: TransactionItem[]
  documents: DocumentItem[]
  notifications: typeof SEED_NOTIFICATIONS
  moderationQueue: ModerationItem[]
  supportTickets: SupportTicket[]
  adminUsers: AdminManagedUser[]
  adminFlags: AdminFeatureFlag[]
  adminAuditLog: AdminAuditLogEntry[]
}

const DB_STORAGE_KEY = 'houseiwant-msw-db-v1'

const SEED_ADMIN_USERS: AdminManagedUser[] = [
  { id: 'u-1', name: 'Maya Lin', email: 'maya.lin@example.com', role: 'Buyer', verified: true, status: 'active', listings: 2, joined: 'Oct 2026' },
  { id: 'u-2', name: 'Daniel Brooks', email: 'daniel.brooks@example.com', role: 'Seller', verified: true, status: 'active', listings: 3, joined: 'Sep 2026' },
  { id: 'u-3', name: 'Claire Osei', email: 'claire.osei@example.com', role: 'Seller', verified: true, status: 'active', listings: 1, joined: 'Nov 2026' },
  { id: 'u-4', name: 'Tunde Adeyemi', email: 'tunde.adeyemi@example.com', role: 'Renter', verified: false, status: 'active', listings: 0, joined: 'Dec 2026' },
  { id: 'u-5', name: 'Chiamaka Nwosu', email: 'chiamaka.n@example.com', role: 'Seller', verified: true, status: 'active', listings: 4, joined: 'Nov 2026' },
  { id: 'u-6', name: 'Jordan Patel', email: 'j.patel99@example.com', role: 'Buyer', verified: false, status: 'suspended', listings: 0, joined: 'Dec 2026' },
]

const SEED_ADMIN_FLAGS: AdminFeatureFlag[] = [
  { key: 'walkthrough_video', label: 'Listing walkthrough video attachments', desc: 'Allow sellers and landlords to attach MP4/WEBM walkthroughs directly to listings.', enabled: true },
  { key: 'off_platform_checkin', label: 'Direct / off-platform deal follow-up', desc: 'Let buyers and renters track informal direct-to-landlord handshakes cleanly.', enabled: true },
  { key: 'reusable_renter_profile', label: 'Reusable renter application packet', desc: 'Allow verified renters to submit applications across multiple rentals.', enabled: true },
  { key: 'auto_moderation', label: 'Strict new-listing moderation hold', desc: 'Hold all first-time seller submissions in Pending Review before going live.', enabled: true },
  { key: 'ngn_bank_transfer', label: 'NGN instant bank transfer checkout', desc: 'Enable Naira virtual bank-transfer option alongside card payments.', enabled: true },
]

const SEED_ADMIN_AUDIT: AdminAuditLogEntry[] = [
  { id: 'adm-1', timestamp: 'Today, 09:42 AM', actor: 'Admin Operator', action: 'Suspended account for external spam links', target: 'Jordan Patel (j.patel99@example.com)' },
  { id: 'adm-2', timestamp: 'Yesterday, 06:15 PM', actor: 'Admin Operator', action: 'Verified landlord identity via Layer 2 KYC', target: 'Chiamaka Nwosu' },
  { id: 'adm-3', timestamp: 'Dec 28, 02:10 PM', actor: 'Admin Operator', action: 'Approved & published listing after parcel check', target: '19 SE Division St, Studio C' },
]

const SEED_SUPPORT_TICKETS: SupportTicket[] = [
  {
    id: 'TKT-4821',
    category: 'Listing moderation review',
    subject: 'Follow-up on 51 NE Fremont Ct tax-record check',
    status: 'open',
    createdAt: '2 days ago',
  },
]

const DEFAULT_DB: MockDatabase = {
  isAuthenticated: true,
  user: SEED_USER,
  listings: SEED_LISTINGS,
  savedIds: ['alder-lane-14', 'mercer-loft-402', 'hawthorne-townhome-88'],
  savedNotes: {
    'alder-lane-14': 'Love the backyard studio and natural light. Check roof age during inspection.',
    'mercer-loft-402': 'Great backup rental close to the streetcar.',
  },
  collections: SEED_COLLECTIONS,
  savedSearches: SEED_SAVED_SEARCHES,
  tours: SEED_TOURS,
  conversations: SEED_CONVERSATIONS,
  transactions: SEED_TRANSACTIONS,
  documents: SEED_DOCUMENTS,
  notifications: SEED_NOTIFICATIONS,
  moderationQueue: SEED_MODERATION,
  supportTickets: SEED_SUPPORT_TICKETS,
  adminUsers: SEED_ADMIN_USERS,
  adminFlags: SEED_ADMIN_FLAGS,
  adminAuditLog: SEED_ADMIN_AUDIT,
}

const DEMO_MFA_SECRET = 'HIW4-9K2M-7P8Q-3R6T'
const DEMO_RECOVERY_CODES = [
  'HIW-8421-K9',
  'HIW-3910-M4',
  'HIW-6752-P2',
  'HIW-1184-R7',
  'HIW-9043-T5',
  'HIW-5276-W8',
]

function readDb(): MockDatabase {
  if (typeof window === 'undefined') return structuredClone(DEFAULT_DB)
  try {
    const raw = window.localStorage.getItem(DB_STORAGE_KEY)
    if (!raw) return structuredClone(DEFAULT_DB)
    return { ...structuredClone(DEFAULT_DB), ...(JSON.parse(raw) as Partial<MockDatabase>) }
  } catch {
    return structuredClone(DEFAULT_DB)
  }
}

function writeDb(db: MockDatabase) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db))
  } catch {
    // Ignore storage quota errors
  }
}

/** Server-side authorization guards mirrored identically to the production backend contract. */
function requireAuth(db: MockDatabase) {
  if (!db.isAuthenticated) {
    return HttpResponse.json({ error: 'Authentication required.', code: 'UNAUTHENTICATED' }, { status: 401 })
  }
  return null
}

function requireAdmin(db: MockDatabase) {
  const authErr = requireAuth(db)
  if (authErr) return authErr
  if (!db.user.isAdmin) {
    return HttpResponse.json({ error: 'Administrator privileges required.', code: 'FORBIDDEN' }, { status: 403 })
  }
  return null
}

function requireActiveConsumer(db: MockDatabase) {
  const authErr = requireAuth(db)
  if (authErr) return authErr
  if (db.user.isAdmin) {
    return HttpResponse.json(
      { error: 'Administrators cannot mutate consumer-owned resources.', code: 'ADMIN_CONSUMER_FORBIDDEN' },
      { status: 403 },
    )
  }
  if (db.user.accountStatus === 'suspended') {
    return HttpResponse.json(
      { error: 'Your account is suspended. Contact support to appeal.', code: 'ACCOUNT_SUSPENDED' },
      { status: 403 },
    )
  }
  return null
}

function requireListingOwner(db: MockDatabase, listingId: string) {
  const target = db.listings.find((l) => l.id === listingId)
  if (!target) {
    return HttpResponse.json({ error: 'Listing not found.', code: 'NOT_FOUND' }, { status: 404 })
  }
  if (!target.isOwnListing) {
    return HttpResponse.json(
      { error: 'Only the verified listing owner may modify this property.', code: 'NOT_OWNER' },
      { status: 403 },
    )
  }
  return null
}

function requireVisibleListing(db: MockDatabase, listingId: string, opts?: { forbidOwn?: boolean }) {
  const target = db.listings.find((l) => l.id === listingId)
  if (!target) {
    return HttpResponse.json({ error: 'Listing not found.', code: 'NOT_FOUND' }, { status: 404 })
  }
  const isPublic = target.status === 'live' || target.status === 'under_offer'
  if (!isPublic && !target.isOwnListing) {
    return HttpResponse.json(
      { error: 'You do not have access to this listing.', code: 'FORBIDDEN' },
      { status: 403 },
    )
  }
  if (opts?.forbidOwn && target.isOwnListing) {
    return HttpResponse.json(
      { error: 'You cannot perform this action on your own listing.', code: 'OWN_LISTING_FORBIDDEN' },
      { status: 400 },
    )
  }
  return null
}

function requireOwnedRecord<T extends { id: string }>(records: T[], id: string, label: string) {
  if (!records.some((r) => r.id === id)) {
    return HttpResponse.json(
      { error: `${label} not found or you do not have permission to access it.`, code: 'NOT_FOUND' },
      { status: 404 },
    )
  }
  return null
}

function ensureListingModerationQueued(db: MockDatabase, listing: Listing) {
  const alreadyPending = db.moderationQueue.some(
    (m) => m.targetType === 'listing' && m.targetId === listing.id && m.status === 'pending',
  )
  if (!alreadyPending) {
    db.moderationQueue = [
      {
        id: `mod-${Date.now()}`,
        targetType: 'listing',
        targetId: listing.id,
        title: `${listing.title} — ${listing.address}`,
        reason: 'Listing submitted for quality & public-record review',
        submittedBy: db.user.name,
        submittedAt: 'Just now',
        status: 'pending',
        publicRecordSummary: 'Queued for automated municipal parcel cross-check.',
      },
      ...db.moderationQueue,
    ]
  }
}

export const handlers = [
  // Reverse geocoding (Layer 2 mapping)
  http.get('*/api/geo/reverse', async ({ request }) => {
    const url = new URL(request.url)
    const lat = url.searchParams.get('lat')
    const lng = url.searchParams.get('lng')
    try {
      const res = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
      )
      const d = (await res.json()) as {
        city?: string
        locality?: string
        principalSubdivision?: string
        countryCode?: string
      }
      const label = [d.city || d.locality, d.principalSubdivision].filter(Boolean).join(', ')
      return HttpResponse.json({ label: label || null, countryCode: d.countryCode ?? null })
    } catch {
      return HttpResponse.json({ label: null, countryCode: null })
    }
  }),

  // Bootstrap client workspace state (returns 401 when logged out; strips consumer private data for Admins)
  http.get('*/api/bootstrap', async () => {
    await delay(100)
    const db = readDb()
    if (!db.isAuthenticated) {
      return HttpResponse.json({ error: 'Not authenticated', code: 'UNAUTHENTICATED' }, { status: 401 })
    }
    if (db.user.isAdmin) {
      return HttpResponse.json({
        isAuthenticated: true,
        user: db.user,
        listings: db.listings,
        moderationQueue: db.moderationQueue,
        notifications: db.notifications,
        savedIds: [],
        savedNotes: {},
        collections: [],
        savedSearches: [],
        tours: [],
        conversations: [],
        transactions: [],
        documents: [],
      })
    }
    // Consumer bootstrap never leaks private drafts belonging to other users or Admin operational queues
    return HttpResponse.json({
      isAuthenticated: true,
      user: db.user,
      listings: db.listings.filter(
        (l) => l.status === 'live' || l.status === 'under_offer' || l.status === 'sold' || l.status === 'rented' || l.isOwnListing,
      ),
      savedIds: db.savedIds,
      savedNotes: db.savedNotes,
      collections: db.collections,
      savedSearches: db.savedSearches,
      tours: db.tours,
      conversations: db.conversations,
      transactions: db.transactions,
      documents: db.documents,
      notifications: db.notifications,
      moderationQueue: [],
    })
  }),

  // Scalable indexed & paginated listings search + `?ids=` lookup for public shared shortlists
  http.get('*/api/listings', async ({ request }) => {
    const started = performance.now()
    await delay(65)
    const url = new URL(request.url)
    const db = readDb()

    const idsParam = url.searchParams.get('ids')
    if (idsParam !== null) {
      const idList = idsParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const byId = new Map(
        db.listings
          .filter((l) => l.status === 'live' || l.status === 'under_offer')
          .map((l) => [l.id, l]),
      )
      const items = idList
        .map((id) => byId.get(id))
        .filter((l): l is Listing => Boolean(l))
      return HttpResponse.json({
        items,
        total: items.length,
        page: 1,
        limit: Math.max(1, items.length),
        totalPages: 1,
        hasMore: false,
        tookMs: Math.max(3, Math.round(performance.now() - started)),
      })
    }

    const mode = url.searchParams.get('mode') || 'buy'
    const viewerCurrency = (url.searchParams.get('currency') === 'NGN' ? 'NGN' : 'USD') as 'USD' | 'NGN'
    const q = (url.searchParams.get('q') || '').trim().toLowerCase()
    const maxPrice = Number(url.searchParams.get('maxPrice') || '0')
    const minBeds = Number(url.searchParams.get('minBeds') || '0')
    const propertyType = url.searchParams.get('propertyType') || 'all'
    const sort = url.searchParams.get('sort') || 'recommended'
    const page = Math.max(1, Number(url.searchParams.get('page') || '1') || 1)
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || '12') || 12))

    const tokens = q ? q.split(/\s+/).filter(Boolean) : []

    const scored: { listing: Listing; score: number; comparablePrice: number }[] = []
    for (const l of db.listings) {
      if (mode !== 'all' && l.mode !== mode) continue
      if (l.status !== 'live' && l.status !== 'under_offer') continue
      const comparablePrice = convertListingPrice(
        l.price,
        l.mode,
        l.currency ?? 'USD',
        viewerCurrency,
      )
      if (maxPrice > 0 && comparablePrice > maxPrice) continue
      if (minBeds > 0 && l.beds < minBeds) continue
      if (propertyType !== 'all' && l.propertyType !== propertyType) continue

      let score = (l.host.verified ? 10 : 0) + ((l.currency ?? 'USD') === viewerCurrency ? 25 : 0)
      if (tokens.length > 0) {
        const title = l.title.toLowerCase()
        const neighborhood = l.neighborhood.toLowerCase()
        const city = l.city.toLowerCase()
        const address = l.address.toLowerCase()
        const hay = `${title} ${address} ${neighborhood} ${city} ${l.state.toLowerCase()} ${l.zip.toLowerCase()} ${l.propertyType} ${l.amenities.join(' ').toLowerCase()}`
        let matchedAll = true
        for (const token of tokens) {
          if (!hay.includes(token)) {
            matchedAll = false
            break
          }
          if (neighborhood.includes(token) || city.includes(token)) score += 6
          if (title.includes(token) || address.includes(token)) score += 4
          score += 2
        }
        if (!matchedAll) continue
      }

      scored.push({ listing: l, score, comparablePrice })
    }

    if (sort === 'price_asc') {
      scored.sort((a, b) => a.comparablePrice - b.comparablePrice)
    } else if (sort === 'price_desc') {
      scored.sort((a, b) => b.comparablePrice - a.comparablePrice)
    } else if (sort === 'newest') {
      scored.sort((a, b) => b.listing.yearBuilt - a.listing.yearBuilt)
    } else if (sort === 'sqft') {
      scored.sort((a, b) => b.listing.sqft - a.listing.sqft)
    } else {
      scored.sort((a, b) => b.score - a.score)
    }

    const total = scored.length
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const safePage = Math.min(page, totalPages)
    const offset = (safePage - 1) * limit
    const items = scored.slice(offset, offset + limit).map((s) => s.listing)

    return HttpResponse.json({
      items,
      total,
      page: safePage,
      limit,
      totalPages,
      hasMore: safePage < totalPages,
      tookMs: Math.max(4, Math.round(performance.now() - started)),
    })
  }),

  // Single listing fetch by ID (enforces draft/pending privacy: only owner or read-only Admin)
  http.get('*/api/listings/:id', async ({ params }) => {
    await delay(55)
    const db = readDb()
    const found = db.listings.find((l) => l.id === String(params.id))
    if (!found) {
      return HttpResponse.json({ error: 'Listing not found' }, { status: 404 })
    }
    const isPublic =
      found.status === 'live' ||
      found.status === 'under_offer' ||
      found.status === 'sold' ||
      found.status === 'rented'
    if (!isPublic && (!db.isAuthenticated || (!found.isOwnListing && !db.user.isAdmin))) {
      return HttpResponse.json(
        { error: 'This unpublished listing is private.', code: 'FORBIDDEN' },
        { status: 403 },
      )
    }
    return HttpResponse.json(found)
  }),

  // Federated Command-Palette (⌘K) server search (strictly authenticated & role-scoped)
  http.get('*/api/search', async ({ request }) => {
    const started = performance.now()
    await delay(55)
    const url = new URL(request.url)
    const q = (url.searchParams.get('q') || '').trim().toLowerCase()
    const limit = Math.min(10, Math.max(1, Number(url.searchParams.get('limit') || '5') || 5))
    const db = readDb()
    const authErr = requireAuth(db)
    if (authErr) return authErr

    if (!q) {
      return HttpResponse.json({ results: [], total: 0, tookMs: 2 })
    }

    const tokens = q.split(/\s+/).filter(Boolean)
    const matches = (hay: string) => {
      const lower = hay.toLowerCase()
      return tokens.every((t) => lower.includes(t))
    }

    const results: {
      id: string
      group: string
      label: string
      subtitle?: string
      meta?: string
      href: string
    }[] = []

    if (db.user.isAdmin) {
      // Strict Admin-only search scope: Moderation queue, Users & Feature Flags (zero consumer routes)
      db.moderationQueue
        .filter((m) => matches(`${m.title} ${m.reason} ${m.submittedBy} ${m.status}`))
        .slice(0, limit)
        .forEach((m) => {
          results.push({
            id: `mod-${m.id}`,
            group: 'Moderation queue',
            label: m.title,
            subtitle: `${m.reason} · ${m.submittedBy}`,
            meta: m.status,
            href: '/admin?tab=moderation',
          })
        })

      db.adminUsers
        .filter((u) => matches(`${u.name} ${u.email} ${u.role} ${u.status}`))
        .slice(0, limit)
        .forEach((u) => {
          results.push({
            id: `admin-user-${u.id}`,
            group: 'Users',
            label: u.name,
            subtitle: `${u.email} · ${u.role}`,
            meta: u.status,
            href: '/admin?tab=users',
          })
        })

      db.adminFlags
        .filter((f) => matches(`${f.label} ${f.desc} ${f.key}`))
        .slice(0, 3)
        .forEach((f) => {
          results.push({
            id: `admin-flag-${f.key}`,
            group: 'Feature flags',
            label: f.label,
            subtitle: f.desc,
            meta: f.enabled ? 'On' : 'Off',
            href: '/admin?tab=config',
          })
        })

      return HttpResponse.json({
        results,
        total: results.length,
        tookMs: Math.max(3, Math.round(performance.now() - started)),
      })
    }

    // Consumer search scope (never leaks unpublished private drafts belonging to other users)
    db.listings
      .filter(
        (l) =>
          (l.status === 'live' || l.status === 'under_offer' || l.isOwnListing) &&
          matches(
            `${l.title} ${l.address} ${l.neighborhood} ${l.city} ${l.state} ${l.propertyType} ${l.mode} ${l.amenities.join(' ')}`,
          ),
      )
      .slice(0, limit)
      .forEach((l) => {
        results.push({
          id: `listing-${l.id}`,
          group: 'Properties',
          label: l.title,
          subtitle: `${l.address} · ${l.neighborhood}, ${l.city}`,
          meta: `${l.price}|${l.mode}|${l.currency ?? 'USD'}`,
          href: getListingHref(l.id, { status: l.status }),
        })
      })

    if (!db.user.isAdmin) {
      const listingById = new Map(db.listings.map((l) => [l.id, l]))

      db.transactions
        .filter((tx) => {
          const l = listingById.get(tx.listingId)
          return matches(`${tx.counterpartyName} ${tx.status} ${tx.kind} ${tx.nextAction} ${l?.address ?? ''}`)
        })
        .slice(0, 3)
        .forEach((tx) => {
          const l = listingById.get(tx.listingId)
          results.push({
            id: `tx-${tx.id}`,
            group: 'Offers & Activity',
            label: l?.address ?? tx.counterpartyName,
            subtitle: `${tx.kind === 'rental_application' ? 'Rental application' : 'Offer'} · ${tx.status.replace('_', ' ')}`,
            meta: `v${tx.versions.length}`,
            href: getOfferHref(tx.id),
          })
        })

      db.tours
        .filter((t) => {
          const l = listingById.get(t.listingId)
          return matches(`${t.date} ${t.timeSlot} ${t.type} ${t.status} ${l?.address ?? ''}`)
        })
        .slice(0, 2)
        .forEach((t) => {
          const l = listingById.get(t.listingId)
          results.push({
            id: `tour-${t.id}`,
            group: 'Tours & Viewings',
            label: l?.address ?? 'Scheduled viewing',
            subtitle: `${t.date} · ${t.timeSlot} (${t.type === 'virtual' ? 'Virtual' : 'In-person'})`,
            meta: t.status,
            href: '/tours',
          })
        })

      db.conversations
        .filter((c) => {
          const l = listingById.get(c.listingId)
          return matches(
            `${c.counterpartyName} ${c.counterpartyRole} ${l?.address ?? ''} ${c.messages.map((m) => m.text).join(' ')}`,
          )
        })
        .slice(0, 3)
        .forEach((c) => {
          const l = listingById.get(c.listingId)
          results.push({
            id: `conv-${c.id}`,
            group: 'Messages',
            label: c.counterpartyName,
            subtitle: l?.address ?? c.counterpartyRole,
            meta: c.unreadCount > 0 ? `${c.unreadCount} unread` : c.lastActivity,
            href: `/messages?conversationId=${encodeURIComponent(c.id)}`,
          })
        })

      db.documents
        .filter((d) => matches(`${d.title} ${d.fileName} ${d.category} ${d.uploadedBy}`))
        .slice(0, 3)
        .forEach((d) => {
          results.push({
            id: `doc-${d.id}`,
            group: 'Documents',
            label: d.title,
            subtitle: `${d.fileName} · v${d.version}`,
            meta: d.eSignStatus !== 'not_requested' ? d.eSignStatus.replace('_', ' ') : d.fileSize,
            href: `/documents?doc=${encodeURIComponent(d.id)}`,
          })
        })

      db.collections
        .filter((c) => matches(c.name))
        .slice(0, 2)
        .forEach((c) => {
          results.push({
            id: `col-${c.id}`,
            group: 'Collections',
            label: c.name,
            subtitle: `${c.listingIds.length} saved homes`,
            href: '/saved',
          })
        })

      db.savedSearches
        .filter((s) => matches(`${s.name} ${s.query} ${s.mode}`))
        .slice(0, 2)
        .forEach((s) => {
          results.push({
            id: `ss-${s.id}`,
            group: 'Saved Alerts',
            label: s.name,
            subtitle: `${s.query} · ${s.alertFrequency} alerts`,
            href: getSavedSearchHref(s),
          })
        })
    }

    return HttpResponse.json({
      results,
      total: results.length,
      tookMs: Math.max(3, Math.round(performance.now() - started)),
    })
  }),

  // Auth endpoints
  http.post('*/api/auth/login', async ({ request }) => {
    await delay(220)
    const body = (await request.json()) as { email?: string; password?: string }
    const cleanEmail = (body.email ?? '').trim().toLowerCase()
    if (!cleanEmail || !body.password || body.password.length < 6) {
      return HttpResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 },
      )
    }

    const db = readDb()
    const isAdminAccount = cleanEmail === 'admin@houseiwant.com'

    if (isAdminAccount) {
      db.isAuthenticated = true
      db.user = {
        ...SEED_USER,
        name: 'Admin Operator',
        email: 'admin@houseiwant.com',
        persona: 'admin',
        isAdmin: true,
        mfaEnabled: false,
        hasCompletedOnboarding: true,
        verifications: { email: true, phone: true, identity: 'verified' },
      }
      writeDb(db)
      return HttpResponse.json({
        ok: true,
        user: db.user,
        isAdmin: true,
        requires2fa: false,
        needsOnboarding: false,
      })
    }

    // Returning consumer matching active db user vs fresh email
    const isSameConsumer = cleanEmail === db.user.email.toLowerCase() && !db.user.isAdmin
    const baseUser: UserProfile = isSameConsumer
      ? db.user
      : cleanEmail === SEED_USER.email.toLowerCase()
        ? { ...SEED_USER }
        : {
            ...SEED_USER,
            name: cleanEmail.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
            email: body.email!.trim(),
            phone: '',
            avatarUrl: undefined,
            persona: 'buyer',
            isAdmin: false,
            mfaEnabled: false,
            hasCompletedOnboarding: false,
            subscription: { plan: 'free', status: 'active' },
            verifications: { email: true, phone: false, identity: 'unstarted' },
          }

    // Sync standing from Admin user directory (so suspended accounts receive immediate feedback on login)
    const managedRecord = db.adminUsers.find((u) => u.email.toLowerCase() === cleanEmail)
    if (managedRecord?.status === 'suspended') {
      baseUser.accountStatus = 'suspended'
      baseUser.suspensionReason =
        'Your account was suspended by Trust & Safety for policy review. Submit an appeal in the Help Centre to request reinstatement.'
    } else if (managedRecord?.status === 'active') {
      baseUser.accountStatus = 'active'
      baseUser.suspensionReason = undefined
    }

    if (baseUser.mfaEnabled) {
      // Hold session pending 2FA challenge
      db.user = baseUser
      writeDb(db)
      return HttpResponse.json({
        ok: true,
        requires2fa: true,
        email: baseUser.email,
      })
    }

    db.isAuthenticated = true
    db.user = baseUser
    // Isolate user-owned data when signing into a different consumer account (never leak Maya Lin's private workspace)
    if (!isSameConsumer && cleanEmail !== SEED_USER.email.toLowerCase()) {
      db.savedIds = []
      db.savedNotes = {}
      db.collections = []
      db.savedSearches = []
      db.tours = []
      db.conversations = []
      db.transactions = []
      db.documents = []
      db.notifications = []
      db.supportTickets = []
      db.listings = db.listings.map((l) => ({ ...l, isOwnListing: false }))
    }
    writeDb(db)
    return HttpResponse.json({
      ok: true,
      user: db.user,
      isAdmin: false,
      requires2fa: false,
      needsOnboarding: !db.user.hasCompletedOnboarding,
    })
  }),

  http.post('*/api/auth/2fa/challenge', async ({ request }) => {
    await delay(200)
    const body = (await request.json()) as { code?: string }
    const code = (body.code ?? '').trim().toUpperCase()
    const isValidTotp = /^\d{6}$/.test(code) && code !== '000000'
    const isValidRecovery = DEMO_RECOVERY_CODES.includes(code)
    if (!isValidTotp && !isValidRecovery) {
      return HttpResponse.json(
        { error: 'Invalid authenticator or recovery code. Check your app and try again.' },
        { status: 400 },
      )
    }
    const db = readDb()
    db.isAuthenticated = true
    writeDb(db)
    return HttpResponse.json({
      ok: true,
      user: db.user,
      isAdmin: Boolean(db.user.isAdmin),
      needsOnboarding: !db.user.hasCompletedOnboarding,
    })
  }),

  http.post('*/api/auth/signup', async ({ request }) => {
    await delay(240)
    const body = (await request.json()) as Partial<UserProfile> & { email?: string; name?: string }
    if (!body.email || !body.name) {
      return HttpResponse.json({ error: 'Full name and email are required.' }, { status: 400 })
    }
    const db = readDb()
    db.isAuthenticated = true
    db.user = {
      name: body.name.trim(),
      email: body.email.trim(),
      phone: body.phone?.trim() || '',
      location: body.currency === 'NGN' ? 'Lagos, Nigeria' : '',
      avatarUrl: undefined,
      persona: body.persona && body.persona !== 'admin' ? body.persona : 'buyer',
      isAdmin: false,
      accountStatus: 'active',
      currency: body.currency ?? 'USD',
      hasCompletedOnboarding: false,
      subscription: { plan: 'free', status: 'active' },
      verifications: { email: false, phone: false, identity: 'unstarted' },
      notifications: structuredClone(SEED_USER.notifications),
      mfaEnabled: false,
    }
    // Brand-new account starts with zero access to any previous user's private records or owned listings
    db.savedIds = []
    db.savedNotes = {}
    db.collections = []
    db.savedSearches = []
    db.tours = []
    db.conversations = []
    db.transactions = []
    db.documents = []
    db.notifications = []
    db.supportTickets = []
    db.listings = db.listings.map((l) => ({ ...l, isOwnListing: false }))
    writeDb(db)
    return HttpResponse.json(
      { ok: true, requiresVerification: true, user: db.user },
      { status: 201 },
    )
  }),

  http.post('*/api/auth/verify-email', async ({ request }) => {
    await delay(240)
    const body = (await request.json()) as { email?: string; code?: string }
    const code = (body.code ?? '').trim()
    if (code === '000000') {
      return HttpResponse.json(
        { error: 'This verification code has expired. Request a new code below.', code: 'EXPIRED' },
        { status: 410 },
      )
    }
    if (code !== '482916') {
      return HttpResponse.json(
        { error: 'That code does not match. Check your email and try again.', code: 'INVALID' },
        { status: 400 },
      )
    }
    const db = readDb()
    db.isAuthenticated = true
    db.user = {
      ...db.user,
      verifications: { ...db.user.verifications, email: true },
    }
    writeDb(db)
    return HttpResponse.json({ ok: true, user: db.user })
  }),

  http.post('*/api/auth/resend-verification', async () => {
    await delay(180)
    return HttpResponse.json({ ok: true, expiresInSeconds: 600 })
  }),

  http.post('*/api/auth/resend-code', async () => {
    await delay(180)
    return HttpResponse.json({ ok: true, expiresInSeconds: 600 })
  }),

  http.post('*/api/auth/forgot-password', async ({ request }) => {
    await delay(220)
    const body = (await request.json()) as { email?: string }
    const email = encodeURIComponent(body.email?.trim() || 'maya.lin@example.com')
    return HttpResponse.json({
      ok: true,
      resetPath: `/reset-password?token=hiw-reset-2026&email=${email}`,
    })
  }),

  http.post('*/api/auth/reset-password', async ({ request }) => {
    await delay(220)
    const body = (await request.json()) as { token?: string; password?: string }
    if (!body.token) {
      return HttpResponse.json({ error: 'Missing or expired reset token.' }, { status: 400 })
    }
    if (!body.password || body.password.length < 6) {
      return HttpResponse.json(
        { error: 'Password must be at least 6 characters.' },
        { status: 400 },
      )
    }
    return HttpResponse.json({ ok: true })
  }),

  http.post('*/api/auth/logout', async () => {
    await delay(100)
    const db = readDb()
    db.isAuthenticated = false
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  // Phone SMS OTP verification
  http.post('*/api/auth/phone/send-otp', async ({ request }) => {
    await delay(180)
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const { phone } = (await request.json()) as { phone?: string }
    const cleaned = (phone ?? '').trim()
    if (cleaned.replace(/\D/g, '').length < 7) {
      return HttpResponse.json({ error: 'Enter a valid phone number with country code.' }, { status: 400 })
    }
    return HttpResponse.json({ ok: true, expiresInSeconds: 600 })
  }),

  http.post('*/api/auth/phone/verify-otp', async ({ request }) => {
    await delay(220)
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const { phone, code } = (await request.json()) as { phone?: string; code?: string }
    const cleanedPhone = (phone ?? '').trim()
    const cleanedCode = (code ?? '').trim()
    if (cleanedCode === '000000') {
      return HttpResponse.json({ error: 'Verification code expired. Request a new SMS code.' }, { status: 410 })
    }
    if (cleanedCode !== '482916') {
      return HttpResponse.json({ error: 'Incorrect SMS verification code.' }, { status: 400 })
    }
    db.user = {
      ...db.user,
      phone: cleanedPhone,
      verifications: { ...db.user.verifications, phone: true },
    }
    writeDb(db)
    return HttpResponse.json({ ok: true, user: db.user })
  }),

  // Layer 2 Identity KYC submission (transitions to 'pending' and queues in Admin Console)
  http.post('*/api/kyc/submit', async ({ request }) => {
    await delay(260)
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const body = (await request.json()) as {
      idType: 'nin' | 'passport' | 'drivers_license'
      idNumber: string
      legalName?: string
      fileName: string
    }
    if (!body.idNumber || body.idNumber.trim().length < 5) {
      return HttpResponse.json({ error: 'Enter a valid government ID number.' }, { status: 400 })
    }
    const cleanNum = body.idNumber.trim()
    const masked = `•••• ${cleanNum.slice(-4)}`
    const labelMap = {
      nin: 'NIN',
      passport: 'International Passport',
      drivers_license: 'Driver’s License',
    } as const
    const submission = {
      idType: body.idType,
      idNumberMasked: masked,
      fileName: body.fileName,
      submittedAt: 'Just now',
    }
    db.user = {
      ...db.user,
      name: body.legalName?.trim() || db.user.name,
      verifications: { ...db.user.verifications, identity: 'pending' },
      kycSubmission: submission,
    }
    db.moderationQueue = [
      {
        id: `mod-kyc-${Date.now()}`,
        targetType: 'user',
        targetId: db.user.email,
        title: `Identity KYC — ${db.user.name} (${labelMap[body.idType]} ${masked})`,
        reason: `Submitted ${labelMap[body.idType]} (${body.fileName}) via Layer 2 KYC partner`,
        submittedBy: db.user.name,
        submittedAt: 'Just now',
        status: 'pending',
        publicRecordSummary: `Name match: ${db.user.name} · Document: ${labelMap[body.idType]} (${masked})`,
      },
      ...db.moderationQueue,
    ]
    writeDb(db)
    return HttpResponse.json({ ok: true, user: db.user }, { status: 201 })
  }),

  // 2FA (TOTP) setup, verification & disable
  http.post('*/api/auth/2fa/setup', async () => {
    await delay(140)
    const db = readDb()
    const guard = requireAuth(db)
    if (guard) return guard
    return HttpResponse.json({
      secret: DEMO_MFA_SECRET,
      recoveryCodes: DEMO_RECOVERY_CODES,
    })
  }),

  http.post('*/api/auth/2fa/verify', async ({ request }) => {
    await delay(220)
    const db = readDb()
    const guard = requireAuth(db)
    if (guard) return guard
    const { code } = (await request.json()) as { code?: string }
    const clean = (code ?? '').trim()
    if (!/^\d{6}$/.test(clean) || clean === '000000') {
      return HttpResponse.json(
        { error: 'Invalid code — check your authenticator app and try again.' },
        { status: 400 },
      )
    }
    db.user = { ...db.user, mfaEnabled: true }
    writeDb(db)
    return HttpResponse.json({ ok: true, user: db.user, recoveryCodes: DEMO_RECOVERY_CODES })
  }),

  http.post('*/api/auth/2fa/disable', async () => {
    await delay(160)
    const db = readDb()
    const guard = requireAuth(db)
    if (guard) return guard
    db.user = { ...db.user, mfaEnabled: false }
    writeDb(db)
    return HttpResponse.json({ ok: true, user: db.user })
  }),

  // User profile, compressed avatar upload & account deletion
  http.patch('*/api/user', async ({ request }) => {
    await delay(100)
    const patch = (await request.json()) as Partial<UserProfile>
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    // Enforce server-side protection on immutable/server-owned fields
    const safePatch: Partial<UserProfile> = { ...patch }
    delete safePatch.email
    delete safePatch.isAdmin
    delete safePatch.accountStatus
    delete safePatch.suspensionReason
    if (db.user.verifications.phone && db.user.phone) {
      delete safePatch.phone
    }
    if (db.user.verifications.identity === 'verified') {
      delete safePatch.name
    }
    db.user = { ...db.user, ...safePatch }
    writeDb(db)
    return HttpResponse.json(db.user)
  }),

  http.post('*/api/user/avatar', async ({ request }) => {
    await delay(140)
    const { avatarUrl } = (await request.json()) as { avatarUrl?: string | null }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    db.user = { ...db.user, avatarUrl: avatarUrl || undefined }
    writeDb(db)
    return HttpResponse.json({ ok: true, avatarUrl: db.user.avatarUrl })
  }),

  http.delete('*/api/user', async () => {
    await delay(200)
    const db = readDb()
    const guard = requireAuth(db)
    if (guard) return guard
    db.isAuthenticated = false
    writeDb(db)
    return new HttpResponse(null, { status: 204 })
  }),

  // Saved homes toggle & notes
  http.post('*/api/saved/:listingId/toggle', async ({ params }) => {
    await delay(70)
    const listingId = String(params.listingId)
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const visErr = requireVisibleListing(db, listingId)
    if (visErr) return visErr
    const exists = db.savedIds.includes(listingId)
    db.savedIds = exists
      ? db.savedIds.filter((id) => id !== listingId)
      : [listingId, ...db.savedIds]
    writeDb(db)
    return HttpResponse.json({ saved: !exists, savedIds: db.savedIds })
  }),

  http.patch('*/api/saved/:listingId/note', async ({ params, request }) => {
    await delay(90)
    const listingId = String(params.listingId)
    const { note } = (await request.json()) as { note: string }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const visErr = requireVisibleListing(db, listingId)
    if (visErr) return visErr
    db.savedNotes[listingId] = note
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  // Saved collections
  http.post('*/api/collections', async ({ request }) => {
    await delay(100)
    const { id, name } = (await request.json()) as { id?: string; name: string }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const created = { id: id || `col-${Date.now()}`, name: name.trim(), listingIds: [] as string[] }
    db.collections = [...db.collections, created]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.post('*/api/collections/:id/toggle', async ({ params, request }) => {
    await delay(70)
    const collectionId = String(params.id)
    const { listingId } = (await request.json()) as { listingId: string }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.collections, collectionId, 'Collection')
    if (ownErr) return ownErr
    const visErr = requireVisibleListing(db, listingId)
    if (visErr) return visErr
    db.collections = db.collections.map((c) => {
      if (c.id !== collectionId) return c
      const has = c.listingIds.includes(listingId)
      return {
        ...c,
        listingIds: has
          ? c.listingIds.filter((id) => id !== listingId)
          : [...c.listingIds, listingId],
      }
    })
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  http.delete('*/api/collections/:id', async ({ params }) => {
    await delay(90)
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.collections, String(params.id), 'Collection')
    if (ownErr) return ownErr
    db.collections = db.collections.filter((c) => c.id !== String(params.id))
    writeDb(db)
    return new HttpResponse(null, { status: 204 })
  }),

  // Saved searches
  http.post('*/api/saved-searches', async ({ request }) => {
    await delay(110)
    const payload = (await request.json()) as Omit<SavedSearch, 'id' | 'createdAt'> & { id?: string }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const created: SavedSearch = {
      ...payload,
      id: payload.id || `ss-${Date.now()}`,
      createdAt: 'Just now',
    }
    db.savedSearches = [created, ...db.savedSearches]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.delete('*/api/saved-searches/:id', async ({ params }) => {
    await delay(90)
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.savedSearches, String(params.id), 'Saved search')
    if (ownErr) return ownErr
    db.savedSearches = db.savedSearches.filter((s) => s.id !== String(params.id))
    writeDb(db)
    return new HttpResponse(null, { status: 204 })
  }),

  // Listings CRUD & status (strict consumer + owner-only guards)
  http.post('*/api/listings', async ({ request }) => {
    await delay(160)
    const payload = (await request.json()) as Omit<Listing, 'id' | 'metrics' | 'isOwnListing'> & { id?: string }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const created: Listing = {
      ...payload,
      id: payload.id || `listing-${Date.now()}`,
      isOwnListing: true,
      metrics: { views: 0, saves: 0, inquiries: 0, tours: 0 },
    }
    db.listings = [created, ...db.listings]
    if (created.status === 'pending_review') {
      ensureListingModerationQueued(db, created)
    }
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.patch('*/api/listings/:id', async ({ params, request }) => {
    await delay(140)
    const patch = (await request.json()) as Partial<Listing>
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownerErr = requireListingOwner(db, String(params.id))
    if (ownerErr) return ownerErr
    let updatedListing: Listing | undefined
    db.listings = db.listings.map((l) => {
      if (l.id !== String(params.id)) return l
      updatedListing = { ...l, ...patch, isOwnListing: true }
      return updatedListing
    })
    if (updatedListing && updatedListing.status === 'pending_review') {
      ensureListingModerationQueued(db, updatedListing)
    }
    writeDb(db)
    return HttpResponse.json(updatedListing ?? { ok: true })
  }),

  http.patch('*/api/listings/:id/status', async ({ params, request }) => {
    await delay(110)
    const { status } = (await request.json()) as { status: ListingStatus }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownerErr = requireListingOwner(db, String(params.id))
    if (ownerErr) return ownerErr
    let updatedListing: Listing | undefined
    db.listings = db.listings.map((l) => {
      if (l.id !== String(params.id)) return l
      updatedListing = { ...l, status }
      return updatedListing
    })
    if (updatedListing && status === 'pending_review') {
      ensureListingModerationQueued(db, updatedListing)
    }
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  // Tours
  http.post('*/api/tours', async ({ request }) => {
    await delay(130)
    const payload = (await request.json()) as Omit<TourRequest, 'id' | 'status'> & { id?: string }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const visErr = requireVisibleListing(db, payload.listingId, { forbidOwn: true })
    if (visErr) return visErr
    const created: TourRequest = {
      ...payload,
      id: payload.id || `tour-${Date.now()}`,
      status: 'requested',
    }
    db.tours = [created, ...db.tours]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.patch('*/api/tours/:id', async ({ params, request }) => {
    await delay(100)
    const body = (await request.json()) as {
      status: TourStatus
      notes?: string
      rating?: number
      date?: string
      timeSlot?: string
      type?: TourRequest['type']
    }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.tours, String(params.id), 'Tour')
    if (ownErr) return ownErr
    db.tours = db.tours.map((t) =>
      t.id === String(params.id)
        ? {
            ...t,
            status: body.status,
            date: body.date ?? t.date,
            timeSlot: body.timeSlot ?? t.timeSlot,
            type: body.type ?? t.type,
            postViewingNotes: body.notes ?? t.postViewingNotes,
            postViewingRating: body.rating ?? t.postViewingRating,
          }
        : t,
    )
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  // Conversations & Messages
  http.post('*/api/conversations', async ({ request }) => {
    await delay(110)
    const { id, listingId, initialText } = (await request.json()) as {
      id?: string
      listingId: string
      initialText: string
    }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const visErr = requireVisibleListing(db, listingId)
    if (visErr) return visErr
    const existing = db.conversations.find((c) => c.listingId === listingId)
    if (existing) {
      db.conversations = db.conversations.map((c) =>
        c.id === existing.id
          ? {
              ...c,
              lastActivity: 'Just now',
              messages: [
                ...c.messages,
                {
                  id: `m-${Date.now()}`,
                  sender: 'me',
                  senderName: db.user.name,
                  text: initialText,
                  timestamp: 'Just now',
                  read: true,
                },
              ],
            }
          : c,
      )
      writeDb(db)
      return HttpResponse.json({ id: existing.id, existed: true })
    }
    const listing = db.listings.find((l) => l.id === listingId)
    const created: Conversation = {
      id: id || `conv-${Date.now()}`,
      listingId,
      counterpartyName: listing?.host.name ?? 'Listing Host',
      counterpartyRole: listing?.host.role ?? 'Host',
      unreadCount: 0,
      lastActivity: 'Just now',
      messages: [
        {
          id: `m-${Date.now()}`,
          sender: 'me',
          senderName: db.user.name,
          text: initialText,
          timestamp: 'Just now',
          read: true,
        },
      ],
    }
    db.conversations = [created, ...db.conversations]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.post('*/api/conversations/:id/messages', async ({ params, request }) => {
    await delay(90)
    const { text, attachmentName } = (await request.json()) as {
      text: string
      attachmentName?: string
    }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.conversations, String(params.id), 'Conversation')
    if (ownErr) return ownErr
    db.conversations = db.conversations.map((c) =>
      c.id === String(params.id)
        ? {
            ...c,
            lastActivity: 'Just now',
            unreadCount: 0,
            messages: [
              ...c.messages,
              {
                id: `m-${Date.now()}`,
                sender: 'me',
                senderName: db.user.name,
                text: text || `Shared ${attachmentName}`,
                timestamp: 'Just now',
                read: true,
                attachmentName,
              },
            ],
          }
        : c,
    )
    writeDb(db)
    return HttpResponse.json({ ok: true }, { status: 201 })
  }),

  http.post('*/api/conversations/:id/read', async ({ params }) => {
    await delay(60)
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.conversations, String(params.id), 'Conversation')
    if (ownErr) return ownErr
    db.conversations = db.conversations.map((c) =>
      c.id === String(params.id)
        ? {
            ...c,
            unreadCount: 0,
            messages: c.messages.map((m) => ({ ...m, read: true })),
          }
        : c,
    )
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  http.patch('*/api/conversations/:id/mute', async ({ params, request }) => {
    await delay(60)
    const { muted } = (await request.json()) as { muted: boolean }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.conversations, String(params.id), 'Conversation')
    if (ownErr) return ownErr
    db.conversations = db.conversations.map((c) =>
      c.id === String(params.id) ? { ...c, muted } : c,
    )
    writeDb(db)
    return HttpResponse.json({ ok: true, muted })
  }),

  // Transactions (Offers & Rental Applications — strictly authenticated active consumer only)
  http.get('*/api/transactions/:id', async ({ params }) => {
    await delay(55)
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const found = db.transactions.find((t) => t.id === String(params.id))
    if (!found) {
      return HttpResponse.json({ error: 'Transaction not found' }, { status: 404 })
    }
    return HttpResponse.json(found)
  }),

  http.post('*/api/transactions', async ({ request }) => {
    await delay(150)
    const { id, item, actorAction } = (await request.json()) as {
      id?: string
      item: Omit<TransactionItem, 'id' | 'updatedAt' | 'auditLog'>
      actorAction: string
    }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const visErr = requireVisibleListing(db, item.listingId, { forbidOwn: true })
    if (visErr) return visErr
    const created: TransactionItem = {
      ...item,
      id: id || `${item.kind === 'rental_application' ? 'app' : 'offer'}-${Date.now()}`,
      updatedAt: 'Just now',
      auditLog: [
        {
          id: `aud-${Date.now()}`,
          timestamp: 'Just now',
          actor: db.user.name,
          action: actorAction,
          source: 'platform',
        },
      ],
    }
    db.transactions = [created, ...db.transactions]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.post('*/api/transactions/:id/counter', async ({ params, request }) => {
    await delay(130)
    const body = (await request.json()) as Omit<OfferVersion, 'version' | 'createdAt'> & {
      auditAction?: string
    }
    const { auditAction, ...version } = body
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.transactions, String(params.id), 'Transaction')
    if (ownErr) return ownErr
    db.transactions = db.transactions.map((t) => {
      if (t.id !== String(params.id)) return t
      const nextNum = t.versions.length + 1
      return {
        ...t,
        status: 'countered',
        updatedAt: 'Just now',
        nextAction: `Counter-offer v${nextNum} sent. Awaiting counterparty response.`,
        versions: [...t.versions, { ...version, version: nextNum, createdAt: 'Just now' }],
        auditLog: [
          ...t.auditLog,
          {
            id: `aud-${Date.now()}`,
            timestamp: 'Just now',
            actor: version.createdBy,
            action: auditAction || `Submitted Counter v${nextNum}`,
            source: 'platform',
          },
        ],
      }
    })
    writeDb(db)
    return HttpResponse.json({ ok: true }, { status: 201 })
  }),

  http.patch('*/api/transactions/:id/status', async ({ params, request }) => {
    await delay(120)
    const { status, note } = (await request.json()) as { status: TransactionStatus; note: string }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.transactions, String(params.id), 'Transaction')
    if (ownErr) return ownErr
    db.transactions = db.transactions.map((t) =>
      t.id === String(params.id)
        ? {
            ...t,
            status,
            updatedAt: 'Just now',
            nextAction: note,
            auditLog: [
              ...t.auditLog,
              {
                id: `aud-${Date.now()}`,
                timestamp: 'Just now',
                actor: db.user.name,
                action: note,
                source: 'platform',
              },
            ],
          }
        : t,
    )
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  // Documents & closed-loop E-signature lifecycle
  http.post('*/api/documents', async ({ request }) => {
    await delay(140)
    const payload = (await request.json()) as Omit<DocumentItem, 'id' | 'uploadedAt' | 'version'> & {
      id?: string
    }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    if (payload.transactionId) {
      const txErr = requireOwnedRecord(db.transactions, payload.transactionId, 'Transaction')
      if (txErr) return txErr
    }
    const created: DocumentItem = {
      ...payload,
      id: payload.id || `doc-${Date.now()}`,
      uploadedAt: 'Just now',
      version: 1,
    }
    db.documents = [created, ...db.documents]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.post('*/api/documents/:id/esign', async ({ params }) => {
    await delay(120)
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.documents, String(params.id), 'Document')
    if (ownErr) return ownErr
    db.documents = db.documents.map((d) =>
      d.id === String(params.id) ? { ...d, eSignStatus: 'sent' } : d,
    )
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  http.post('*/api/documents/:id/sign', async ({ params, request }) => {
    await delay(140)
    const { status } = (await request.json()) as { status: ESignStatus }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.documents, String(params.id), 'Document')
    if (ownErr) return ownErr
    db.documents = db.documents.map((d) =>
      d.id === String(params.id)
        ? {
            ...d,
            eSignStatus: status,
            signedAt: status === 'signed' ? 'Just now' : d.signedAt,
            signedBy: status === 'signed' ? db.user.name : d.signedBy,
          }
        : d,
    )
    writeDb(db)
    return HttpResponse.json({ ok: true, status })
  }),

  http.delete('*/api/documents/:id', async ({ params }) => {
    await delay(100)
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.documents, String(params.id), 'Document')
    if (ownErr) return ownErr
    db.documents = db.documents.filter((d) => d.id !== String(params.id))
    writeDb(db)
    return new HttpResponse(null, { status: 204 })
  }),

  // Moderation, Admin Console & Audit Persistence
  http.post('*/api/moderation/flag', async ({ request }) => {
    await delay(130)
    const payload = (await request.json()) as {
      id?: string
      targetType: ModerationItem['targetType']
      targetId: string
      title: string
      reason: string
    }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const created: ModerationItem = {
      id: payload.id || `mod-${Date.now()}`,
      targetType: payload.targetType,
      targetId: payload.targetId,
      title: payload.title,
      reason: payload.reason,
      submittedBy: db.user.name,
      submittedAt: 'Just now',
      status: 'pending',
    }
    db.moderationQueue = [created, ...db.moderationQueue]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.patch('*/api/admin/moderation/:id', async ({ params, request }) => {
    await delay(130)
    const { status, feedback } = (await request.json()) as {
      status: ModerationItem['status']
      feedback?: string
    }
    const db = readDb()
    const adminErr = requireAdmin(db)
    if (adminErr) return adminErr
    const modId = String(params.id)
    const target = db.moderationQueue.find((m) => m.id === modId)
    db.moderationQueue = db.moderationQueue.map((m) =>
      m.id === modId ? { ...m, status } : m,
    )

    if (target?.targetType === 'listing') {
      db.listings = db.listings.map((l) => {
        if (l.id !== target.targetId) return l
        if (status === 'approved') {
          return { ...l, status: 'live', moderationFeedback: undefined }
        }
        if (status === 'changes_requested' || status === 'rejected') {
          return { ...l, status: 'draft', moderationFeedback: feedback }
        }
        return l
      })
    } else if (target?.targetType === 'user') {
      if (db.user.email.toLowerCase() === target.targetId.toLowerCase()) {
        db.user = {
          ...db.user,
          verifications: {
            ...db.user.verifications,
            identity: status === 'approved' ? 'verified' : 'unstarted',
          },
        }
      }
      db.adminUsers = db.adminUsers.map((u) =>
        u.email.toLowerCase() === target.targetId.toLowerCase()
          ? { ...u, verified: status === 'approved' }
          : u,
      )
    }

    if (target) {
      const label =
        status === 'approved'
          ? 'Approved & published item'
          : status === 'changes_requested'
            ? `Requested changes${feedback ? `: ${feedback}` : ''}`
            : `Rejected item${feedback ? `: ${feedback}` : ''}`
      db.adminAuditLog = [
        {
          id: `adm-${Date.now()}`,
          timestamp: 'Just now',
          actor: 'Admin Operator',
          action: label,
          target: target.title,
        },
        ...db.adminAuditLog,
      ]
    }

    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  http.get('*/api/admin/overview', async () => {
    await delay(75)
    const db = readDb()
    const adminErr = requireAdmin(db)
    if (adminErr) return adminErr
    return HttpResponse.json({
      users: db.adminUsers,
      flags: db.adminFlags,
      auditLog: db.adminAuditLog,
    })
  }),

  http.patch('*/api/admin/users/:id', async ({ params, request }) => {
    await delay(110)
    const body = (await request.json()) as {
      verified?: boolean
      status?: 'active' | 'suspended'
      reason?: string
      auditAction: string
    }
    const db = readDb()
    const adminErr = requireAdmin(db)
    if (adminErr) return adminErr
    let targetUser: AdminManagedUser | undefined
    db.adminUsers = db.adminUsers.map((u) => {
      if (u.id !== String(params.id)) return u
      targetUser = {
        ...u,
        verified: body.verified ?? u.verified,
        status: body.status ?? u.status,
      }
      return targetUser
    })
    if (targetUser && targetUser.email.toLowerCase() === db.user.email.toLowerCase()) {
      db.user = {
        ...db.user,
        verifications:
          body.verified !== undefined
            ? {
                ...db.user.verifications,
                identity: body.verified ? 'verified' : 'unstarted',
              }
            : db.user.verifications,
        accountStatus: body.status ?? db.user.accountStatus,
        suspensionReason:
          body.status === 'suspended'
            ? body.reason ||
              'Your account was suspended by Trust & Safety pending review. Contact support to appeal.'
            : body.status === 'active'
              ? undefined
              : db.user.suspensionReason,
      }
    }
    if (targetUser) {
      db.adminAuditLog = [
        {
          id: `adm-${Date.now()}`,
          timestamp: 'Just now',
          actor: 'Admin Operator',
          action: body.auditAction,
          target: `${targetUser.name} (${targetUser.email})`,
        },
        ...db.adminAuditLog,
      ]
    }
    writeDb(db)
    return HttpResponse.json({ ok: true, users: db.adminUsers, auditLog: db.adminAuditLog })
  }),

  http.patch('*/api/admin/flags/:key', async ({ params, request }) => {
    await delay(90)
    const { enabled } = (await request.json()) as { enabled: boolean }
    const db = readDb()
    const adminErr = requireAdmin(db)
    if (adminErr) return adminErr
    const key = String(params.key)
    let targetFlag: AdminFeatureFlag | undefined
    db.adminFlags = db.adminFlags.map((f) => {
      if (f.key !== key) return f
      targetFlag = { ...f, enabled }
      return targetFlag
    })
    if (targetFlag) {
      db.adminAuditLog = [
        {
          id: `adm-${Date.now()}`,
          timestamp: 'Just now',
          actor: 'Admin Operator',
          action: `${enabled ? 'Enabled' : 'Disabled'} feature flag`,
          target: targetFlag.label,
        },
        ...db.adminAuditLog,
      ]
    }
    writeDb(db)
    return HttpResponse.json({ ok: true, flags: db.adminFlags, auditLog: db.adminAuditLog })
  }),

  http.post('*/api/admin/integrations/:id/ping', async ({ params }) => {
    const db = readDb()
    const adminErr = requireAdmin(db)
    if (adminErr) return adminErr
    const latencyMs = Math.floor(65 + Math.random() * 140)
    await delay(latencyMs)
    return HttpResponse.json({
      id: String(params.id),
      status: 'operational',
      latencyMs,
      checkedAt: 'Just now',
    })
  }),

  // Notifications
  http.patch('*/api/notifications/:id/read', async ({ params }) => {
    await delay(50)
    const db = readDb()
    const guard = requireAuth(db)
    if (guard) return guard
    const ownErr = requireOwnedRecord(db.notifications, String(params.id), 'Notification')
    if (ownErr) return ownErr
    db.notifications = db.notifications.map((n) =>
      n.id === String(params.id) ? { ...n, read: true } : n,
    )
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  http.post('*/api/notifications/read-all', async () => {
    await delay(70)
    const db = readDb()
    const guard = requireAuth(db)
    if (guard) return guard
    db.notifications = db.notifications.map((n) => ({ ...n, read: true }))
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  // Billing / subscription
  http.post('*/api/billing/subscribe', async ({ request }) => {
    await delay(260)
    const body = (await request.json()) as {
      plan: 'free' | 'plus'
      billing?: 'monthly' | 'yearly'
      currency?: 'USD' | 'NGN'
      renewsAt?: string
    }
    const db = readDb()
    const guard = requireActiveConsumer(db)
    if (guard) return guard
    const nextDate = new Date()
    if (body.plan === 'plus') {
      if ((body.billing ?? 'yearly') === 'yearly') {
        nextDate.setFullYear(nextDate.getFullYear() + 1)
      } else {
        nextDate.setMonth(nextDate.getMonth() + 1)
      }
    }
    const renewsAt =
      body.plan === 'plus'
        ? body.renewsAt ||
          nextDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : undefined

    db.user = {
      ...db.user,
      currency: body.currency ?? db.user.currency,
      subscription: {
        plan: body.plan,
        billing: body.plan === 'plus' ? (body.billing ?? 'yearly') : undefined,
        status: 'active',
        renewsAt,
        cancelAtPeriodEnd: false,
      },
    }
    writeDb(db)
    return HttpResponse.json({ ok: true, subscription: db.user.subscription, user: db.user })
  }),

  // Support tickets & Contact form
  http.get('*/api/support/tickets', async () => {
    await delay(65)
    const db = readDb()
    const guard = requireAuth(db)
    if (guard) return guard
    return HttpResponse.json({ tickets: db.supportTickets })
  }),

  http.post('*/api/support/tickets', async ({ request }) => {
    await delay(180)
    const db = readDb()
    const guard = requireAuth(db)
    if (guard) return guard
    const body = (await request.json()) as {
      category: string
      subject: string
      message: string
    }
    if (!body.subject?.trim() || !body.message?.trim()) {
      return HttpResponse.json({ error: 'Subject and details are required.' }, { status: 400 })
    }
    const created: SupportTicket = {
      id: `TKT-${Math.floor(1000 + Math.random() * 9000)}`,
      category: body.category,
      subject: body.subject.trim(),
      message: body.message.trim(),
      status: 'open',
      createdAt: 'Just now',
    }
    db.supportTickets = [created, ...db.supportTickets]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.post('*/api/contact', async ({ request }) => {
    await delay(200)
    const body = (await request.json()) as {
      name?: string
      email?: string
      topic?: string
      message?: string
    }
    if (!body.email?.trim() || !body.message?.trim()) {
      return HttpResponse.json({ error: 'Email and message are required.' }, { status: 400 })
    }
    return HttpResponse.json({ ok: true, receivedAt: new Date().toISOString() }, { status: 201 })
  }),
]
