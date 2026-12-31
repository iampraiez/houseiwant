'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { Spinner } from '@/components/ui/spinner'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { useApiQuery, useDebouncedValue } from '@/lib/api/use-query'
import { formatListingPrice } from '@/lib/format'
import { getListingHref, getOfferHref } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import type { ListingMode } from '@/lib/data/types'
import { cn } from '@/lib/utils'

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

interface SearchResultItem {
  id: string
  group: string
  label: string
  subtitle?: string
  meta?: string
  href: string
}

interface FederatedSearchResponse {
  results: SearchResultItem[]
  total: number
  tookMs: number
}

const PAGES: { label: string; hint: string; keywords: string; href: string }[] = [
  { label: 'Dashboard', hint: 'Overview & next actions', keywords: 'home overview', href: '/dashboard' },
  { label: 'Explore Homes (Buy)', hint: 'Search homes for sale with map', keywords: 'search buy purchase map', href: '/search?mode=buy' },
  { label: 'Explore Rentals (Rent)', hint: 'Search apartments & rentals', keywords: 'search rent lease flat', href: '/search?mode=rent' },
  { label: 'Saved Homes', hint: 'Shortlists, collections & comparison', keywords: 'favorites shortlist compare collections', href: '/saved' },
  { label: 'Tours & Viewings', hint: 'Schedule in-person & virtual tours', keywords: 'viewing calendar schedule', href: '/tours' },
  { label: 'Activity & Transactions', hint: 'Vertical milestone timeline & deals', keywords: 'offers applications status timeline', href: '/activity' },
  { label: 'Messages', hint: 'Private property-threaded inbox', keywords: 'chat inbox conversations', href: '/messages' },
  { label: 'Document Centre', hint: 'Disclosures, contracts & e-sign', keywords: 'files pdf upload esign', href: '/documents' },
  { label: 'My Listings', hint: 'Seller & landlord workspace', keywords: 'sell landlord manage', href: '/my-listings' },
  { label: 'Create a New Listing', hint: '5-step listing & walkthrough video wizard', keywords: 'post list property publish', href: '/my-listings/new' },
  { label: 'Account & Settings', hint: 'Profile, currency, 2FA & privacy', keywords: 'settings profile currency naira usd 2fa', href: '/account' },
  { label: 'Upgrade to Plus', hint: 'Manage subscription & checkout', keywords: 'billing plan pricing checkout pay', href: '/checkout' },
  { label: 'Help Centre', hint: 'Guides & support tickets', keywords: 'support faq ticket help', href: '/help' },
  { label: 'Admin Console', hint: 'Traffic, moderation, users & config', keywords: 'backoffice moderation admin analytics', href: '/admin' },
]

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter()
  const { user, listings, savedIdSet, conversations, transactions } = useHouseIWant()

  const currency = user.currency ?? 'USD'
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const trimmed = query.trim()
  const q = trimmed.toLowerCase()
  const debouncedQ = useDebouncedValue(trimmed, 200)

  // Federated server-indexed search (debounced + AbortController-cancelled + SWR cached)
  const searchEndpoint = debouncedQ
    ? `/api/search?q=${encodeURIComponent(debouncedQ)}&limit=5`
    : null

  const { data: remoteData, isFetching } = useApiQuery<FederatedSearchResponse>(searchEndpoint, {
    enabled: open && Boolean(debouncedQ),
    staleTimeMs: 30_000,
    keepPreviousData: true,
    invalidationPrefix: '/api/search',
  })

  const results = useMemo<SearchResultItem[]>(() => {
    const items: SearchResultItem[] = []

    // Empty-query state: instant zero-network, role-aware shortcuts
    if (!q) {
      if (user.isAdmin) {
        items.push(
          {
            id: 'admin-console',
            group: 'Operations',
            label: 'Admin Console',
            subtitle: 'Traffic, moderation queue, users & feature flags',
            href: '/admin',
          },
          {
            id: 'admin-help',
            group: 'Operations',
            label: 'Help Centre',
            subtitle: 'Knowledge base & support tickets',
            href: '/help',
          },
        )
        return items
      }

      const activeCounter = transactions.find((tx) => tx.status === 'countered')
      if (activeCounter) {
        const l = listings.find((x) => x.id === activeCounter.listingId)
        items.push({
          id: `attn-${activeCounter.id}`,
          group: 'Jump back in',
          label: l?.address ?? activeCounter.counterpartyName,
          subtitle: activeCounter.nextAction,
          meta: 'Counter-offer',
          href: getOfferHref(activeCounter.id),
        })
      }

      const unreadConv = conversations.find((c) => c.unreadCount > 0)
      if (unreadConv) {
        const l = listings.find((x) => x.id === unreadConv.listingId)
        items.push({
          id: `unread-${unreadConv.id}`,
          group: 'Jump back in',
          label: `Reply to ${unreadConv.counterpartyName}`,
          subtitle: l?.address ?? unreadConv.counterpartyRole,
          meta: `${unreadConv.unreadCount} unread`,
          href: `/messages?conversationId=${encodeURIComponent(unreadConv.id)}`,
        })
      }

      listings
        .filter((l) => savedIdSet.has(l.id))
        .slice(0, 2)
        .forEach((l) => {
          items.push({
            id: `saved-${l.id}`,
            group: 'Saved homes',
            label: l.address,
            subtitle: `${l.neighborhood}, ${l.city}`,
            meta: formatListingPrice(l.price, l.mode, currency, l.currency),
            href: getListingHref(l.id, { status: l.status }),
          })
        })

      const quickHrefs =
        user.persona === 'seller'
          ? ['/my-listings/new', '/my-listings', '/messages', '/account']
          : [
              user.persona === 'renter' ? '/search?mode=rent' : '/search?mode=buy',
              '/tours',
              '/activity',
              '/saved',
            ]

      quickHrefs.forEach((href) => {
        const p = PAGES.find((x) => x.href === href)
        if (p) {
          items.push({
            id: `quick-${p.href}`,
            group: 'Quick jump',
            label: p.label,
            subtitle: p.hint,
            href: p.href,
          })
        }
      })

      return items
    }

    // 1. Server-indexed federated results (properties, offers, tours, messages, docs, moderation)
    const serverHits = remoteData?.results ?? []
    serverHits.forEach((hit) => {
      let formattedMeta = hit.meta
      if (hit.group === 'Properties' && hit.meta && hit.meta.includes('|')) {
        const [rawPrice, rawMode, rawCur] = hit.meta.split('|')
        const priceNum = Number(rawPrice)
        if (!Number.isNaN(priceNum) && (rawMode === 'buy' || rawMode === 'rent')) {
          formattedMeta = formatListingPrice(
            priceNum,
            rawMode as ListingMode,
            currency,
            rawCur === 'NGN' ? 'NGN' : 'USD',
          )
        }
      }
      items.push({ ...hit, meta: formattedMeta })
    })

    // 2. Instant static navigation pages (strictly gated by user.isAdmin)
    PAGES.filter((p) => {
      if (user.isAdmin) {
        return (
          (p.href === '/admin' || p.href === '/help') &&
          (p.label.toLowerCase().includes(q) ||
            p.hint.toLowerCase().includes(q) ||
            p.keywords.includes(q))
        )
      }
      return (
        p.href !== '/admin' &&
        (p.label.toLowerCase().includes(q) ||
          p.hint.toLowerCase().includes(q) ||
          p.keywords.includes(q))
      )
    })
      .slice(0, 5)
      .forEach((p) => {
        items.push({
          id: `page-${p.href}`,
          group: 'Pages',
          label: p.label,
          subtitle: p.hint,
          href: p.href,
        })
      })

    // 3. Direct Explore search fallback (consumer sessions)
    if (!user.isAdmin) {
      items.push({
        id: 'explore-fallback',
        group: 'Explore',
        label: `Search Explore for “${trimmed}”`,
        subtitle: 'Open full map & filters for this query',
        href: `/search?q=${encodeURIComponent(trimmed)}`,
      })
    }

    return items
  }, [
    q,
    trimmed,
    user.isAdmin,
    user.persona,
    listings,
    savedIdSet,
    transactions,
    conversations,
    remoteData,
    currency,
  ])

  useEffect(() => {
    setActiveIndex(0)
  }, [q, open])

  useEffect(() => {
    if (!open) {
      setQuery('')
      setActiveIndex(0)
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((i) => (results.length ? (i + 1) % results.length : 0))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) =>
          results.length ? (i - 1 + results.length) % results.length : 0,
        )
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault()
        haptic.tap()
        onClose()
        router.push(results[activeIndex].href)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, results, activeIndex, router])

  // Group results while preserving flat keyboard index
  const grouped = useMemo(() => {
    const groups: { name: string; items: (SearchResultItem & { flatIndex: number })[] }[] = []
    results.forEach((item, idx) => {
      let grp = groups.find((g) => g.name === item.group)
      if (!grp) {
        grp = { name: item.group, items: [] }
        groups.push(grp)
      }
      grp.items.push({ ...item, flatIndex: idx })
    })
    return groups
  }, [results])

  const go = (href: string) => {
    haptic.tap()
    onClose()
    router.push(href)
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[11vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Global search"
        >
          <motion.button
            type="button"
            aria-label="Close global search"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-foreground/25 backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-3xl border border-black/[0.08] bg-white shadow-[0_30px_80px_-24px_rgba(16,40,70,0.35)]"
          >
            <div className="flex items-center gap-3 border-b border-border px-5 py-4">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0 text-muted-foreground"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4-4" />
              </svg>
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  user.isAdmin
                    ? 'Search moderation queue, listings, or help...'
                    : 'Search homes, offers, tours, messages, docs, or pages...'
                }
                className="w-full bg-transparent text-base text-foreground placeholder:text-xs placeholder:text-muted-foreground focus:outline-none sm:text-sm sm:placeholder:text-sm"
              />
              {isFetching && Boolean(q) && (
                <Spinner className="h-3.5 w-3.5 shrink-0 text-[#1f74d1]" />
              )}
              <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                ESC
              </kbd>
            </div>

            <div className="thin-scroll max-h-[60vh] overflow-y-auto p-3">
              {grouped.map((grp) => (
                <div key={grp.name} className="mb-3 last:mb-0">
                  <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    {grp.name}
                  </p>
                  {grp.items.map((item) => {
                    const active = item.flatIndex === activeIndex
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(item.flatIndex)}
                        onClick={() => go(item.href)}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors',
                          active ? 'bg-[#EAF4FF]/80 text-[#0c2d4d]' : 'hover:bg-[#EAF4FF]/45',
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {item.label}
                          </p>
                          {item.subtitle && (
                            <p className="truncate text-xs text-muted-foreground">
                              {item.subtitle}
                            </p>
                          )}
                        </div>
                        {item.meta && (
                          <span className="shrink-0 text-xs font-medium capitalize text-[#1f74d1] tabular-nums">
                            {item.meta}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>

            <div className="hidden items-center justify-between border-t border-black/[0.06] bg-[#fafaf8] px-5 py-2.5 text-[11px] text-muted-foreground sm:flex">
              <span>Use ↑↓ to navigate · ↵ to open</span>
              <span>⌘K anytime</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
