'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { motion } from 'motion/react'
import { ConfirmModal } from '@/components/ui/confirm-modal'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PlusInlinePrompt } from '@/components/ui/plus-inline-prompt'
import { UnsavedChangesGuard } from '@/components/ui/unsaved-changes-guard'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { countActiveOwnListings, getPlanLimits } from '@/lib/entitlements'
import { formatListingPrice } from '@/lib/format'
import { getListingHref } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import type { Listing, ListingStatus } from '@/lib/data/types'
import { cn } from '@/lib/utils'

const STATUS_META: Record<ListingStatus, { label: string; dot: string; badge: string }> = {
  draft: {
    label: 'Draft',
    dot: 'bg-black/30',
    badge: 'bg-black/[0.05] text-foreground/75',
  },
  pending_review: {
    label: 'Pending review',
    dot: 'bg-amber-400',
    badge: 'bg-amber-50 text-amber-800',
  },
  live: {
    label: 'Live',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700',
  },
  under_offer: {
    label: 'Under offer',
    dot: 'bg-[#62B2FE]',
    badge: 'bg-[#EAF4FF] text-[#1f74d1]',
  },
  sold: {
    label: 'Sold',
    dot: 'bg-foreground/45',
    badge: 'bg-black/[0.06] text-foreground/80',
  },
  rented: {
    label: 'Rented',
    dot: 'bg-foreground/45',
    badge: 'bg-black/[0.06] text-foreground/80',
  },
  expired: {
    label: 'Expired',
    dot: 'bg-red-400',
    badge: 'bg-red-50 text-[#d9435f]',
  },
}

type StatusTab = 'all' | 'live' | 'pending_review' | 'draft' | 'under_offer' | 'closed'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const WINDOWS = ['Morning (9am–12pm)', 'Afternoon (12pm–4pm)', 'Evening (4pm–7pm)']
const SPRING = { type: 'spring' as const, stiffness: 460, damping: 28 }

export default function MyListingsPage() {
  const { user, listings, updateUser, updateListingStatus } = useHouseIWant()
  const currency = user.currency ?? 'USD'
  const limits = getPlanLimits(user)
  const activeOwnCount = useMemo(() => countActiveOwnListings(listings), [listings])
  const [plusPrompt, setPlusPrompt] = useState<{ title: string; description: string } | null>(null)

  const persistedAvail = useMemo(() => {
    const raw = user.showingAvailability
    const parsedWindows = raw?.window
      ? raw.window.split(' | ').filter(Boolean)
      : ['Morning (9am–12pm)', 'Afternoon (12pm–4pm)']
    return {
      days: raw?.days ?? ['Wed', 'Thu', 'Sat', 'Sun'],
      windows: parsedWindows,
      allowDirect: raw?.autoConfirmVerified ?? true,
    }
  }, [user.showingAvailability])

  const [tab, setTab] = useState<StatusTab>('all')
  const [savedAvail, setSavedAvail] = useState(persistedAvail)
  const [availDays, setAvailDays] = useState<string[]>(persistedAvail.days)
  const [availWindows, setAvailWindows] = useState<string[]>(persistedAvail.windows)
  const [allowDirectInspection, setAllowDirectInspection] = useState(persistedAvail.allowDirect)

  useEffect(() => {
    setSavedAvail(persistedAvail)
    setAvailDays(persistedAvail.days)
    setAvailWindows(persistedAvail.windows)
    setAllowDirectInspection(persistedAvail.allowDirect)
  }, [persistedAvail])
  const [pendingConfirm, setPendingConfirm] = useState<null | {
    title: string
    description: string
    confirmLabel: string
    tone: 'default' | 'destructive'
    action: () => void
  }>(null)

  const isAvailDirty = useMemo(() => {
    if (allowDirectInspection !== savedAvail.allowDirect) return true
    if (availDays.length !== savedAvail.days.length) return true
    if (availWindows.length !== savedAvail.windows.length) return true
    if (availDays.some((d) => !savedAvail.days.includes(d))) return true
    if (availWindows.some((w) => !savedAvail.windows.includes(w))) return true
    return false
  }, [availDays, availWindows, allowDirectInspection, savedAvail])

  const handleSaveAvailability = () => {
    haptic.success()
    const next = {
      days: [...availDays],
      windows: [...availWindows],
      allowDirect: allowDirectInspection,
    }
    setSavedAvail(next)
    updateUser({
      showingAvailability: {
        days: next.days,
        window: next.windows.join(' | '),
        autoConfirmVerified: next.allowDirect,
      },
    })
  }

  const ownListings = useMemo(() => listings.filter((l) => l.isOwnListing), [listings])

  const filtered = useMemo(() => {
    if (tab === 'all') return ownListings
    if (tab === 'closed') {
      return ownListings.filter(
        (l) => l.status === 'sold' || l.status === 'rented' || l.status === 'expired',
      )
    }
    return ownListings.filter((l) => l.status === tab)
  }, [ownListings, tab])

  const totals = useMemo(() => {
    return ownListings.reduce(
      (acc, l) => {
        if (l.status === 'live') acc.live += 1
        acc.views += l.metrics.views
        acc.saves += l.metrics.saves
        acc.leads += l.metrics.inquiries + l.metrics.tours
        return acc
      },
      { live: 0, views: 0, saves: 0, leads: 0 },
    )
  }, [ownListings])

  const tabCounts = useMemo(
    () => ({
      all: ownListings.length,
      live: ownListings.filter((l) => l.status === 'live').length,
      pending_review: ownListings.filter((l) => l.status === 'pending_review').length,
      draft: ownListings.filter((l) => l.status === 'draft').length,
      under_offer: ownListings.filter((l) => l.status === 'under_offer').length,
      closed: ownListings.filter(
        (l) => l.status === 'sold' || l.status === 'rented' || l.status === 'expired',
      ).length,
    }),
    [ownListings],
  )

  const toggleDay = (d: string) => {
    haptic.tap()
    setAvailDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]))
  }

  const toggleWindow = (w: string) => {
    haptic.tap()
    setAvailWindows((prev) => (prev.includes(w) ? prev.filter((x) => x !== w) : [...prev, w]))
  }

  const handleMarkClosed = (listing: Listing) => {
    const nextStatus: ListingStatus = listing.mode === 'rent' ? 'rented' : 'sold'
    haptic.tap()
    setPendingConfirm({
      title: `Mark ${listing.address} as ${nextStatus}?`,
      description: `This removes the listing from live search results and marks it as ${nextStatus}. You can always relist it later.`,
      confirmLabel: `Mark as ${nextStatus}`,
      tone: 'default',
      action: () => updateListingStatus(listing.id, nextStatus),
    })
  }

  return (
    <>
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/[0.06] pb-6">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
            My Listings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Publish, track performance, and manage viewing availability for your properties.
          </p>
        </div>

        <div data-tour="new-listing">
          <LiquidMetalButton variant="accent" href="/my-listings/new">
            + New listing
          </LiquidMetalButton>
        </div>
      </div>

      {/* Flat typographic metrics strip */}
      <dl className="mt-6 grid grid-cols-2 gap-6 border-b border-black/[0.06] pb-6 sm:grid-cols-4">
        {[
          { label: 'Live listings', value: String(totals.live) },
          { label: 'Total views', value: totals.views.toLocaleString() },
          { label: 'Total saves', value: totals.saves.toLocaleString() },
          { label: 'Inquiries & tours', value: totals.leads.toLocaleString() },
        ].map((stat) => (
          <div key={stat.label}>
            <dt className="text-xs text-muted-foreground">{stat.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      {plusPrompt && (
        <PlusInlinePrompt
          className="mt-5"
          title={plusPrompt.title}
          description={plusPrompt.description}
          currency={currency}
          onDismiss={() => setPlusPrompt(null)}
        />
      )}

      {/* Status filter pills */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'live', label: 'Live' },
            { id: 'pending_review', label: 'Pending review' },
            { id: 'draft', label: 'Drafts' },
            { id: 'under_offer', label: 'Under offer' },
            { id: 'closed', label: 'Sold / Rented' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              haptic.tap()
              setTab(item.id)
            }}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
              tab === item.id
                ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                : 'bg-white/80 text-foreground/70 ring-1 ring-black/[0.07] hover:text-foreground',
            )}
          >
            {item.label}
            <span className="ml-1.5 opacity-70 tabular-nums">{tabCounts[item.id]}</span>
          </button>
        ))}
      </div>

      {/* Listings Grid — balanced 2-column desktop */}
      {filtered.length === 0 ? (
        <section className="py-20 text-center">
          <p className="font-serif text-3xl text-foreground/85">No listings in this status</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Create a new property listing with photos, walkthrough video, and clear pricing in a few minutes.
          </p>
          <div className="mt-6 flex justify-center">
            <LiquidMetalButton href="/my-listings/new">Create your first listing</LiquidMetalButton>
          </div>
        </section>
      ) : (
        <section className="mt-7 grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-2">
          {filtered.map((item, idx) => {
            const meta = STATUS_META[item.status]
            const isPublicLive = item.status === 'live' || item.status === 'under_offer'
            const detailHref = getListingHref(item.id, { status: item.status })
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between border-t border-black/[0.08] pt-5"
              >
                <div>
                  <div className="flex items-start gap-4">
                    <Link
                      href={detailHref}
                      onClick={() => haptic.tap()}
                      className="relative h-24 w-32 shrink-0 overflow-hidden rounded-2xl bg-muted sm:h-28 sm:w-40"
                    >
                      <Image
                        src={item.images[0].url}
                        alt={item.images[0].alt}
                        fill
                        loading={idx < 2 ? 'eager' : 'lazy'}
                        sizes="160px"
                        className="object-cover transition-transform duration-500 hover:scale-[1.03]"
                      />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                            meta.badge,
                          )}
                        >
                          <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
                          {meta.label}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {item.mode === 'rent' ? 'For rent' : 'For sale'}
                        </span>
                      </div>

                      <p className="mt-1.5 text-lg font-semibold text-foreground tabular-nums">
                        {formatListingPrice(item.price, item.mode, currency, item.currency)}
                      </p>
                      <Link
                        href={detailHref}
                        className="link-fill inline-block truncate text-sm font-medium text-foreground"
                      >
                        {item.address}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {item.neighborhood}, {item.city} · {item.beds} bd · {item.baths} ba ·{' '}
                        {item.sqft.toLocaleString()} sqft
                      </p>
                    </div>
                  </div>

                  {/* Per-listing metrics — only for published/live lifecycle, never fake metrics on drafts */}
                  {item.status === 'draft' || item.status === 'pending_review' ? (
                    <p className="mt-4 border-y border-black/[0.05] py-3 text-xs text-muted-foreground">
                      {item.status === 'pending_review'
                        ? 'Awaiting moderation review — not visible in public search yet.'
                        : item.metrics.views > 0
                          ? `Paused from public search · ${item.metrics.views.toLocaleString()} prior views before pausing.`
                          : 'Unpublished draft — views, saves, and inquiries start once live.'}
                    </p>
                  ) : (
                    <dl className="mt-4 grid grid-cols-4 gap-3 border-y border-black/[0.05] py-3 text-xs">
                      <div>
                        <dt className="text-muted-foreground">Views</dt>
                        <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                          {item.metrics.views.toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Saves</dt>
                        <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                          {limits.showFullListingAnalytics ? (
                            item.metrics.saves
                          ) : (
                            <Link
                              href={`/checkout?currency=${currency}`}
                              className="text-[11px] font-medium text-[#1f74d1] hover:underline"
                            >
                              ✦ Plus
                            </Link>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Inquiries</dt>
                        <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                          {limits.showFullListingAnalytics ? (
                            item.metrics.inquiries
                          ) : (
                            <Link
                              href={`/checkout?currency=${currency}`}
                              className="text-[11px] font-medium text-[#1f74d1] hover:underline"
                            >
                              ✦ Plus
                            </Link>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Tours</dt>
                        <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                          {limits.showFullListingAnalytics ? (
                            item.metrics.tours
                          ) : (
                            <Link
                              href={`/checkout?currency=${currency}`}
                              className="text-[11px] font-medium text-[#1f74d1] hover:underline"
                            >
                              ✦ Plus
                            </Link>
                          )}
                        </dd>
                      </div>
                    </dl>
                  )}

                  {item.moderationFeedback && (
                    <p className="mt-3 text-xs leading-relaxed text-amber-800">
                      Review note: {item.moderationFeedback}
                    </p>
                  )}
                </div>

                {/* Quick actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.status === 'draft' && (
                      <motion.button
                        type="button"
                        whileHover={{ y: -1, scale: 1.01 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING}
                        onClick={() => {
                          if (activeOwnCount >= limits.maxActiveListings) {
                            haptic.tap()
                            setPlusPrompt({
                              title: `Active listing limit reached (${limits.maxActiveListings} on Free)`,
                              description:
                                'Free includes 1 active listing plus unlimited drafts. Pause an active listing or upgrade to Plus to publish unlimited properties with priority search placement.',
                            })
                            return
                          }
                          haptic.success()
                          updateListingStatus(item.id, 'pending_review')
                        }}
                        className="rounded-full bg-[#EAF4FF] px-3.5 py-1.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff]"
                      >
                        Submit for review
                      </motion.button>
                    )}

                    {item.status === 'live' && (
                      <>
                        <motion.button
                          type="button"
                          whileHover={{ y: -1, scale: 1.01 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING}
                          onClick={() => {
                            haptic.tap()
                            updateListingStatus(item.id, 'under_offer')
                          }}
                          className="rounded-full bg-[#EAF4FF] px-3.5 py-1.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff]"
                        >
                          Mark under offer
                        </motion.button>
                        <motion.button
                          type="button"
                          whileHover={{ y: -1, scale: 1.01 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING}
                          onClick={() => handleMarkClosed(item)}
                          className="rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/70 hover:bg-emerald-100/80"
                        >
                          Mark {item.mode === 'rent' ? 'rented' : 'sold'}
                        </motion.button>
                        <motion.button
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING}
                          onClick={() => {
                            haptic.tap()
                            updateListingStatus(item.id, 'draft')
                          }}
                          className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-muted-foreground ring-1 ring-black/[0.08] hover:text-foreground"
                        >
                          Pause
                        </motion.button>
                      </>
                    )}

                    {item.status === 'under_offer' && (
                      <>
                        <motion.button
                          type="button"
                          whileHover={{ y: -1, scale: 1.01 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING}
                          onClick={() => handleMarkClosed(item)}
                          className="rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/70 hover:bg-emerald-100/80"
                        >
                          Mark {item.mode === 'rent' ? 'rented' : 'sold'}
                        </motion.button>
                        <motion.button
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING}
                          onClick={() => {
                            haptic.tap()
                            updateListingStatus(item.id, 'live')
                          }}
                          className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-foreground/80 ring-1 ring-black/[0.08] hover:text-[#1f74d1]"
                        >
                          Back to live
                        </motion.button>
                      </>
                    )}

                    {(item.status === 'sold' ||
                      item.status === 'rented' ||
                      item.status === 'expired') && (
                      <motion.button
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING}
                        onClick={() => {
                          haptic.tap()
                          updateListingStatus(item.id, 'draft')
                        }}
                        className="rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-foreground/80 ring-1 ring-black/[0.08] hover:text-[#1f74d1]"
                      >
                        Relist as draft
                      </motion.button>
                    )}
                  </div>

                  {/* Icon micro-actions: Edit & View live */}
                  <div className="flex items-center gap-1">
                    <Link
                      href={`/my-listings/new?edit=${encodeURIComponent(item.id)}`}
                      onClick={() => haptic.tap()}
                      title="Edit listing"
                      aria-label={`Edit ${item.address}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-foreground/70 ring-1 ring-black/[0.08] transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                      </svg>
                    </Link>
                    <Link
                      href={detailHref}
                      onClick={() => haptic.tap()}
                      title={isPublicLive ? 'View public listing' : 'Preview listing'}
                      aria-label={`Open page for ${item.address}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-foreground/70 ring-1 ring-black/[0.08] transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M7 17 17 7" />
                        <path d="M7 7h10v10" />
                      </svg>
                    </Link>
                  </div>
                </div>
              </article>
            )
          })}
        </section>
      )}

      {/* Showing Availability Calendar (Frameless hairline section) */}
      <section className="mt-14 border-t border-black/[0.07] pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">Showing availability</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Choose when prospective buyers or renters can request in-person or virtual viewings.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {isAvailDirty && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Unsaved
              </span>
            )}
            <motion.button
              type="button"
              whileHover={{ y: -1, scale: 1.01 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING}
              disabled={!isAvailDirty}
              onClick={handleSaveAvailability}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-medium transition-all',
                isAvailDirty
                  ? 'bg-white text-foreground ring-1 ring-black/[0.14] hover:border-[#62B2FE] hover:bg-[#EAF4FF]/50 hover:text-[#1f74d1]'
                  : 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/40',
              )}
            >
              {isAvailDirty ? 'Save availability' : 'Saved ✓'}
            </motion.button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-foreground/80">Open days</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {DAYS.map((day) => {
                const active = availDays.includes(day)
                return (
                  <motion.button
                    key={day}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => toggleDay(day)}
                    className={cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                      active
                        ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                        : 'bg-white text-muted-foreground ring-1 ring-black/[0.08] hover:text-foreground',
                    )}
                  >
                    {day}
                  </motion.button>
                )
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-foreground/80">Preferred viewing windows</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {WINDOWS.map((win) => {
                const active = availWindows.includes(win)
                return (
                  <motion.button
                    key={win}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => toggleWindow(win)}
                    className={cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                      active
                        ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                        : 'bg-white text-muted-foreground ring-1 ring-black/[0.08] hover:text-foreground',
                    )}
                  >
                    {win}
                  </motion.button>
                )
              })}
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={allowDirectInspection}
                onChange={(e) => {
                  haptic.tap()
                  setAllowDirectInspection(e.target.checked)
                }}
                className="h-3.5 w-3.5 accent-[#1f74d1]"
              />
              Allow verified prospects to request same-day inspection slots directly
            </label>
          </div>
        </div>
      </section>

      <UnsavedChangesGuard
        isDirty={isAvailDirty}
        onSave={handleSaveAvailability}
        title="Unsaved availability changes"
        description="You updated your showing availability without saving. Save before leaving or discard your edits?"
      />

      <ConfirmModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'Confirm'}
        tone={pendingConfirm?.tone ?? 'default'}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          pendingConfirm?.action()
          setPendingConfirm(null)
        }}
      />
    </>
  )
}
