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
import type {
  DocumentItem,
  Listing,
  ListingStatus,
  ModerationItem,
  OfferVersion,
  SavedSearch,
  TourRequest,
  TourStatus,
  TransactionItem,
  TransactionStatus,
  UserProfile,
} from '@/lib/data/types'

export interface MockDatabase {
  user: UserProfile
  listings: Listing[]
  savedIds: string[]
  savedNotes: Record<string, string>
  collections: typeof SEED_COLLECTIONS
  savedSearches: SavedSearch[]
  tours: TourRequest[]
  conversations: typeof SEED_CONVERSATIONS
  transactions: TransactionItem[]
  documents: DocumentItem[]
  notifications: typeof SEED_NOTIFICATIONS
  moderationQueue: ModerationItem[]
}

const DB_STORAGE_KEY = 'houseiwant-msw-db-v1'

const DEFAULT_DB: MockDatabase = {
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
}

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

export const handlers = [
  // Reverse geocoding (Layer 2 mapping). The real backend should expose the same contract.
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

  // Bootstrap full client workspace state
  http.get('*/api/bootstrap', async () => {
    await delay(120)
    return HttpResponse.json(readDb())
  }),

  // Auth endpoints (simulated backend)
  http.post('*/api/auth/login', async ({ request }) => {
    await delay(260)
    const body = (await request.json()) as { email?: string }
    const db = readDb()
    const cleanEmail = (body.email ?? '').trim().toLowerCase()
    const isAdminAccount = cleanEmail === 'admin@houseiwant.com'

    if (isAdminAccount) {
      db.user = {
        ...db.user,
        name: 'Admin Operator',
        email: 'admin@houseiwant.com',
        persona: 'admin',
        isAdmin: true,
        hasCompletedOnboarding: true,
        verifications: { email: true, phone: true, identity: 'verified' },
      }
      writeDb(db)
      return HttpResponse.json({
        ok: true,
        user: db.user,
        isAdmin: true,
        needsOnboarding: false,
      })
    }

    const isNewEmail = Boolean(cleanEmail) && cleanEmail !== db.user.email.toLowerCase()
    if (body.email) {
      db.user = {
        ...db.user,
        name: db.user.isAdmin ? 'Maya Lin' : db.user.name,
        email: body.email.trim(),
        persona: db.user.persona === 'admin' ? 'buyer' : db.user.persona,
        isAdmin: false,
        hasCompletedOnboarding: isNewEmail ? false : (db.user.hasCompletedOnboarding ?? true),
      }
      writeDb(db)
    }
    return HttpResponse.json({
      ok: true,
      user: db.user,
      isAdmin: false,
      needsOnboarding: !db.user.hasCompletedOnboarding,
    })
  }),

  http.post('*/api/auth/signup', async ({ request }) => {
    await delay(280)
    const body = (await request.json()) as Partial<UserProfile>
    const db = readDb()
    db.user = {
      ...db.user,
      ...body,
      hasCompletedOnboarding: false,
      verifications: { ...db.user.verifications, email: false },
    }
    writeDb(db)
    return HttpResponse.json(
      { ok: true, requiresVerification: true, demoCode: '482916', user: db.user },
      { status: 201 },
    )
  }),

  http.post('*/api/auth/verify-email', async ({ request }) => {
    await delay(300)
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
    db.user = {
      ...db.user,
      verifications: { ...db.user.verifications, email: true },
    }
    writeDb(db)
    return HttpResponse.json({ ok: true, user: db.user })
  }),

  http.post('*/api/auth/resend-code', async () => {
    await delay(220)
    return HttpResponse.json({ ok: true, demoCode: '482916', expiresInSeconds: 600 })
  }),

  http.post('*/api/auth/forgot-password', async ({ request }) => {
    await delay(260)
    const body = (await request.json()) as { email?: string }
    const email = encodeURIComponent(body.email?.trim() || 'maya.lin@example.com')
    return HttpResponse.json({
      ok: true,
      resetPath: `/reset-password?token=hiw-reset-2026&email=${email}`,
    })
  }),

  http.post('*/api/auth/reset-password', async ({ request }) => {
    await delay(260)
    const body = (await request.json()) as { token?: string; password?: string }
    if (!body.password || body.password.length < 6) {
      return HttpResponse.json(
        { error: 'Password must be at least 6 characters.' },
        { status: 400 },
      )
    }
    return HttpResponse.json({ ok: true })
  }),

  // User profile & persona
  http.patch('/api/user', async ({ request }) => {
    await delay(120)
    const patch = (await request.json()) as Partial<UserProfile>
    const db = readDb()
    db.user = { ...db.user, ...patch }
    writeDb(db)
    return HttpResponse.json(db.user)
  }),

  // Saved homes toggle & notes
  http.post('/api/saved/:listingId/toggle', async ({ params }) => {
    await delay(80)
    const listingId = String(params.listingId)
    const db = readDb()
    const exists = db.savedIds.includes(listingId)
    db.savedIds = exists
      ? db.savedIds.filter((id) => id !== listingId)
      : [listingId, ...db.savedIds]
    writeDb(db)
    return HttpResponse.json({ saved: !exists, savedIds: db.savedIds })
  }),

  http.patch('/api/saved/:listingId/note', async ({ params, request }) => {
    await delay(100)
    const listingId = String(params.listingId)
    const { note } = (await request.json()) as { note: string }
    const db = readDb()
    db.savedNotes[listingId] = note
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  // Saved collections
  http.post('/api/collections', async ({ request }) => {
    await delay(120)
    const { name } = (await request.json()) as { name: string }
    const db = readDb()
    const created = { id: `col-${Date.now()}`, name: name.trim(), listingIds: [] as string[] }
    db.collections = [...db.collections, created]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.post('/api/collections/:id/toggle', async ({ params, request }) => {
    await delay(80)
    const collectionId = String(params.id)
    const { listingId } = (await request.json()) as { listingId: string }
    const db = readDb()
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

  http.delete('/api/collections/:id', async ({ params }) => {
    await delay(100)
    const db = readDb()
    db.collections = db.collections.filter((c) => c.id !== String(params.id))
    writeDb(db)
    return new HttpResponse(null, { status: 204 })
  }),

  // Saved searches
  http.post('/api/saved-searches', async ({ request }) => {
    await delay(140)
    const payload = (await request.json()) as Omit<SavedSearch, 'id' | 'createdAt'>
    const db = readDb()
    const created: SavedSearch = { ...payload, id: `ss-${Date.now()}`, createdAt: 'Just now' }
    db.savedSearches = [created, ...db.savedSearches]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.delete('/api/saved-searches/:id', async ({ params }) => {
    await delay(100)
    const db = readDb()
    db.savedSearches = db.savedSearches.filter((s) => s.id !== String(params.id))
    writeDb(db)
    return new HttpResponse(null, { status: 204 })
  }),

  // Listings CRUD & status
  http.post('/api/listings', async ({ request }) => {
    await delay(200)
    const payload = (await request.json()) as Omit<Listing, 'id' | 'metrics' | 'isOwnListing'>
    const db = readDb()
    const created: Listing = {
      ...payload,
      id: `listing-${Date.now()}`,
      isOwnListing: true,
      metrics: { views: 0, saves: 0, inquiries: 0, tours: 0 },
    }
    db.listings = [created, ...db.listings]
    if (created.status === 'pending_review') {
      db.moderationQueue = [
        {
          id: `mod-${Date.now()}`,
          targetType: 'listing',
          targetId: created.id,
          title: `${created.title} — ${created.address}`,
          reason: 'New listing submitted for quality & public-record review',
          submittedBy: db.user.name,
          submittedAt: 'Just now',
          status: 'pending',
          publicRecordSummary: 'Queued for automated municipal parcel cross-check.',
        },
        ...db.moderationQueue,
      ]
    }
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.patch('/api/listings/:id/status', async ({ params, request }) => {
    await delay(120)
    const { status } = (await request.json()) as { status: ListingStatus }
    const db = readDb()
    db.listings = db.listings.map((l) => (l.id === String(params.id) ? { ...l, status } : l))
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  // Tours
  http.post('/api/tours', async ({ request }) => {
    await delay(160)
    const payload = (await request.json()) as Omit<TourRequest, 'id' | 'status'>
    const db = readDb()
    const created: TourRequest = { ...payload, id: `tour-${Date.now()}`, status: 'requested' }
    db.tours = [created, ...db.tours]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.patch('/api/tours/:id', async ({ params, request }) => {
    await delay(120)
    const body = (await request.json()) as {
      status: TourStatus
      notes?: string
      rating?: number
      date?: string
      timeSlot?: string
      type?: TourRequest['type']
    }
    const db = readDb()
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

  // Messages
  http.post('/api/conversations/:id/messages', async ({ params, request }) => {
    await delay(100)
    const { text, attachmentName } = (await request.json()) as {
      text: string
      attachmentName?: string
    }
    const db = readDb()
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
                text,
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

  // Transactions (Offers & Rental Applications)
  http.post('/api/transactions', async ({ request }) => {
    await delay(180)
    const { item, actorAction } = (await request.json()) as {
      item: Omit<TransactionItem, 'id' | 'updatedAt' | 'auditLog'>
      actorAction: string
    }
    const db = readDb()
    const created: TransactionItem = {
      ...item,
      id: `${item.kind === 'rental_application' ? 'app' : 'offer'}-${Date.now()}`,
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

  http.post('/api/transactions/:id/counter', async ({ params, request }) => {
    await delay(150)
    const version = (await request.json()) as Omit<OfferVersion, 'version' | 'createdAt'>
    const db = readDb()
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
            action: `Submitted Counter v${nextNum} ($${version.amount.toLocaleString()})`,
            source: 'platform',
          },
        ],
      }
    })
    writeDb(db)
    return HttpResponse.json({ ok: true }, { status: 201 })
  }),

  http.patch('/api/transactions/:id/status', async ({ params, request }) => {
    await delay(140)
    const { status, note } = (await request.json()) as { status: TransactionStatus; note: string }
    const db = readDb()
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

  // Documents
  http.post('/api/documents', async ({ request }) => {
    await delay(150)
    const payload = (await request.json()) as Omit<DocumentItem, 'id' | 'uploadedAt' | 'version'>
    const db = readDb()
    const created: DocumentItem = {
      ...payload,
      id: `doc-${Date.now()}`,
      uploadedAt: 'Just now',
      version: 1,
    }
    db.documents = [created, ...db.documents]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  http.post('/api/documents/:id/esign', async ({ params }) => {
    await delay(140)
    const db = readDb()
    db.documents = db.documents.map((d) =>
      d.id === String(params.id) ? { ...d, eSignStatus: 'sent' } : d,
    )
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  http.delete('/api/documents/:id', async ({ params }) => {
    await delay(120)
    const db = readDb()
    db.documents = db.documents.filter((d) => d.id !== String(params.id))
    writeDb(db)
    return new HttpResponse(null, { status: 204 })
  }),

  // Moderation & flagging
  http.post('/api/moderation/flag', async ({ request }) => {
    await delay(150)
    const payload = (await request.json()) as {
      targetType: ModerationItem['targetType']
      targetId: string
      title: string
      reason: string
    }
    const db = readDb()
    const created: ModerationItem = {
      ...payload,
      id: `mod-${Date.now()}`,
      submittedBy: db.user.name,
      submittedAt: 'Just now',
      status: 'pending',
    }
    db.moderationQueue = [created, ...db.moderationQueue]
    writeDb(db)
    return HttpResponse.json(created, { status: 201 })
  }),

  // Notifications
  http.post('/api/notifications/read-all', async () => {
    await delay(80)
    const db = readDb()
    db.notifications = db.notifications.map((n) => ({ ...n, read: true }))
    writeDb(db)
    return HttpResponse.json({ ok: true })
  }),

  // Billing / subscription
  http.post('/api/billing/subscribe', async ({ request }) => {
    await delay(320)
    const body = (await request.json()) as {
      plan: 'free' | 'plus'
      billing?: 'monthly' | 'yearly'
      currency?: 'USD' | 'NGN'
    }
    const db = readDb()
    db.user = {
      ...db.user,
      currency: body.currency ?? db.user.currency,
      subscription: {
        plan: body.plan,
        billing: body.plan === 'plus' ? (body.billing ?? 'yearly') : undefined,
        status: 'active',
      },
    }
    writeDb(db)
    return HttpResponse.json({ ok: true, subscription: db.user.subscription })
  }),

  // Admin Layer 2 integration live ping / sync
  http.post('/api/admin/integrations/:id/ping', async ({ params }) => {
    const latencyMs = Math.floor(65 + Math.random() * 140)
    await delay(latencyMs)
    return HttpResponse.json({
      id: String(params.id),
      status: 'operational',
      latencyMs,
      checkedAt: 'Just now',
    })
  }),

  // Support tickets
  http.post('/api/support/tickets', async ({ request }) => {
    await delay(220)
    const body = (await request.json()) as {
      category: string
      subject: string
      message: string
    }
    return HttpResponse.json(
      {
        id: `TKT-${Math.floor(1000 + Math.random() * 9000)}`,
        category: body.category,
        subject: body.subject,
        message: body.message,
        status: 'open',
        createdAt: 'Just now',
      },
      { status: 201 },
    )
  }),
]
