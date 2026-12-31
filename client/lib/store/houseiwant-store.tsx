'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { ApiError, IS_API_MOCKING, apiFetch, clearApiCache } from '@/lib/api/client'
import { useMswStatus } from '@/components/providers/msw-provider'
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
import { formatListingPrice } from '@/lib/format'
import { getOfferHref } from '@/lib/routes'
import type {
  Conversation,
  DocumentItem,
  ESignStatus,
  Listing,
  ListingStatus,
  ModerationItem,
  NotificationItem,
  OfferVersion,
  PersonaRole,
  SavedCollection,
  SavedSearch,
  TourRequest,
  TourStatus,
  TransactionItem,
  TransactionStatus,
  UserProfile,
} from '@/lib/data/types'

interface StoreState {
  isAuthenticated: boolean
  user: UserProfile
  listings: Listing[]
  savedIds: string[]
  savedNotes: Record<string, string>
  collections: SavedCollection[]
  savedSearches: SavedSearch[]
  tours: TourRequest[]
  conversations: Conversation[]
  transactions: TransactionItem[]
  documents: DocumentItem[]
  notifications: NotificationItem[]
  moderationQueue: ModerationItem[]
}

interface StoreContextValue extends StoreState {
  hydrated: boolean
  savedIdSet: ReadonlySet<string>
  applyAuthSession: (user: UserProfile) => Promise<void>
  logout: () => Promise<void>
  deleteAccount: () => Promise<void>
  setPersona: (persona: PersonaRole) => void
  updateUser: (patch: Partial<UserProfile>) => void
  uploadAvatar: (avatarUrl: string | null) => Promise<void>
  toggleSaveListing: (listingId: string) => void
  updateSavedNote: (listingId: string, note: string) => void
  createCollection: (name: string) => void
  deleteCollection: (collectionId: string) => void
  toggleListingInCollection: (collectionId: string, listingId: string) => void
  addSavedSearch: (search: Omit<SavedSearch, 'id' | 'createdAt'>) => void
  deleteSavedSearch: (id: string) => void
  addTourRequest: (tour: Omit<TourRequest, 'id' | 'status'>) => void
  updateTourStatus: (id: string, status: TourStatus, notes?: string, rating?: number) => void
  rescheduleTour: (id: string, date: string, timeSlot: string, type: TourRequest['type']) => void
  sendMessage: (conversationId: string, text: string, attachmentName?: string) => void
  markConversationRead: (conversationId: string) => void
  toggleMuteConversation: (conversationId: string) => void
  startConversation: (listingId: string, initialText: string) => string
  submitTransaction: (
    item: Omit<TransactionItem, 'id' | 'updatedAt' | 'auditLog'>,
    actorAction: string,
  ) => string
  addCounterVersion: (
    transactionId: string,
    version: Omit<OfferVersion, 'version' | 'createdAt'>,
    auditAction?: string,
  ) => void
  updateTransactionStatus: (transactionId: string, status: TransactionStatus, note: string) => void
  addDocument: (doc: Omit<DocumentItem, 'id' | 'uploadedAt' | 'version'>) => void
  requestESignature: (docId: string) => void
  signDocument: (docId: string, status: ESignStatus) => void
  deleteDocument: (docId: string) => void
  createListing: (listing: Omit<Listing, 'id' | 'metrics' | 'isOwnListing'>) => string
  updateListing: (listingId: string, patch: Partial<Listing>) => void
  updateListingStatus: (listingId: string, status: ListingStatus) => void
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  flagContent: (
    targetType: ModerationItem['targetType'],
    targetId: string,
    title: string,
    reason: string,
  ) => void
  moderateItem: (moderationId: string, status: ModerationItem['status'], feedback?: string) => void
}

const STORAGE_KEY = 'houseiwant-app-state-v1'

const GUEST_USER: UserProfile = {
  name: '',
  email: '',
  phone: '',
  location: '',
  persona: 'buyer',
  isAdmin: false,
  currency: 'USD',
  hasCompletedOnboarding: false,
  subscription: { plan: 'free', status: 'active' },
  verifications: { email: false, phone: false, identity: 'unstarted' },
  notifications: structuredClone(SEED_USER.notifications),
  mfaEnabled: false,
}

const MOCK_INITIAL_STATE: StoreState = {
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
}

const PROD_INITIAL_STATE: StoreState = {
  isAuthenticated: false,
  user: GUEST_USER,
  listings: [],
  savedIds: [],
  savedNotes: {},
  collections: [],
  savedSearches: [],
  tours: [],
  conversations: [],
  transactions: [],
  documents: [],
  notifications: [],
  moderationQueue: [],
}

function makeEntityId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`
  }
  return `${prefix}-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`
}

const StoreContext = createContext<StoreContextValue | null>(null)

export function HouseIWantProvider({ children }: { children: ReactNode }) {
  const mswStatus = useMswStatus()
  const [state, setState] = useState<StoreState>(
    IS_API_MOCKING ? MOCK_INITIAL_STATE : PROD_INITIAL_STATE,
  )
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    if (mswStatus === 'pending') return
    let active = true
    async function hydrate() {
      if (mswStatus === 'ready' || mswStatus === 'disabled') {
        try {
          const remote = await apiFetch<Partial<StoreState>>('/api/bootstrap', {
            bypassCache: true,
          })
          if (active && remote) {
            setState((prev) => ({
              ...prev,
              ...remote,
              isAuthenticated: remote.isAuthenticated ?? true,
            }))
            setHydrated(true)
            return
          }
        } catch (err) {
          if (err instanceof ApiError && err.status === 401) {
            if (active) {
              setState((prev) => ({
                ...(IS_API_MOCKING ? prev : PROD_INITIAL_STATE),
                isAuthenticated: false,
              }))
              setHydrated(true)
            }
            return
          }
          // In production mode, never leak seed user if bootstrap fails
          if (!IS_API_MOCKING) {
            if (active) {
              setState(PROD_INITIAL_STATE)
              setHydrated(true)
            }
            return
          }
        }
      }

      if (IS_API_MOCKING) {
        try {
          const raw = window.localStorage.getItem(STORAGE_KEY)
          if (active && raw) {
            const parsed = JSON.parse(raw) as Partial<StoreState>
            setState((prev) => ({ ...prev, ...parsed }))
          }
        } catch {
          // Ignore storage read errors
        }
      }
      if (active) setHydrated(true)
    }
    void hydrate()
    return () => {
      active = false
    }
  }, [mswStatus])

  useEffect(() => {
    if (!hydrated || !IS_API_MOCKING) return
    const timer = window.setTimeout(() => {
      const write = () => {
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
        } catch {
          // Ignore storage quota errors
        }
      }
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(write, { timeout: 600 })
      } else {
        write()
      }
    }, 180)
    return () => window.clearTimeout(timer)
  }, [state, hydrated])

  const savedIdSet = useMemo(() => new Set(state.savedIds), [state.savedIds])

  const applyAuthSession = useCallback(async (user: UserProfile) => {
    clearApiCache()
    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      user,
    }))
    try {
      const remote = await apiFetch<Partial<StoreState>>('/api/bootstrap', { bypassCache: true })
      if (remote) {
        setState((prev) => ({
          ...prev,
          ...remote,
          isAuthenticated: true,
          user: remote.user ?? user,
        }))
      }
    } catch {
      // Keep authenticated user object from auth response
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // Always complete client-side sign-out even if offline
    }
    clearApiCache()
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
    setState((prev) => ({
      ...(IS_API_MOCKING ? prev : PROD_INITIAL_STATE),
      isAuthenticated: false,
      user: IS_API_MOCKING ? { ...prev.user, isAdmin: false } : GUEST_USER,
    }))
  }, [])

  const deleteAccount = useCallback(async () => {
    await apiFetch('/api/user', { method: 'DELETE' })
    clearApiCache()
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
    setState({
      ...(IS_API_MOCKING ? MOCK_INITIAL_STATE : PROD_INITIAL_STATE),
      isAuthenticated: false,
      user: GUEST_USER,
    })
  }, [])

  const setPersona = useCallback((persona: PersonaRole) => {
    setState((prev) => ({ ...prev, user: { ...prev.user, persona } }))
    void apiFetch('/api/user', { method: 'PATCH', body: JSON.stringify({ persona }) }).catch(() => {})
  }, [])

  const updateUser = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({ ...prev, user: { ...prev.user, ...patch } }))
    void apiFetch('/api/user', { method: 'PATCH', body: JSON.stringify(patch) }).catch(() => {})
  }, [])

  const uploadAvatar = useCallback(async (avatarUrl: string | null) => {
    setState((prev) => ({ ...prev, user: { ...prev.user, avatarUrl: avatarUrl || undefined } }))
    await apiFetch('/api/user/avatar', {
      method: 'POST',
      body: JSON.stringify({ avatarUrl }),
    })
  }, [])

  const toggleSaveListing = useCallback((listingId: string) => {
    setState((prev) => {
      const exists = prev.savedIds.includes(listingId)
      const savedIds = exists
        ? prev.savedIds.filter((id) => id !== listingId)
        : [listingId, ...prev.savedIds]
      return { ...prev, savedIds }
    })
    void apiFetch(`/api/saved/${listingId}/toggle`, { method: 'POST' }).catch(() => {})
  }, [])

  const updateSavedNote = useCallback((listingId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      savedNotes: { ...prev.savedNotes, [listingId]: note },
    }))
    void apiFetch(`/api/saved/${listingId}/note`, {
      method: 'PATCH',
      body: JSON.stringify({ note }),
    }).catch(() => {})
  }, [])

  const createCollection = useCallback((name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    const id = makeEntityId('col')
    setState((prev) => ({
      ...prev,
      collections: [...prev.collections, { id, name: trimmed, listingIds: [] }],
    }))
    void apiFetch<{ id?: string }>('/api/collections', {
      method: 'POST',
      body: JSON.stringify({ id, name: trimmed }),
    })
      .then((res) => {
        if (res?.id && res.id !== id) {
          setState((prev) => ({
            ...prev,
            collections: prev.collections.map((c) => (c.id === id ? { ...c, id: res.id! } : c)),
          }))
        }
      })
      .catch(() => {})
  }, [])

  const deleteCollection = useCallback((collectionId: string) => {
    setState((prev) => ({
      ...prev,
      collections: prev.collections.filter((c) => c.id !== collectionId),
    }))
    void apiFetch(`/api/collections/${collectionId}`, { method: 'DELETE' }).catch(() => {})
  }, [])

  const toggleListingInCollection = useCallback((collectionId: string, listingId: string) => {
    setState((prev) => ({
      ...prev,
      collections: prev.collections.map((c) => {
        if (c.id !== collectionId) return c
        const has = c.listingIds.includes(listingId)
        return {
          ...c,
          listingIds: has
            ? c.listingIds.filter((id) => id !== listingId)
            : [...c.listingIds, listingId],
        }
      }),
    }))
    void apiFetch(`/api/collections/${collectionId}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ listingId }),
    }).catch(() => {})
  }, [])

  const addSavedSearch = useCallback((search: Omit<SavedSearch, 'id' | 'createdAt'>) => {
    const id = makeEntityId('ss')
    setState((prev) => ({
      ...prev,
      savedSearches: [{ ...search, id, createdAt: 'Just now' }, ...prev.savedSearches],
    }))
    void apiFetch<SavedSearch>('/api/saved-searches', {
      method: 'POST',
      body: JSON.stringify({ ...search, id }),
    })
      .then((res) => {
        if (res?.id && res.id !== id) {
          setState((prev) => ({
            ...prev,
            savedSearches: prev.savedSearches.map((s) => (s.id === id ? { ...s, id: res.id } : s)),
          }))
        }
      })
      .catch(() => {})
  }, [])

  const deleteSavedSearch = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      savedSearches: prev.savedSearches.filter((s) => s.id !== id),
    }))
    void apiFetch(`/api/saved-searches/${id}`, { method: 'DELETE' }).catch(() => {})
  }, [])

  const addTourRequest = useCallback((tour: Omit<TourRequest, 'id' | 'status'>) => {
    const id = makeEntityId('tour')
    setState((prev) => {
      const listing = prev.listings.find((l) => l.id === tour.listingId)
      const newTour: TourRequest = {
        ...tour,
        id,
        status: 'requested',
      }
      const notification: NotificationItem = {
        id: makeEntityId('not'),
        category: 'tour',
        title: `Tour requested for ${listing?.address ?? 'property'}`,
        body: `${tour.type === 'virtual' ? 'Virtual' : 'In-person'} viewing requested for ${tour.date} at ${tour.timeSlot}.`,
        timestamp: 'Just now',
        read: false,
        href: '/tours',
      }
      return {
        ...prev,
        tours: [newTour, ...prev.tours],
        notifications: [notification, ...prev.notifications],
      }
    })
    void apiFetch<TourRequest>('/api/tours', {
      method: 'POST',
      body: JSON.stringify({ ...tour, id }),
    })
      .then((res) => {
        if (res?.id && res.id !== id) {
          setState((prev) => ({
            ...prev,
            tours: prev.tours.map((t) => (t.id === id ? { ...t, id: res.id } : t)),
          }))
        }
      })
      .catch(() => {})
  }, [])

  const updateTourStatus = useCallback(
    (id: string, status: TourStatus, notes?: string, rating?: number) => {
      setState((prev) => ({
        ...prev,
        tours: prev.tours.map((t) =>
          t.id === id
            ? {
                ...t,
                status,
                postViewingNotes: notes ?? t.postViewingNotes,
                postViewingRating: rating ?? t.postViewingRating,
              }
            : t,
        ),
      }))
      void apiFetch(`/api/tours/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, notes, rating }),
      }).catch(() => {})
    },
    [],
  )

  const rescheduleTour = useCallback(
    (id: string, date: string, timeSlot: string, type: TourRequest['type']) => {
      setState((prev) => ({
        ...prev,
        tours: prev.tours.map((t) =>
          t.id === id
            ? {
                ...t,
                date,
                timeSlot,
                type,
                status: 'requested',
              }
            : t,
        ),
      }))
      void apiFetch(`/api/tours/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'requested', date, timeSlot, type }),
      }).catch(() => {})
    },
    [],
  )

  const sendMessage = useCallback(
    (conversationId: string, text: string, attachmentName?: string) => {
      const trimmed = text.trim()
      if (!trimmed && !attachmentName) return
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) => {
          if (c.id !== conversationId) return c
          return {
            ...c,
            lastActivity: 'Just now',
            unreadCount: 0,
            messages: [
              ...c.messages,
              {
                id: makeEntityId('m'),
                sender: 'me',
                senderName: prev.user.name,
                text: trimmed || `Shared ${attachmentName}`,
                timestamp: 'Just now',
                read: true,
                attachmentName,
              },
            ],
          }
        }),
      }))
      void apiFetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text: trimmed, attachmentName }),
      }).catch(() => {})
    },
    [],
  )

  const markConversationRead = useCallback((conversationId: string) => {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              unreadCount: 0,
              messages: c.messages.map((m) => ({ ...m, read: true })),
            }
          : c,
      ),
    }))
    void apiFetch(`/api/conversations/${conversationId}/read`, { method: 'POST' }).catch(() => {})
  }, [])

  const toggleMuteConversation = useCallback((conversationId: string) => {
    let nextMuted = false
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) => {
        if (c.id !== conversationId) return c
        nextMuted = !c.muted
        return { ...c, muted: nextMuted }
      }),
    }))
    void apiFetch(`/api/conversations/${conversationId}/mute`, {
      method: 'PATCH',
      body: JSON.stringify({ muted: nextMuted }),
    }).catch(() => {})
  }, [])

  const startConversation = useCallback((listingId: string, initialText: string) => {
    let targetId = makeEntityId('conv')
    setState((prev) => {
      const existing = prev.conversations.find((c) => c.listingId === listingId)
      if (existing) {
        targetId = existing.id
        return {
          ...prev,
          conversations: prev.conversations.map((c) =>
            c.id === existing.id
              ? {
                  ...c,
                  lastActivity: 'Just now',
                  messages: [
                    ...c.messages,
                    {
                      id: makeEntityId('m'),
                      sender: 'me',
                      senderName: prev.user.name,
                      text: initialText,
                      timestamp: 'Just now',
                      read: true,
                    },
                  ],
                }
              : c,
          ),
        }
      }
      const listing = prev.listings.find((l) => l.id === listingId)
      const conv: Conversation = {
        id: targetId,
        listingId,
        counterpartyName: listing?.host.name ?? 'Listing Host',
        counterpartyRole: listing?.host.role ?? 'Host',
        unreadCount: 0,
        lastActivity: 'Just now',
        messages: [
          {
            id: makeEntityId('m'),
            sender: 'me',
            senderName: prev.user.name,
            text: initialText,
            timestamp: 'Just now',
            read: true,
          },
        ],
      }
      return { ...prev, conversations: [conv, ...prev.conversations] }
    })
    void apiFetch<{ id?: string }>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ id: targetId, listingId, initialText }),
    }).catch(() => {})
    return targetId
  }, [])

  const submitTransaction = useCallback(
    (item: Omit<TransactionItem, 'id' | 'updatedAt' | 'auditLog'>, actorAction: string) => {
      const id = makeEntityId(item.kind === 'rental_application' ? 'app' : 'offer')
      setState((prev) => {
        const created: TransactionItem = {
          ...item,
          id,
          updatedAt: 'Just now',
          auditLog: [
            {
              id: makeEntityId('aud'),
              timestamp: 'Just now',
              actor: prev.user.name,
              action: actorAction,
              source: 'platform',
            },
          ],
        }
        const listing = prev.listings.find((l) => l.id === item.listingId)
        const notification: NotificationItem = {
          id: makeEntityId('not'),
          category: 'offer',
          title:
            item.kind === 'rental_application'
              ? `Rental application sent for ${listing?.address ?? 'property'}`
              : `Offer submitted for ${listing?.address ?? 'property'}`,
          body: actorAction,
          timestamp: 'Just now',
          read: false,
          href: getOfferHref(id),
        }
        return {
          ...prev,
          transactions: [created, ...prev.transactions],
          notifications: [notification, ...prev.notifications],
        }
      })
      void apiFetch<TransactionItem>('/api/transactions', {
        method: 'POST',
        body: JSON.stringify({ id, item, actorAction }),
      })
        .then((res) => {
          if (res?.id && res.id !== id) {
            setState((prev) => ({
              ...prev,
              transactions: prev.transactions.map((t) => (t.id === id ? { ...t, id: res.id } : t)),
            }))
          }
        })
        .catch(() => {})
      return id
    },
    [],
  )

  const addCounterVersion = useCallback(
    (
      transactionId: string,
      version: Omit<OfferVersion, 'version' | 'createdAt'>,
      customAuditAction?: string,
    ) => {
      let computedAudit = customAuditAction
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => {
          if (t.id !== transactionId) return t
          const nextNum = t.versions.length + 1
          const listing = prev.listings.find((l) => l.id === t.listingId)
          const formatted = formatListingPrice(
            version.amount,
            listing?.mode ?? (t.kind === 'rental_application' ? 'rent' : 'buy'),
            prev.user.currency ?? 'USD',
          )
          computedAudit = customAuditAction || `Submitted Counter v${nextNum} (${formatted})`
          return {
            ...t,
            status: 'countered',
            updatedAt: 'Just now',
            nextAction: `Counter-offer v${nextNum} sent. Awaiting counterparty response.`,
            versions: [...t.versions, { ...version, version: nextNum, createdAt: 'Just now' }],
            auditLog: [
              ...t.auditLog,
              {
                id: makeEntityId('aud'),
                timestamp: 'Just now',
                actor: version.createdBy,
                action: computedAudit,
                source: 'platform',
              },
            ],
          }
        }),
      }))
      void apiFetch(`/api/transactions/${transactionId}/counter`, {
        method: 'POST',
        body: JSON.stringify({ ...version, auditAction: computedAudit }),
      }).catch(() => {})
    },
    [],
  )

  const updateTransactionStatus = useCallback(
    (transactionId: string, status: TransactionStatus, note: string) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => {
          if (t.id !== transactionId) return t
          return {
            ...t,
            status,
            updatedAt: 'Just now',
            nextAction: note,
            auditLog: [
              ...t.auditLog,
              {
                id: makeEntityId('aud'),
                timestamp: 'Just now',
                actor: prev.user.name,
                action: note,
                source: 'platform',
              },
            ],
          }
        }),
      }))
      void apiFetch(`/api/transactions/${transactionId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, note }),
      }).catch(() => {})
    },
    [],
  )

  const addDocument = useCallback((doc: Omit<DocumentItem, 'id' | 'uploadedAt' | 'version'>) => {
    const id = makeEntityId('doc')
    setState((prev) => ({
      ...prev,
      documents: [{ ...doc, id, uploadedAt: 'Just now', version: 1 }, ...prev.documents],
    }))
    void apiFetch<DocumentItem>('/api/documents', {
      method: 'POST',
      body: JSON.stringify({ ...doc, id }),
    })
      .then((res) => {
        if (res?.id && res.id !== id) {
          setState((prev) => ({
            ...prev,
            documents: prev.documents.map((d) => (d.id === id ? { ...d, id: res.id } : d)),
          }))
        }
      })
      .catch(() => {})
  }, [])

  const requestESignature = useCallback((docId: string) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) => (d.id === docId ? { ...d, eSignStatus: 'sent' } : d)),
    }))
    void apiFetch(`/api/documents/${docId}/esign`, { method: 'POST' }).catch(() => {})
  }, [])

  const signDocument = useCallback((docId: string, status: ESignStatus) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === docId
          ? {
              ...d,
              eSignStatus: status,
              signedAt: status === 'signed' ? 'Just now' : d.signedAt,
              signedBy: status === 'signed' ? prev.user.name : d.signedBy,
            }
          : d,
      ),
    }))
    void apiFetch(`/api/documents/${docId}/sign`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }).catch(() => {})
  }, [])

  const deleteDocument = useCallback((docId: string) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== docId),
    }))
    void apiFetch(`/api/documents/${docId}`, { method: 'DELETE' }).catch(() => {})
  }, [])

  const createListing = useCallback((listing: Omit<Listing, 'id' | 'metrics' | 'isOwnListing'>) => {
    const id = makeEntityId('listing')
    setState((prev) => {
      const created: Listing = {
        ...listing,
        id,
        isOwnListing: true,
        metrics: { views: 0, saves: 0, inquiries: 0, tours: 0 },
      }
      const modItem: ModerationItem | null =
        listing.status === 'pending_review'
          ? {
              id: makeEntityId('mod'),
              targetType: 'listing',
              targetId: id,
              title: `${listing.title} — ${listing.address}`,
              reason: 'New listing submitted for standard quality & public-record review',
              submittedBy: prev.user.name,
              submittedAt: 'Just now',
              status: 'pending',
              publicRecordSummary: 'Queued for automated municipal parcel cross-check.',
            }
          : null
      return {
        ...prev,
        listings: [created, ...prev.listings],
        moderationQueue: modItem ? [modItem, ...prev.moderationQueue] : prev.moderationQueue,
      }
    })
    void apiFetch<Listing>('/api/listings', {
      method: 'POST',
      body: JSON.stringify({ ...listing, id }),
    }).catch(() => {})
    return id
  }, [])

  const updateListing = useCallback((listingId: string, patch: Partial<Listing>) => {
    setState((prev) => {
      let updatedTarget: Listing | undefined
      const listings = prev.listings.map((l) => {
        if (l.id !== listingId) return l
        updatedTarget = { ...l, ...patch }
        return updatedTarget
      })
      let moderationQueue = prev.moderationQueue
      if (
        updatedTarget &&
        updatedTarget.status === 'pending_review' &&
        !moderationQueue.some(
          (m) => m.targetType === 'listing' && m.targetId === listingId && m.status === 'pending',
        )
      ) {
        moderationQueue = [
          {
            id: makeEntityId('mod'),
            targetType: 'listing',
            targetId: listingId,
            title: `${updatedTarget.title} — ${updatedTarget.address}`,
            reason: 'Updated listing resubmitted for quality & public-record review',
            submittedBy: prev.user.name,
            submittedAt: 'Just now',
            status: 'pending',
            publicRecordSummary: 'Queued for automated municipal parcel cross-check.',
          },
          ...moderationQueue,
        ]
      }
      return { ...prev, listings, moderationQueue }
    })
    void apiFetch(`/api/listings/${listingId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }).catch(() => {})
  }, [])

  const updateListingStatus = useCallback((listingId: string, status: ListingStatus) => {
    setState((prev) => {
      let updatedTarget: Listing | undefined
      const listings = prev.listings.map((l) => {
        if (l.id !== listingId) return l
        updatedTarget = { ...l, status }
        return updatedTarget
      })
      let moderationQueue = prev.moderationQueue
      if (
        updatedTarget &&
        status === 'pending_review' &&
        !moderationQueue.some(
          (m) => m.targetType === 'listing' && m.targetId === listingId && m.status === 'pending',
        )
      ) {
        moderationQueue = [
          {
            id: makeEntityId('mod'),
            targetType: 'listing',
            targetId: listingId,
            title: `${updatedTarget.title} — ${updatedTarget.address}`,
            reason: 'Draft listing submitted for quality & public-record review',
            submittedBy: prev.user.name,
            submittedAt: 'Just now',
            status: 'pending',
            publicRecordSummary: 'Queued for automated municipal parcel cross-check.',
          },
          ...moderationQueue,
        ]
      }
      return { ...prev, listings, moderationQueue }
    })
    void apiFetch(`/api/listings/${listingId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }).catch(() => {})
  }, [])

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }))
    void apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' }).catch(() => {})
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }))
    void apiFetch('/api/notifications/read-all', { method: 'POST' }).catch(() => {})
  }, [])

  const flagContent = useCallback(
    (
      targetType: ModerationItem['targetType'],
      targetId: string,
      title: string,
      reason: string,
    ) => {
      const id = makeEntityId('mod')
      setState((prev) => ({
        ...prev,
        moderationQueue: [
          {
            id,
            targetType,
            targetId,
            title,
            reason,
            submittedBy: prev.user.name,
            submittedAt: 'Just now',
            status: 'pending',
          },
          ...prev.moderationQueue,
        ],
      }))
      void apiFetch('/api/moderation/flag', {
        method: 'POST',
        body: JSON.stringify({ id, targetType, targetId, title, reason }),
      }).catch(() => {})
    },
    [],
  )

  const moderateItem = useCallback(
    (moderationId: string, status: ModerationItem['status'], feedback?: string) => {
      setState((prev) => {
        const target = prev.moderationQueue.find((m) => m.id === moderationId)
        return {
          ...prev,
          moderationQueue: prev.moderationQueue.map((m) =>
            m.id === moderationId ? { ...m, status } : m,
          ),
          listings:
            target?.targetType === 'listing'
              ? prev.listings.map((l) => {
                  if (l.id !== target.targetId) return l
                  if (status === 'approved') {
                    return { ...l, status: 'live', moderationFeedback: undefined }
                  }
                  if (status === 'changes_requested' || status === 'rejected') {
                    return { ...l, status: 'draft', moderationFeedback: feedback }
                  }
                  return l
                })
              : prev.listings,
          user:
            target?.targetType === 'user' &&
            prev.user.email.toLowerCase() === target.targetId.toLowerCase()
              ? {
                  ...prev.user,
                  verifications: {
                    ...prev.user.verifications,
                    identity: status === 'approved' ? 'verified' : 'unstarted',
                  },
                }
              : prev.user,
        }
      })
      void apiFetch(`/api/admin/moderation/${moderationId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, feedback }),
      }).catch(() => {})
    },
    [],
  )

  const value = useMemo<StoreContextValue>(
    () => ({
      ...state,
      hydrated,
      savedIdSet,
      applyAuthSession,
      logout,
      deleteAccount,
      setPersona,
      updateUser,
      uploadAvatar,
      toggleSaveListing,
      updateSavedNote,
      createCollection,
      deleteCollection,
      toggleListingInCollection,
      addSavedSearch,
      deleteSavedSearch,
      addTourRequest,
      updateTourStatus,
      rescheduleTour,
      sendMessage,
      markConversationRead,
      toggleMuteConversation,
      startConversation,
      submitTransaction,
      addCounterVersion,
      updateTransactionStatus,
      addDocument,
      requestESignature,
      signDocument,
      deleteDocument,
      createListing,
      updateListing,
      updateListingStatus,
      markNotificationRead,
      markAllNotificationsRead,
      flagContent,
      moderateItem,
    }),
    [
      state,
      hydrated,
      savedIdSet,
      applyAuthSession,
      logout,
      deleteAccount,
      setPersona,
      updateUser,
      uploadAvatar,
      toggleSaveListing,
      updateSavedNote,
      createCollection,
      deleteCollection,
      toggleListingInCollection,
      addSavedSearch,
      deleteSavedSearch,
      addTourRequest,
      updateTourStatus,
      rescheduleTour,
      sendMessage,
      markConversationRead,
      toggleMuteConversation,
      startConversation,
      submitTransaction,
      addCounterVersion,
      updateTransactionStatus,
      addDocument,
      requestESignature,
      signDocument,
      deleteDocument,
      createListing,
      updateListing,
      updateListingStatus,
      markNotificationRead,
      markAllNotificationsRead,
      flagContent,
      moderateItem,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useHouseIWant() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useHouseIWant must be used within HouseIWantProvider')
  return ctx
}
