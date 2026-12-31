'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { AnimatePresence, motion } from 'motion/react'
import { ConfirmModal } from '@/components/ui/confirm-modal'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { Spinner } from '@/components/ui/spinner'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { formatListingPrice } from '@/lib/format'
import { getListingHref } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import { sanitizeExternalUrl } from '@/lib/security'
import type { TourRequest, TourStatus, TourType } from '@/lib/data/types'
import { cn } from '@/lib/utils'

const TIME_SLOTS = ['09:30 AM', '11:00 AM', '01:30 PM', '03:00 PM', '05:00 PM']

function detectLocalTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    const offsetMin = -new Date().getTimezoneOffset()
    const sign = offsetMin >= 0 ? '+' : '-'
    const hrs = Math.floor(Math.abs(offsetMin) / 60)
    return `${tz.split('/').pop()?.replace(/_/g, ' ') ?? 'Local'} (UTC${sign}${hrs})`
  } catch {
    return 'Local time'
  }
}

function downloadTourIcs(tour: TourRequest, address: string, title: string) {
  const cleanDate = tour.date.replace(/-/g, '')
  const match = tour.timeSlot.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i)
  let hours = 11
  let minutes = 0
  if (match) {
    hours = parseInt(match[1], 10)
    minutes = parseInt(match[2], 10)
    const ampm = match[3].toUpperCase()
    if (ampm === 'PM' && hours < 12) hours += 12
    if (ampm === 'AM' && hours === 12) hours = 0
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  const dtStart = `${cleanDate}T${pad(hours)}${pad(minutes)}00`
  const dtEnd = `${cleanDate}T${pad(Math.min(hours + 1, 23))}${pad(minutes)}00`
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HOUSEIWANT//Viewing Schedule//EN',
    'BEGIN:VEVENT',
    `UID:${tour.id}@houseiwant.com`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${tour.type === 'virtual' ? 'Virtual Tour' : 'Property Viewing'} — ${address}`,
    `DESCRIPTION:${title}${tour.virtualLink ? `\\nJoin link: ${tour.virtualLink}` : ''}`,
    `LOCATION:${tour.type === 'virtual' ? (tour.virtualLink ?? 'Virtual video call') : address}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `houseiwant-viewing-${cleanDate}.ics`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

const STATUS_BADGE: Record<TourStatus, { label: string; dot: string; cls: string }> = {
  requested: {
    label: 'Requested',
    dot: 'bg-amber-400',
    cls: 'bg-amber-50 text-amber-800',
  },
  confirmed: {
    label: 'Confirmed',
    dot: 'bg-[#62B2FE]',
    cls: 'bg-[#EAF4FF] text-[#1f74d1]',
  },
  completed: {
    label: 'Completed',
    dot: 'bg-emerald-500',
    cls: 'bg-emerald-50 text-emerald-700',
  },
  cancelled: {
    label: 'Cancelled',
    dot: 'bg-black/30',
    cls: 'bg-black/[0.05] text-muted-foreground',
  },
}

type FilterTab = 'all' | 'upcoming' | 'completed' | 'cancelled'

export default function ToursPage() {
  const { user, listings, savedIds, tours, addTourRequest, updateTourStatus, rescheduleTour } =
    useHouseIWant()
  const currency = user.currency ?? 'USD'

  const [tab, setTab] = useState<FilterTab>('all')
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [rescheduleId, setRescheduleId] = useState<string | null>(null)
  const [rescheduleDate, setRescheduleDate] = useState('2027-01-10')
  const [rescheduleSlot, setRescheduleSlot] = useState(TIME_SLOTS[1])
  const [rescheduleType, setRescheduleType] = useState<TourType>('in_person')
  const [openFeedbackId, setOpenFeedbackId] = useState<string | null>(null)
  const [cancelTourId, setCancelTourId] = useState<string | null>(null)

  // New viewing form state — exclude own listings and non-public listings
  const liveListings = useMemo(
    () =>
      listings.filter(
        (l) => !l.isOwnListing && (l.status === 'live' || l.status === 'under_offer'),
      ),
    [listings],
  )
  const defaultListingId = savedIds[0] ?? liveListings[0]?.id ?? ''
  const [newListingId, setNewListingId] = useState(defaultListingId)
  const [newDate, setNewDate] = useState('2027-01-08')
  const [newSlot, setNewSlot] = useState(TIME_SLOTS[1])
  const [newType, setNewType] = useState<TourType>('in_person')
  const [submitting, setSubmitting] = useState(false)

  const filteredTours = useMemo(() => {
    if (tab === 'upcoming') {
      return tours.filter((t) => t.status === 'requested' || t.status === 'confirmed')
    }
    if (tab === 'completed') return tours.filter((t) => t.status === 'completed')
    if (tab === 'cancelled') return tours.filter((t) => t.status === 'cancelled')
    return tours
  }, [tours, tab])

  const counts = useMemo(
    () => ({
      all: tours.length,
      upcoming: tours.filter((t) => t.status === 'requested' || t.status === 'confirmed').length,
      completed: tours.filter((t) => t.status === 'completed').length,
      cancelled: tours.filter((t) => t.status === 'cancelled').length,
    }),
    [tours],
  )

  const hasConflict = useMemo(
    () =>
      tours.some(
        (t) =>
          (t.status === 'requested' || t.status === 'confirmed') &&
          t.date === newDate &&
          t.timeSlot === newSlot,
      ),
    [tours, newDate, newSlot],
  )

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newListingId || hasConflict) return
    haptic.step()
    setSubmitting(true)
    await new Promise((res) => window.setTimeout(res, 260))
    addTourRequest({
      listingId: newListingId,
      date: newDate,
      timeSlot: newSlot,
      timezone: detectLocalTimezone(),
      type: newType,
      virtualLink:
        newType === 'virtual' ? 'https://meet.houseiwant.com/viewing-room' : undefined,
    })
    setSubmitting(false)
    haptic.success()
    setScheduleOpen(false)
    setTab('upcoming')
  }

  return (
    <>
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/[0.06] pb-6">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
            Tours & viewings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Schedule in-person or virtual viewings, export to your calendar, and keep post-viewing notes.
          </p>
        </div>

        <div data-tour="schedule-tour">
          <LiquidMetalButton
            variant="accent"
            onClick={() => {
              haptic.tap()
              setScheduleOpen((v) => !v)
            }}
          >
            {scheduleOpen ? 'Close scheduler' : 'Schedule viewing'}
          </LiquidMetalButton>
        </div>
      </div>

      {/* Inline frameless scheduler panel */}
      <AnimatePresence>
        {scheduleOpen && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-b border-black/[0.07]"
          >
            <form onSubmit={handleScheduleSubmit} className="grid grid-cols-1 gap-5 py-6 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <label className="text-xs font-medium text-foreground/80">Property</label>
                <select
                  value={newListingId}
                  onChange={(e) => setNewListingId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                >
                  {liveListings.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.address} ({l.city}) — {formatListingPrice(l.price, l.mode, currency, l.currency)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <label className="text-xs font-medium text-foreground/80">Format</label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(['in_person', 'virtual'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setNewType(t)
                      }}
                      className={cn(
                        'rounded-xl py-2.5 text-xs font-medium transition-colors',
                        newType === t
                          ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                          : 'bg-white text-foreground/75 ring-1 ring-black/[0.08] hover:text-foreground',
                      )}
                    >
                      {t === 'in_person' ? 'In-person' : 'Virtual'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-2">
                <label className="text-xs font-medium text-foreground/80">Date</label>
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-3 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                />
              </div>

              <div className="lg:col-span-3">
                <label className="text-xs font-medium text-foreground/80">Time slot</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {TIME_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setNewSlot(slot)
                      }}
                      className={cn(
                        'rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                        newSlot === slot
                          ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                          : 'bg-white text-foreground/70 ring-1 ring-black/[0.08] hover:text-foreground',
                      )}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 lg:col-span-12">
                <div className="text-xs">
                  {hasConflict ? (
                    <span className="font-medium text-[#e15c76]">
                      You already have a viewing scheduled at {newDate} · {newSlot}. Pick another time.
                    </span>
                  ) : (
                    <span className="text-muted-foreground">
                      Timezone: {detectLocalTimezone()} · Host confirmation required.
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setScheduleOpen(false)}
                    className="px-3 py-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                  <motion.button
                    type="submit"
                    disabled={submitting || hasConflict}
                    whileHover={{ y: -1, scale: 1.015 }}
                    whileTap={{ scale: 0.96 }}
                    className="inline-flex min-w-[140px] items-center justify-center rounded-full bg-[#1f74d1] px-5 py-2 text-xs font-medium text-white shadow-[0_10px_24px_-12px_rgba(31,116,209,0.75)] transition-colors hover:bg-[#1965ba] disabled:opacity-45"
                  >
                    {submitting ? <Spinner className="h-3.5 w-3.5 text-white" /> : 'Request viewing'}
                  </motion.button>
                </div>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Filter pills */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'completed', label: 'Completed' },
            { id: 'cancelled', label: 'Cancelled' },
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
            <span className="ml-1.5 opacity-70 tabular-nums">{counts[item.id]}</span>
          </button>
        ))}
      </div>

      {/* Tours list — balanced 2-col desktop grid */}
      {filteredTours.length === 0 ? (
        <section className="py-20 text-center">
          <p className="font-serif text-3xl text-foreground/85">No viewings in this view</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Request an in-person or virtual viewing from any listing page, or schedule one right here.
          </p>
          <div className="mt-6 flex justify-center">
            <LiquidMetalButton
              onClick={() => {
                haptic.tap()
                setScheduleOpen(true)
              }}
            >
              Schedule a viewing
            </LiquidMetalButton>
          </div>
        </section>
      ) : (
        <section className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {filteredTours.map((tour, idx) => {
            const listing = listings.find((l) => l.id === tour.listingId)
            const badge = STATUS_BADGE[tour.status]
            const isRescheduling = rescheduleId === tour.id
            const feedbackOpen = openFeedbackId === tour.id
            const mapsUrl = listing
              ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${listing.address}, ${listing.city}, ${listing.state}`,
                )}`
              : null

            return (
              <article
                key={tour.id}
                className="flex flex-col justify-between border-t border-black/[0.08] pt-5"
              >
                <div>
                  {/* Top row: photo + address + status */}
                  <div className="flex items-start gap-4">
                    {listing && (
                      <Link
                        href={getListingHref(listing.id, { status: listing.status })}
                        onClick={() => haptic.tap()}
                        className="relative h-20 w-28 shrink-0 overflow-hidden rounded-2xl bg-muted"
                      >
                        <Image
                          src={listing.images[0].url}
                          alt={listing.images[0].alt}
                          fill
                          loading={idx < 2 ? 'eager' : 'lazy'}
                          sizes="112px"
                          className="object-cover"
                        />
                      </Link>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                              badge.cls,
                            )}
                          >
                            <span className={cn('h-1.5 w-1.5 rounded-full', badge.dot)} />
                            {badge.label}
                          </span>
                          {listing?.isOwnListing && (
                            <span className="rounded-full bg-[#EAF4FF] px-2 py-0.5 text-[10px] font-medium text-[#1f74d1]">
                              Incoming host request
                            </span>
                          )}
                        </div>

                        <span className="text-[11px] text-muted-foreground">
                          {tour.type === 'virtual' ? 'Virtual walkthrough' : 'In-person viewing'}
                        </span>
                      </div>

                      <Link
                        href={listing ? getListingHref(listing.id, { status: listing.status }) : '/search'}
                        onClick={() => haptic.tap()}
                        className="link-fill mt-1.5 inline-block truncate text-base font-medium text-foreground"
                      >
                        {listing?.address ?? 'Property viewing'}
                      </Link>

                      {listing && (
                        <p className="text-xs text-muted-foreground">
                          {listing.neighborhood}, {listing.city} ·{' '}
                          <span className="font-medium text-foreground/80 tabular-nums">
                            {formatListingPrice(listing.price, listing.mode, currency, listing.currency)}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Date & Time row */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-foreground/85">
                    <div className="flex items-center gap-2 tabular-nums">
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#1f74d1]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <rect x="3" y="5" width="18" height="16" rx="2" />
                        <path d="M16 3v4M8 3v4M3 10h18" />
                      </svg>
                      <span className="font-medium">{tour.date}</span>
                      <span className="text-muted-foreground">·</span>
                      <span>{tour.timeSlot}</span>
                      <span className="text-muted-foreground">({tour.timezone})</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {tour.type === 'virtual' &&
                        sanitizeExternalUrl(tour.virtualLink) &&
                        tour.status !== 'cancelled' && (
                        <a
                          href={sanitizeExternalUrl(tour.virtualLink)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full bg-[#EAF4FF] px-2.5 py-1 text-[11px] font-medium text-[#1f74d1] hover:bg-[#dceeff]"
                        >
                          Join room ↗
                        </a>
                      )}
                      {tour.type === 'in_person' && mapsUrl && (
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open in Google Maps"
                          aria-label="Open location in Google Maps"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-foreground/70 ring-1 ring-black/[0.08] transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
                        >
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0Z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                        </a>
                      )}
                      {tour.status !== 'cancelled' && (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          onClick={() => {
                            haptic.tap()
                            downloadTourIcs(
                              tour,
                              listing ? `${listing.address}, ${listing.city}` : 'Property',
                              listing?.title ?? 'HOUSEIWANT Viewing',
                            )
                          }}
                          title="Add to calendar (.ics)"
                          aria-label="Download calendar invite (.ics)"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-foreground/70 ring-1 ring-black/[0.08] transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
                        >
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" y1="15" x2="12" y2="3" />
                          </svg>
                        </motion.button>
                      )}
                    </div>
                  </div>

                  {/* Inline Reschedule Drawer */}
                  <AnimatePresence>
                    {isRescheduling && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-4 overflow-hidden border-t border-black/[0.06] pt-3.5"
                      >
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <input
                            type="date"
                            value={rescheduleDate}
                            onChange={(e) => setRescheduleDate(e.target.value)}
                            className="rounded-xl border border-black/[0.09] bg-white px-3 py-2 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-xs"
                          />
                          <div className="flex gap-1.5">
                            {(['in_person', 'virtual'] as const).map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => setRescheduleType(t)}
                                className={cn(
                                  'flex-1 rounded-xl py-2 text-xs font-medium',
                                  rescheduleType === t
                                    ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                                    : 'bg-white text-foreground/70 ring-1 ring-black/[0.08]',
                                )}
                              >
                                {t === 'in_person' ? 'In-person' : 'Virtual'}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {TIME_SLOTS.map((slot) => (
                            <button
                              key={slot}
                              type="button"
                              onClick={() => setRescheduleSlot(slot)}
                              className={cn(
                                'rounded-full px-2.5 py-1 text-[11px] font-medium',
                                rescheduleSlot === slot
                                  ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                                  : 'bg-white text-foreground/70 ring-1 ring-black/[0.08]',
                              )}
                            >
                              {slot}
                            </button>
                          ))}
                        </div>
                        <div className="mt-3 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setRescheduleId(null)}
                            className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                          >
                            Cancel
                          </button>
                          <motion.button
                            type="button"
                            whileHover={{ y: -1, scale: 1.015 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => {
                              haptic.success()
                              rescheduleTour(tour.id, rescheduleDate, rescheduleSlot, rescheduleType)
                              setRescheduleId(null)
                            }}
                            className="rounded-full bg-[#1f74d1] px-4 py-1.5 text-xs font-medium text-white shadow-[0_8px_20px_-10px_rgba(31,116,209,0.7)] hover:bg-[#1965ba]"
                          >
                            Save new time
                          </motion.button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Post-viewing feedback & private rating */}
                  <AnimatePresence>
                    {feedbackOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-4 overflow-hidden border-t border-black/[0.06] pt-3.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-foreground/80">
                            Your impression
                          </span>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => {
                              const active = (tour.postViewingRating ?? 0) >= star
                              return (
                                <motion.button
                                  key={star}
                                  type="button"
                                  whileTap={{ scale: 0.85 }}
                                  onClick={() => {
                                    haptic.tap()
                                    updateTourStatus(
                                      tour.id,
                                      tour.status,
                                      tour.postViewingNotes,
                                      star,
                                    )
                                  }}
                                  aria-label={`Rate ${star} out of 5`}
                                  className={cn(
                                    'text-base transition-colors',
                                    active ? 'text-[#1f74d1]' : 'text-black/15 hover:text-[#62B2FE]',
                                  )}
                                >
                                  ★
                                </motion.button>
                              )
                            })}
                          </div>
                        </div>
                        <textarea
                          rows={2}
                          defaultValue={tour.postViewingNotes ?? ''}
                          placeholder="Jot down private notes from the viewing (lighting, noise, street access)..."
                          onBlur={(e) => {
                            haptic.tap()
                            updateTourStatus(
                              tour.id,
                              tour.status,
                              e.target.value.trim(),
                              tour.postViewingRating,
                            )
                          }}
                          className="mt-2 w-full resize-none rounded-xl border border-black/[0.09] bg-white/90 px-3 py-2 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-xs"
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {!feedbackOpen && (tour.postViewingNotes || tour.postViewingRating) && (
                    <button
                      type="button"
                      onClick={() => setOpenFeedbackId(tour.id)}
                      className="mt-3 flex items-start gap-2 text-left text-xs text-muted-foreground hover:text-foreground"
                    >
                      {tour.postViewingRating && (
                        <span className="shrink-0 font-medium text-[#1f74d1]">
                          {'★'.repeat(tour.postViewingRating)}
                        </span>
                      )}
                      {tour.postViewingNotes && (
                        <span className="line-clamp-2">“{tour.postViewingNotes}”</span>
                      )}
                    </button>
                  )}
                </div>

                {/* Action strip */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {tour.status === 'requested' &&
                      (listing?.isOwnListing ? (
                        <button
                          type="button"
                          onClick={() => {
                            haptic.success()
                            updateTourStatus(tour.id, 'confirmed')
                          }}
                          className="rounded-full bg-[#EAF4FF] px-3 py-1 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff]"
                        >
                          Confirm showing
                        </button>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          Awaiting host confirmation
                        </span>
                      ))}

                    {tour.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => {
                          haptic.success()
                          updateTourStatus(tour.id, 'completed')
                          setOpenFeedbackId(tour.id)
                        }}
                        className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100/70"
                      >
                        Mark completed
                      </button>
                    )}

                    {(tour.status === 'requested' || tour.status === 'confirmed') && (
                      <button
                        type="button"
                        onClick={() => {
                          haptic.tap()
                          setRescheduleDate(tour.date)
                          setRescheduleSlot(tour.timeSlot)
                          setRescheduleType(tour.type)
                          setRescheduleId((cur) => (cur === tour.id ? null : tour.id))
                        }}
                        className="rounded-full px-3 py-1 text-xs font-medium text-foreground/75 ring-1 ring-black/[0.08] hover:text-foreground"
                      >
                        Reschedule
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        haptic.tap()
                        setOpenFeedbackId((cur) => (cur === tour.id ? null : tour.id))
                      }}
                      title="Viewing notes & rating"
                      aria-label="Viewing notes and rating"
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-full transition-colors',
                        tour.postViewingNotes || tour.postViewingRating
                          ? 'bg-[#EAF4FF] text-[#1f74d1]'
                          : 'text-muted-foreground hover:bg-black/[0.04] hover:text-foreground',
                      )}
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                      </svg>
                    </motion.button>

                    {(tour.status === 'requested' || tour.status === 'confirmed') && (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.06 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => {
                          haptic.tap()
                          setCancelTourId(tour.id)
                        }}
                        title="Cancel viewing"
                        aria-label="Cancel viewing"
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-red-50/70 text-[#d9435f] transition-colors hover:bg-red-100/80"
                      >
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                          <path d="M6 6l12 12M18 6 6 18" />
                        </svg>
                      </motion.button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </section>
      )}
      <ConfirmModal
        open={Boolean(cancelTourId)}
        title="Cancel this viewing?"
        description="The host will be notified that this viewing slot is cancelled. You can always schedule a new time later."
        confirmLabel="Cancel viewing"
        tone="destructive"
        onCancel={() => setCancelTourId(null)}
        onConfirm={() => {
          if (cancelTourId) updateTourStatus(cancelTourId, 'cancelled')
          setCancelTourId(null)
        }}
      />
    </>
  )
}
