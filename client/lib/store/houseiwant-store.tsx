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
import { apiFetch } from '@/lib/api/client'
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
import type {
  Conversation,
  DocumentItem,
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
  setPersona: (persona: PersonaRole) => void
  updateUser: (patch: Partial<UserProfile>) => void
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
  startConversation: (listingId: string, initialText: string) => string
  submitTransaction: (
    item: Omit<TransactionItem, 'id' | 'updatedAt' | 'auditLog'>,
    actorAction: string,
  ) => string
  addCounterVersion: (transactionId: string, version: Omit<OfferVersion, 'version' | 'createdAt'>) => void
  updateTransactionStatus: (transactionId: string, status: TransactionStatus, note: string) => void
  addDocument: (doc: Omit<DocumentItem, 'id' | 'uploadedAt' | 'version'>) => void
  requestESignature: (docId: string) => void
  deleteDocument: (docId: string) => void
  createListing: (listing: Omit<Listing, 'id' | 'metrics' | 'isOwnListing'>) => string
  updateListing: (listingId: string, patch: Partial<Listing>) => void
  updateListingStatus: (listingId: string, status: ListingStatus) => void
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  flagContent: (targetType: ModerationItem['targetType'], targetId: string, title: string, reason: string) => void
  moderateItem: (moderationId: string, status: ModerationItem['status'], feedback?: string) => void
}

const STORAGE_KEY = 'houseiwant-app-state-v1'

const INITIAL_STATE: StoreState = {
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

const StoreContext = createContext<StoreContextValue | null>(null)

export function HouseIWantProvider({ children }: { children: ReactNode }) {
  const mswStatus = useMswStatus()
  const [state, setState] = useState<StoreState>(INITIAL_STATE)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    if (mswStatus === 'pending') return
    let active = true
    async function hydrate() {
      // Only call `/api/bootstrap` when MSW is actively intercepting or real backend mode is enabled.
      if (mswStatus === 'ready' || mswStatus === 'disabled') {
        try {
          const remote = await apiFetch<Partial<StoreState>>('/api/bootstrap')
          if (active && remote) {
            setState((prev) => ({ ...prev, ...remote }))
            setHydrated(true)
            return
          }
        } catch {
          // Fall back cleanly to localStorage / seed
        }
      }
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (active && raw) {
          const parsed = JSON.parse(raw) as Partial<StoreState>
          setState((prev) => ({ ...prev, ...parsed }))
        }
      } catch {
        // Ignore storage read errors
      }
      if (active) setHydrated(true)
    }
    hydrate()
    return () => {
      active = false
    }
  }, [mswStatus])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore storage quota errors.
    }
  }, [state, hydrated])

  const setPersona = useCallback((persona: PersonaRole) => {
    setState((prev) => ({ ...prev, user: { ...prev.user, persona } }))
    void apiFetch('/api/user', { method: 'PATCH', body: JSON.stringify({ persona }) }).catch(() => {})
  }, [])

  const updateUser = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({ ...prev, user: { ...prev.user, ...patch } }))
    void apiFetch('/api/user', { method: 'PATCH', body: JSON.stringify(patch) }).catch(() => {})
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
    setState((prev) => ({
      ...prev,
      collections: [
        ...prev.collections,
        { id: `col-${Date.now()}`, name: trimmed, listingIds: [] },
      ],
    }))
    void apiFetch('/api/collections', {
      method: 'POST',
      body: JSON.stringify({ name: trimmed }),
    }).catch(() => {})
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
    setState((prev) => ({
      ...prev,
      savedSearches: [
        { ...search, id: `ss-${Date.now()}`, createdAt: 'Just now' },
        ...prev.savedSearches,
      ],
    }))
    void apiFetch('/api/saved-searches', {
      method: 'POST',
      body: JSON.stringify(search),
    }).catch(() => {})
  }, [])

  const deleteSavedSearch = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      savedSearches: prev.savedSearches.filter((s) => s.id !== id),
    }))
    void apiFetch(`/api/saved-searches/${id}`, { method: 'DELETE' }).catch(() => {})
  }, [])

  const addTourRequest = useCallback((tour: Omit<TourRequest, 'id' | 'status'>) => {
    setState((prev) => {
      const listing = prev.listings.find((l) => l.id === tour.listingId)
      const newTour: TourRequest = {
        ...tour,
        id: `tour-${Date.now()}`,
        status: 'requested',
      }
      const notification: NotificationItem = {
        id: `not-${Date.now()}`,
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
    void apiFetch('/api/tours', {
      method: 'POST',
      body: JSON.stringify(tour),
    }).catch(() => {})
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
                id: `m-${Date.now()}`,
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
  }, [])

  const startConversation = useCallback((listingId: string, initialText: string) => {
    let createdId = `conv-${Date.now()}`
    setState((prev) => {
      const existing = prev.conversations.find((c) => c.listingId === listingId)
      if (existing) {
        createdId = existing.id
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
                      id: `m-${Date.now()}`,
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
        id: createdId,
        listingId,
        counterpartyName: listing?.host.name ?? 'Listing Host',
        counterpartyRole: listing?.host.role ?? 'Host',
        unreadCount: 0,
        lastActivity: 'Just now',
        messages: [
          {
            id: `m-${Date.now()}`,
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
    return createdId
  }, [])

  const submitTransaction = useCallback(
    (item: Omit<TransactionItem, 'id' | 'updatedAt' | 'auditLog'>, actorAction: string) => {
      const id = `${item.kind === 'rental_application' ? 'app' : 'offer'}-${Date.now()}`
      setState((prev) => {
        const created: TransactionItem = {
          ...item,
          id,
          updatedAt: 'Just now',
          auditLog: [
            {
              id: `aud-${Date.now()}`,
              timestamp: 'Just now',
              actor: prev.user.name,
              action: actorAction,
              source: 'platform',
            },
          ],
        }
        const listing = prev.listings.find((l) => l.id === item.listingId)
        const notification: NotificationItem = {
          id: `not-${Date.now()}`,
          category: 'offer',
          title:
            item.kind === 'rental_application'
              ? `Rental application sent for ${listing?.address ?? 'property'}`
              : `Offer submitted for ${listing?.address ?? 'property'}`,
          body: actorAction,
          timestamp: 'Just now',
          read: false,
          href: `/activity?highlight=${id}`,
        }
        return {
          ...prev,
          transactions: [created, ...prev.transactions],
          notifications: [notification, ...prev.notifications],
        }
      })
      void apiFetch('/api/transactions', {
        method: 'POST',
        body: JSON.stringify({ item, actorAction }),
      }).catch(() => {})
      return id
    },
    [],
  )

  const addCounterVersion = useCallback(
    (transactionId: string, version: Omit<OfferVersion, 'version' | 'createdAt'>) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => {
          if (t.id !== transactionId) return t
          const nextNum = t.versions.length + 1
          return {
            ...t,
            status: 'countered',
            updatedAt: 'Just now',
            nextAction: `Counter-offer v${nextNum} sent. Awaiting counterparty response.`,
            versions: [
              ...t.versions,
              { ...version, version: nextNum, createdAt: 'Just now' },
            ],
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
        }),
      }))
      void apiFetch(`/api/transactions/${transactionId}/counter`, {
        method: 'POST',
        body: JSON.stringify(version),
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
                id: `aud-${Date.now()}`,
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
    setState((prev) => ({
      ...prev,
      documents: [
        { ...doc, id: `doc-${Date.now()}`, uploadedAt: 'Just now', version: 1 },
        ...prev.documents,
      ],
    }))
    void apiFetch('/api/documents', {
      method: 'POST',
      body: JSON.stringify(doc),
    }).catch(() => {})
  }, [])

  const requestESignature = useCallback((docId: string) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === docId ? { ...d, eSignStatus: 'sent' } : d,
      ),
    }))
    void apiFetch(`/api/documents/${docId}/esign`, { method: 'POST' }).catch(() => {})
  }, [])

  const deleteDocument = useCallback((docId: string) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== docId),
    }))
    void apiFetch(`/api/documents/${docId}`, { method: 'DELETE' }).catch(() => {})
  }, [])

  const createListing = useCallback((listing: Omit<Listing, 'id' | 'metrics' | 'isOwnListing'>) => {
    const id = `listing-${Date.now()}`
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
              id: `mod-${Date.now()}`,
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
    void apiFetch('/api/listings', {
      method: 'POST',
      body: JSON.stringify(listing),
    }).catch(() => {})
    return id
  }, [])

  const updateListing = useCallback((listingId: string, patch: Partial<Listing>) => {
    setState((prev) => ({
      ...prev,
      listings: prev.listings.map((l) => (l.id === listingId ? { ...l, ...patch } : l)),
    }))
  }, [])

  const updateListingStatus = useCallback((listingId: string, status: ListingStatus) => {
    setState((prev) => ({
      ...prev,
      listings: prev.listings.map((l) => (l.id === listingId ? { ...l, status } : l)),
    }))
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
      setState((prev) => ({
        ...prev,
        moderationQueue: [
          {
            id: `mod-${Date.now()}`,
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
        body: JSON.stringify({ targetType, targetId, title, reason }),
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
        }
      })
    },
    [],
  )

  const value = useMemo<StoreContextValue>(
    () => ({
      ...state,
      setPersona,
      updateUser,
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
      startConversation,
      submitTransaction,
      addCounterVersion,
      updateTransactionStatus,
      addDocument,
      requestESignature,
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
      setPersona,
      updateUser,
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
      startConversation,
      submitTransaction,
      addCounterVersion,
      updateTransactionStatus,
      addDocument,
      requestESignature,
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
