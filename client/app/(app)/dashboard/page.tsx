'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { formatListingPrice } from '@/lib/format'
import { getListingHref, getOfferHref, getSavedSearchHref } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import type { TransactionStatus } from '@/lib/data/types'
import { cn } from '@/lib/utils'

const STATUS_META: Record<TransactionStatus, { label: string; dot: string }> = {
  inquiry_sent: { label: 'Inquiry sent', dot: 'bg-foreground/40' },
  submitted: { label: 'Submitted', dot: 'bg-[#62B2FE]' },
  under_review: { label: 'Under review', dot: 'bg-[#62B2FE]' },
  countered: { label: 'Counter-offer', dot: 'bg-amber-500' },
  accepted: { label: 'Accepted', dot: 'bg-emerald-500' },
  off_platform: { label: 'Continuing directly', dot: 'bg-[#62B2FE]' },
  completed: { label: 'Completed', dot: 'bg-emerald-500' },
  withdrawn: { label: 'Withdrawn', dot: 'bg-foreground/30' },
  declined: { label: 'Declined', dot: 'bg-red-500' },
}

export default function DashboardPage() {
  const {
    user,
    listings,
    savedIds,
    savedSearches,
    tours,
    conversations,
    transactions,
    toggleSaveListing,
  } = useHouseIWant()

  const [galleryTab, setGalleryTab] = useState<'saved' | 'recommended'>('saved')

  const currency = user.currency ?? 'USD'
  const firstName = user.name.split(' ')[0]

  const savedListings = listings.filter((l) => savedIds.includes(l.id))
  const unreadMessages = conversations.reduce((sum, c) => sum + c.unreadCount, 0)
  const upcomingTours = tours.filter((t) => t.status === 'confirmed' || t.status === 'requested')
  const activeTransactions = transactions.filter(
    (t) => t.status !== 'withdrawn' && t.status !== 'declined',
  )

  const preferredMode = user.persona === 'renter' ? 'rent' : 'buy'
  const recommendedListings = listings.filter(
    (l) => l.status === 'live' && !l.isOwnListing && l.mode === preferredMode,
  )

  const galleryItems = galleryTab === 'saved' ? savedListings : recommendedListings

  return (
    <>
      {/* Clean Editorial Header */}
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-ink">
            {user.persona === 'seller' ? 'Host overview' : 'Overview'}
          </p>
          <h1 className="mt-1.5 text-3xl font-medium tracking-[-0.03em] text-foreground sm:text-4xl">
            Good to see you, {firstName}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <LiquidMetalButton href="/search" variant="accent" size="sm">
            Explore homes
          </LiquidMetalButton>
          <Link
            href="/my-listings"
            onClick={() => haptic.tap()}
            className="inline-flex items-center rounded-full border border-black/[0.09] bg-white px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-[#62B2FE]/60 hover:text-brand-ink"
          >
            List property
          </Link>
        </div>
      </section>

      {/* Flat Typographic Metric Strip (Mercury / Linear style — zero heavy boxes) */}
      <section
        aria-label="Workspace summary"
        className="mt-8 grid grid-cols-2 gap-y-5 border-y border-black/[0.06] py-5 sm:grid-cols-4 sm:divide-x sm:divide-black/[0.06]"
      >
        {[
          { label: 'Active deals', value: activeTransactions.length, href: '/activity' },
          { label: 'Upcoming tours', value: upcomingTours.length, href: '/tours' },
          { label: 'Saved homes', value: savedListings.length, href: '/saved' },
          { label: 'Unread messages', value: unreadMessages, href: '/messages' },
        ].map((item, idx) => (
          <Link
            key={item.label}
            href={item.href}
            onClick={() => haptic.tap()}
            className={cn(
              'group block transition-opacity hover:opacity-80',
              idx > 0 && 'sm:pl-6',
            )}
          >
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <p className="mt-1 text-2xl font-medium tracking-[-0.03em] text-foreground tabular-nums">
              {item.value}
            </p>
          </Link>
        ))}
      </section>

      {/* Zone 1: Active Pipeline — compact 3-column grid on desktop (zero wasted space), clean stack on mobile */}
      <section aria-labelledby="pipeline-heading" className="mt-10">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="pipeline-heading" className="text-sm font-semibold text-foreground">
            Needs your attention
          </h2>
          <Link href="/activity" className="link-fill text-xs font-medium">
            All activity
          </Link>
        </div>

        {activeTransactions.length === 0 && upcomingTours.length === 0 ? (
          <div className="mt-4 border-t border-black/[0.06] py-8 text-center">
            <p className="text-sm font-medium text-foreground">Everything is quiet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Scheduled viewings, offers, and rental applications will appear here as you move.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {activeTransactions.map((tx) => {
              const listing = listings.find((l) => l.id === tx.listingId)
              const latest = tx.versions[tx.versions.length - 1]
              const meta = STATUS_META[tx.status]
              return (
                <motion.div key={tx.id} whileTap={{ scale: 0.985 }} className="h-full">
                  <Link
                    href={getOfferHref(tx.id)}
                    onClick={() => haptic.tap()}
                    className="flex h-full flex-col justify-between rounded-2xl border border-black/[0.06] bg-white/95 p-4 transition-all hover:border-[#62B2FE]/55 hover:shadow-[0_14px_30px_-22px_rgba(31,116,209,0.28)]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          {listing?.images[0] && (
                            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl">
                              <Image
                                src={listing.images[0].url}
                                alt={listing.images[0].alt}
                                fill
                                sizes="40px"
                                className="object-cover"
                              />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {listing?.address ?? 'Property'}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', meta.dot)} />
                              <span>{meta.label}</span>
                            </div>
                          </div>
                        </div>

                        {latest && (
                          <span className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
                            {formatListingPrice(
                              latest.amount,
                              tx.kind === 'rental_application' ? 'rent' : 'buy',
                              currency,
                            )}
                          </span>
                        )}
                      </div>

                      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {tx.nextAction}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-black/[0.05] pt-3">
                      <span className="text-[11px] text-muted-foreground">{tx.updatedAt}</span>
                      <span className="text-xs font-medium text-brand-ink">Review →</span>
                    </div>
                  </Link>
                </motion.div>
              )
            })}

            {upcomingTours.map((tour) => {
              const listing = listings.find((l) => l.id === tour.listingId)
              return (
                <motion.div key={tour.id} whileTap={{ scale: 0.985 }} className="h-full">
                  <Link
                    href={listing ? getListingHref(listing.id, { status: listing.status }) : '/tours'}
                    onClick={() => haptic.tap()}
                    className="flex h-full flex-col justify-between rounded-2xl border border-black/[0.06] bg-white/95 p-4 transition-all hover:border-[#62B2FE]/55 hover:shadow-[0_14px_30px_-22px_rgba(31,116,209,0.28)]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4FF] text-[#1f74d1]">
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                              <rect x="3" y="5" width="18" height="16" rx="2" />
                              <path d="M16 3v4M8 3v4M3 10h18" />
                            </svg>
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {listing?.address ?? 'Scheduled viewing'}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#62B2FE]" />
                              <span>{tour.type === 'virtual' ? 'Virtual tour' : 'In-person viewing'}</span>
                            </div>
                          </div>
                        </div>

                        <span className="shrink-0 rounded-full bg-[#EAF4FF] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#1f74d1]">
                          {tour.status}
                        </span>
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                        Scheduled for {tour.date} at {tour.timeSlot} ({tour.timezone}).
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-black/[0.05] pt-3">
                      <span className="text-[11px] text-muted-foreground">{tour.date}</span>
                      <span className="text-xs font-medium text-brand-ink">View home →</span>
                    </div>
                  </Link>
                </motion.div>
              )
            })}
          </div>
        )}
      </section>

      {/* Zone 2: Clean Photography Gallery (Saved | Recommended Toggle) */}
      <section aria-labelledby="homes-heading" className="mt-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h2 id="homes-heading" className="sr-only">
              Homes
            </h2>
            <div
              role="tablist"
              aria-label="Homes view"
              className="inline-flex rounded-full bg-foreground/[0.055] p-1 ring-1 ring-black/[0.05]"
            >
              {(
                [
                  { id: 'saved', label: `Saved (${savedListings.length})` },
                  { id: 'recommended', label: 'Recommended' },
                ] as const
              ).map((tab) => {
                const active = galleryTab === tab.id
                return (
                  <motion.button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      if (galleryTab !== tab.id) haptic.step()
                      setGalleryTab(tab.id)
                    }}
                    className={cn(
                      'relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                      active ? 'text-[#04121f]' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="dash-gallery-pill"
                        className="absolute inset-0 rounded-full bg-white shadow-sm ring-1 ring-black/[0.06]"
                        transition={{ type: 'spring', stiffness: 480, damping: 32 }}
                      />
                    )}
                    <span className="relative">{tab.label}</span>
                  </motion.button>
                )
              })}
            </div>
          </div>

          <Link
            href={galleryTab === 'saved' ? '/saved' : '/search'}
            className="link-fill text-xs font-medium"
          >
            {galleryTab === 'saved' ? 'Manage collections' : 'Explore all homes'}
          </Link>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={galleryTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="mt-5"
          >
            {galleryItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-black/10 py-12 text-center">
                <p className="text-sm font-medium text-foreground">No homes here yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Browse verified listings and save your favourites to compare them here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {galleryItems.slice(0, 3).map((l) => {
                  const isSaved = savedIds.includes(l.id)
                  const hasDrop = Boolean(l.previousPrice && l.previousPrice > l.price)
                  return (
                    <article key={l.id} className="group">
                      <Link
                        href={getListingHref(l.id, { status: l.status })}
                        onClick={() => haptic.tap()}
                        className="relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-muted"
                      >
                        <Image
                          src={l.images[0].url}
                          alt={l.images[0].alt}
                          fill
                          loading="eager"
                          sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
                          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        {hasDrop && (
                          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-[#1f74d1] shadow-sm backdrop-blur-md">
                            Price reduced
                          </span>
                        )}
                      </Link>

                      <div className="mt-3 flex items-start justify-between gap-3">
                        <Link href={getListingHref(l.id, { status: l.status })} onClick={() => haptic.tap()} className="min-w-0 flex-1">
                          <p className="text-[15px] font-semibold tracking-[-0.015em] text-foreground tabular-nums">
                            {formatListingPrice(l.price, l.mode, currency, l.currency)}
                          </p>
                          <p className="mt-0.5 truncate text-sm text-foreground/85">{l.title}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {l.address}, {l.neighborhood} · {l.beds} bd · {l.baths} ba
                          </p>
                        </Link>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.82 }}
                          onClick={() => {
                            haptic.step()
                            toggleSaveListing(l.id)
                          }}
                          aria-label={isSaved ? 'Remove from saved' : 'Save home'}
                          className={cn(
                            'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors',
                            isSaved
                              ? 'text-[#ff8fa3] hover:bg-red-50/70'
                              : 'text-foreground/35 hover:bg-black/[0.04] hover:text-foreground',
                          )}
                        >
                          <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} aria-hidden>
                            <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.1a4.3 4.3 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20Z" />
                          </svg>
                        </motion.button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </section>

      {/* Zone 3: Quiet Saved Searches Strip */}
      {savedSearches.length > 0 && (
        <section aria-labelledby="searches-heading" className="mt-12 border-t border-black/[0.06] pt-7">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="searches-heading" className="text-sm font-semibold text-foreground">
              Saved searches
            </h2>
            <Link href="/account?tab=notifications" className="link-fill text-xs font-medium">
              Alert settings
            </Link>
          </div>
          <div className="mt-3.5 flex flex-wrap gap-2">
            {savedSearches.map((s) => (
              <motion.div key={s.id} whileTap={{ scale: 0.96 }}>
                <Link
                  href={getSavedSearchHref(s)}
                  onClick={() => haptic.tap()}
                  className="inline-flex items-center gap-2 rounded-full border border-black/[0.07] bg-white px-4 py-2 text-xs font-medium text-foreground transition-colors hover:border-[#62B2FE]/60 hover:text-brand-ink"
                >
                  <span>{s.name}</span>
                  <span className="text-[11px] capitalize text-muted-foreground">
                    · {s.alertFrequency}
                  </span>
                </Link>
              </motion.div>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
