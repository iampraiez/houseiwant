'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { ReportModal } from '@/components/app/report-modal'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { RangeSlider } from '@/components/ui/range-slider'
import { Spinner } from '@/components/ui/spinner'
import { useApiQuery } from '@/lib/api/use-query'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { baseUsdToDisplay, displayToBaseUsd, formatListingPrice } from '@/lib/format'
import { getListingHref, getOfferHref, resolveMapBbox } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import { sanitizeExternalUrl } from '@/lib/security'
import type { Listing, TourType } from '@/lib/data/types'
import { cn } from '@/lib/utils'

const TOUR_TIME_SLOTS = ['09:30 AM', '11:00 AM', '01:30 PM', '03:00 PM', '05:00 PM'] as const

type MediaTab = 'photos' | 'video' | 'floorplan' | 'virtual'

export function ListingDetailClient({ id }: { id: string }) {
  const router = useRouter()
  const {
    hydrated,
    user,
    listings,
    tours,
    savedIds,
    toggleSaveListing,
    addTourRequest,
    startConversation,
    submitTransaction,
  } = useHouseIWant()

  const currency = user.currency ?? 'USD'
  const storeListing = listings.find((l) => l.id === id)
  const { data: fetchedListing, isLoading: fetchingListing } = useApiQuery<Listing>(
    !storeListing && id ? `/api/listings/${encodeURIComponent(id)}` : null,
    {
      enabled: Boolean(id && !storeListing),
      staleTimeMs: 30_000,
    },
  )
  const listing = storeListing ?? fetchedListing

  const [photoIdx, setPhotoIdx] = useState(0)
  const [mediaTab, setMediaTab] = useState<MediaTab>('photos')
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [expandedDesc, setExpandedDesc] = useState(false)

  // Calculator state (for Buy mode)
  const [downPct, setDownPct] = useState(20)
  const [interestRate, setInterestRate] = useState(6.2)

  // Modals
  const [shareCopied, setShareCopied] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [tourModalOpen, setTourModalOpen] = useState(false)
  const [actionModalOpen, setActionModalOpen] = useState(false)
  const [messageModalOpen, setMessageModalOpen] = useState(false)

  // Tour form state
  const [tourType, setTourType] = useState<TourType>('in_person')
  const [tourDate, setTourDate] = useState('2027-01-08')
  const [tourSlot, setTourSlot] = useState<string>('11:00 AM')
  const [tourConflict, setTourConflict] = useState('')
  const [tourSubmitting, setTourSubmitting] = useState(false)
  const [tourDone, setTourDone] = useState(false)

  // Offer / Application form state (input stored in active display currency)
  const [offerDisplayAmount, setOfferDisplayAmount] = useState(
    listing ? baseUsdToDisplay(listing.price, listing.mode, currency) : 0,
  )
  const [targetDate, setTargetDate] = useState('2027-02-15')
  const [offerNote, setOfferNote] = useState('')
  const [actionSubmitting, setActionSubmitting] = useState(false)

  // Message form state
  const [questionText, setQuestionText] = useState('')
  const [msgSubmitting, setMsgSubmitting] = useState(false)

  // Close all listing modals cleanly on Escape
  useEffect(() => {
    if (!actionModalOpen && !tourModalOpen && !messageModalOpen && !lightboxOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActionModalOpen(false)
        setTourModalOpen(false)
        setMessageModalOpen(false)
        setLightboxOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [actionModalOpen, tourModalOpen, messageModalOpen, lightboxOpen])

  useEffect(() => {
    if (listing) {
      setOfferDisplayAmount(baseUsdToDisplay(listing.price, listing.mode, currency))
    }
  }, [listing, currency])

  useEffect(() => {
    if (!lightboxOpen || !listing) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false)
      if (e.key === 'ArrowRight') setPhotoIdx((i) => (i + 1) % listing.images.length)
      if (e.key === 'ArrowLeft')
        setPhotoIdx((i) => (i - 1 + listing.images.length) % listing.images.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightboxOpen, listing])

  const similar = useMemo(() => {
    if (!listing) return []
    return listings
      .filter((l) => l.id !== listing.id && l.mode === listing.mode && l.status === 'live')
      .slice(0, 3)
  }, [listings, listing])

  if (!hydrated || (fetchingListing && !listing)) {
    return <PageSkeleton />
  }

  // Strict privacy & ownership guard on draft/pending listings (only owner or read-only Admin can inspect)
  const isPrivateDraft =
    listing &&
    listing.status !== 'live' &&
    listing.status !== 'under_offer' &&
    listing.status !== 'sold' &&
    listing.status !== 'rented'

  if (listing && isPrivateDraft && !listing.isOwnListing && !user.isAdmin) {
    return (
      <div className="py-24 text-center">
        <p className="font-serif text-5xl italic text-[#62B2FE]/70">Restricted</p>
        <h1 className="mt-4 text-2xl font-medium text-foreground">This listing is private</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Only the property owner or an authorized moderator can preview unpublished listings.
        </p>
        <div className="mt-6">
          <LiquidMetalButton href="/search" variant="accent" size="sm">
            Back to Explore
          </LiquidMetalButton>
        </div>
      </div>
    )
  }

  if (!listing) {
    return (
      <>
        <div className="py-24 text-center">
          <p className="font-serif text-6xl italic text-[#62B2FE]/60">404</p>
          <h1 className="mt-4 text-2xl font-medium text-foreground">Listing not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This home may have been removed or is no longer active.
          </p>
          <div className="mt-6">
            <LiquidMetalButton href="/search" variant="accent" size="sm">
              Back to Explore
            </LiquidMetalButton>
          </div>
        </div>
      </>
    )
  }

  const isSaved = savedIds.includes(listing.id)
  const isRent = listing.mode === 'rent'
  const hasDrop = Boolean(listing.previousPrice && listing.previousPrice > listing.price)

  // Estimated monthly payment (Buy)
  const principal = listing.price * (1 - downPct / 100)
  const r = interestRate / 100 / 12
  const n = 360
  const monthlyPI = r > 0 ? (principal * (r * Math.pow(1 + r, n))) / (Math.pow(1 + r, n) - 1) : principal / n
  const monthlyTax = (listing.taxAnnual ?? Math.round(listing.price * 0.01)) / 12
  const monthlyHoa = listing.hoaMonthly ?? 0
  const monthlyIns = Math.round((listing.price * 0.0035) / 12)
  const totalMonthlyEst = Math.round(monthlyPI + monthlyTax + monthlyHoa + monthlyIns)

  const nextPhoto = () => {
    haptic.tap()
    setPhotoIdx((i) => (i + 1) % listing.images.length)
  }

  const prevPhoto = () => {
    haptic.tap()
    setPhotoIdx((i) => (i - 1 + listing.images.length) % listing.images.length)
  }

  const handleTourSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTourConflict('')
    const hasConflict = tours.some(
      (t) =>
        t.status !== 'cancelled' &&
        t.date === tourDate &&
        t.timeSlot === tourSlot,
    )
    if (hasConflict) {
      haptic.error()
      setTourConflict(`You already have a viewing scheduled on ${tourDate} at ${tourSlot}. Pick another slot.`)
      return
    }
    haptic.step()
    setTourSubmitting(true)
    await new Promise((res) => window.setTimeout(res, 260))
    let tzLabel = 'Local time'
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      const offsetMin = -new Date().getTimezoneOffset()
      const sign = offsetMin >= 0 ? '+' : '-'
      const hrs = Math.floor(Math.abs(offsetMin) / 60)
      tzLabel = `${tz.split('/').pop()?.replace(/_/g, ' ') ?? 'Local'} (UTC${sign}${hrs})`
    } catch {
      // Fallback to Local time
    }
    addTourRequest({
      listingId: listing.id,
      date: tourDate,
      timeSlot: tourSlot,
      timezone: tzLabel,
      type: tourType,
      virtualLink:
        tourType === 'virtual'
          ? `https://meet.example.com/${encodeURIComponent(listing.id)}`
          : undefined,
    })
    setTourSubmitting(false)
    setTourDone(true)
    haptic.success()
    window.setTimeout(() => {
      setTourDone(false)
      setTourModalOpen(false)
    }, 950)
  }

  const handleOfferSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    haptic.step()
    setActionSubmitting(true)
    await new Promise((res) => window.setTimeout(res, 300))
    const offerBaseUsd = isRent
      ? listing.price
      : displayToBaseUsd(offerDisplayAmount, 'buy', currency)
    const formattedOffer = formatListingPrice(offerBaseUsd, 'buy', currency)
    const txId = submitTransaction(
      {
        kind: isRent ? 'rental_application' : 'offer',
        listingId: listing.id,
        counterpartyName: `${listing.host.name} (${listing.host.role})`,
        status: 'submitted',
        nextAction: isRent
          ? 'Reusable rental application sent. Awaiting landlord review.'
          : `Offer v1 (${formattedOffer}) sent. Awaiting seller response.`,
        externalBoundaryNote:
          'HOUSEIWANT coordinates offer terms, versions, and documents. Independent inspections, title search, mortgage underwriting, and legal closing are completed offline with licensed professionals.',
        versions: [
          {
            version: 1,
            createdAt: 'Just now',
            createdBy: user.name,
            amount: offerBaseUsd,
            deposit: isRent
              ? listing.depositAmount ?? listing.price
              : Math.round(offerBaseUsd * 0.02),
            targetDate,
            financingType: isRent ? 'Standard lease' : 'Pre-approved mortgage',
            contingencies: isRent
              ? ['12-month lease term']
              : ['Inspection period (10 days)', 'Financing contingency', 'Title review'],
            note: offerNote.trim() || undefined,
          },
        ],
      },
      isRent
        ? `Submitted reusable rental application for ${listing.address}`
        : `Submitted Offer v1 (${formattedOffer}) for ${listing.address}`,
    )
    setActionSubmitting(false)
    haptic.success()
    setActionModalOpen(false)
    router.push(getOfferHref(txId))
  }

  const handleMessageSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!questionText.trim()) return
    haptic.step()
    setMsgSubmitting(true)
    await new Promise((res) => window.setTimeout(res, 220))
    const convId = startConversation(listing.id, questionText.trim())
    setMsgSubmitting(false)
    haptic.success()
    setMessageModalOpen(false)
    setQuestionText('')
    router.push(`/messages?conversationId=${encodeURIComponent(convId)}`)
  }

  return (
    <>
      {/* Back breadcrumb & quick utility actions */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={user.isAdmin ? '/admin' : `/search?mode=${listing.mode}`}
          onClick={() => haptic.tap()}
          className="link-fill inline-flex items-center gap-1.5 text-xs font-medium"
        >
          {user.isAdmin ? '← Back to Admin Console' : `← Back to ${isRent ? 'rentals' : 'homes'}`}
        </Link>

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              haptic.step()
              toggleSaveListing(listing.id)
            }}
            aria-label={isSaved ? 'Remove from saved' : 'Save home'}
            title={isSaved ? 'Saved' : 'Save home'}
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full transition-colors',
              isSaved
                ? 'bg-red-50/80 text-[#e15c76] ring-1 ring-red-200/70'
                : 'bg-white text-foreground/70 ring-1 ring-black/[0.08] hover:bg-red-50/60 hover:text-[#e15c76] hover:ring-red-200/60',
            )}
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} aria-hidden>
              <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.1a4.3 4.3 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20Z" />
            </svg>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              const path = getListingHref(listing.id, { status: listing.status })
              const url =
                typeof window !== 'undefined'
                  ? `${window.location.origin}${path}`
                  : `https://houseiwant.com${path}`
              void navigator.clipboard?.writeText(url).catch(() => {})
              haptic.success()
              setShareCopied(true)
              window.setTimeout(() => setShareCopied(false), 1800)
            }}
            aria-label={shareCopied ? 'Link copied' : 'Copy listing link'}
            title={shareCopied ? 'Link copied' : 'Copy link'}
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full transition-colors',
              shareCopied
                ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                : 'bg-white text-foreground/70 ring-1 ring-black/[0.08] hover:bg-[#EAF4FF]/60 hover:text-[#1f74d1] hover:ring-[#62B2FE]/40',
            )}
          >
            {shareCopied ? (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
                <polyline points="16 6 12 2 8 6" />
                <line x1="12" y1="2" x2="12" y2="15" />
              </svg>
            )}
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              haptic.tap()
              setReportOpen(true)
            }}
            aria-label="Report listing"
            title="Report listing"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-muted-foreground ring-1 ring-black/[0.08] transition-colors hover:bg-red-50/70 hover:text-[#e15c76] hover:ring-red-200/70"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
              <line x1="4" y1="22" x2="4" y2="15" />
            </svg>
          </motion.button>
        </div>
      </div>

      {/* Full-Bleed Image Carousel */}
      <section aria-label="Property media" className="relative">
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[2rem] bg-muted shadow-[0_28px_70px_-44px_rgba(16,40,70,0.3)] sm:aspect-[16/8.5]">
          {mediaTab === 'photos' && (
            <>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={photoIdx}
                  initial={{ opacity: 0.4, scale: 1.015 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0.4 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 cursor-zoom-in"
                  onClick={() => setLightboxOpen(true)}
                >
                  <Image
                    src={listing.images[photoIdx].url}
                    alt={listing.images[photoIdx].alt}
                    fill
                    loading="eager"
                    fetchPriority="high"
                    sizes="(min-width: 1280px) 1280px, 100vw"
                    className="object-cover"
                  />
                </motion.div>
              </AnimatePresence>

              {/* Left / Right carousel controls */}
              {listing.images.length > 1 && (
                <>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={prevPhoto}
                    aria-label="Previous photo"
                    className="absolute left-4 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-foreground shadow-md backdrop-blur-md transition-colors hover:bg-white"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m15 18-6-6 6-6" />
                    </svg>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={nextPhoto}
                    aria-label="Next photo"
                    className="absolute right-4 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-foreground shadow-md backdrop-blur-md transition-colors hover:bg-white"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </motion.button>
                </>
              )}

              {/* Counter + Expand button */}
              <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2">
                <span className="rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white backdrop-blur-md tabular-nums">
                  {photoIdx + 1} / {listing.images.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    haptic.tap()
                    setLightboxOpen(true)
                  }}
                  className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur-md hover:bg-white"
                >
                  Fullscreen
                </button>
              </div>
            </>
          )}

          {mediaTab === 'video' && sanitizeExternalUrl(listing.videoUrl, { allowBlob: true }) && (
            <div className="relative flex h-full w-full items-center justify-center bg-[#0c1622]">
              <video
                src={sanitizeExternalUrl(listing.videoUrl, { allowBlob: true })!}
                poster={listing.images[0].url}
                controls
                playsInline
                preload="metadata"
                className="h-full w-full object-cover"
              />
              {listing.videoDuration && (
                <span className="pointer-events-none absolute right-4 top-4 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md tabular-nums">
                  Walkthrough · {listing.videoDuration}
                </span>
              )}
            </div>
          )}

          {mediaTab === 'floorplan' && (
            <div className="flex h-full w-full flex-col items-center justify-center bg-[#f4f8fc] p-8 text-center">
              <svg viewBox="0 0 240 150" className="h-44 w-auto max-w-full text-[#1f74d1]" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden>
                <rect x="16" y="16" width="208" height="118" rx="6" fill="#ffffff" />
                <path d="M16 74h94V16M110 74h52v60M162 16v58h62" />
                <text x="34" y="48" fill="#526071" stroke="none" fontSize="9">LIVING ROOM</text>
                <text x="34" y="108" fill="#526071" stroke="none" fontSize="9">PRIMARY SUITE</text>
                <text x="126" y="48" fill="#526071" stroke="none" fontSize="9">KITCHEN</text>
                <text x="172" y="108" fill="#526071" stroke="none" fontSize="9">STUDIO</text>
              </svg>
              <p className="mt-4 text-xs text-muted-foreground">
                Illustrative floor plan · {listing.sqft.toLocaleString()} total sq ft ({listing.beds} bd · {listing.baths} ba)
              </p>
            </div>
          )}

          {mediaTab === 'virtual' && (
            <div className="flex h-full w-full flex-col items-center justify-center bg-[#0c1622] p-8 text-center text-white">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7dd3fc]">
                3D Virtual Walkthrough
              </p>
              <p className="mt-2 font-serif text-2xl italic sm:text-3xl">{listing.title}</p>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-white/70">
                Walk through every room remotely, or book a live guided virtual tour with{' '}
                {listing.host.name}.
              </p>
              <div className="mt-6">
                <LiquidMetalButton
                  variant="accent"
                  size="sm"
                  onClick={() => {
                    setTourType('virtual')
                    setTourModalOpen(true)
                  }}
                >
                  Schedule live virtual tour
                </LiquidMetalButton>
              </div>
            </div>
          )}

          {/* Top-left media mode switcher */}
          <div className="absolute left-4 top-4 z-10 inline-flex rounded-full bg-white/90 p-1 shadow-sm backdrop-blur-md">
            {(
              [
                { id: 'photos', label: 'Photos', show: true },
                { id: 'video', label: 'Video', show: Boolean(listing.videoUrl) },
                { id: 'floorplan', label: 'Floor plan', show: Boolean(listing.hasFloorPlan) },
                { id: 'virtual', label: 'Virtual tour', show: Boolean(listing.hasVirtualTour) },
              ] as const
            )
              .filter((t) => t.show)
              .map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    haptic.tap()
                    setMediaTab(t.id)
                  }}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                    mediaTab === t.id
                      ? 'bg-[#62B2FE] text-[#04121f]'
                      : 'text-foreground/70 hover:text-foreground',
                  )}
                >
                  {t.label}
                </button>
              ))}
          </div>
        </div>

        {/* Clean thumbnail strip */}
        {mediaTab === 'photos' && listing.images.length > 1 && (
          <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
            {listing.images.map((img, i) => (
              <button
                key={img.url + i}
                type="button"
                onClick={() => {
                  haptic.tap()
                  setPhotoIdx(i)
                }}
                className={cn(
                  'relative h-14 w-20 shrink-0 overflow-hidden rounded-xl transition-all',
                  i === photoIdx ? 'ring-2 ring-[#62B2FE]' : 'opacity-65 hover:opacity-100',
                )}
              >
                <Image src={img.url} alt={img.alt} fill sizes="80px" className="object-cover" />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Main Content + Sticky Action Rail */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left 8 Columns: Clean frameless editorial sections */}
        <div className="space-y-8 lg:col-span-8">
          {/* Price & Key Facts Header */}
          <header className="border-b border-black/[0.07] pb-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#EAF4FF] px-3 py-1 text-[11px] font-semibold text-[#1f74d1]">
                {listing.status === 'under_offer'
                  ? 'Under offer'
                  : isRent
                    ? 'For rent'
                    : 'For sale'}
              </span>
              {hasDrop && (
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                  Price reduced
                </span>
              )}
              <span className="text-xs text-muted-foreground">{listing.provenance.lastUpdated}</span>
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <h1 className="text-3xl font-semibold tracking-[-0.03em] text-foreground tabular-nums sm:text-4xl">
                {formatListingPrice(listing.price, listing.mode, currency, listing.currency)}
              </h1>
              {hasDrop && listing.previousPrice && (
                <span className="text-base text-muted-foreground line-through tabular-nums">
                  {formatListingPrice(listing.previousPrice, listing.mode, currency, listing.currency)}
                </span>
              )}
            </div>

            <p className="mt-1.5 text-lg font-medium text-foreground">{listing.title}</p>
            <p className="text-sm text-muted-foreground">
              {listing.address}, {listing.neighborhood}, {listing.city}, {listing.state} {listing.zip}
            </p>

            {/* Key stats strip */}
            <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-black/[0.06] pt-5 sm:grid-cols-4">
              {[
                { k: 'Bedrooms', v: String(listing.beds) },
                { k: 'Bathrooms', v: String(listing.baths) },
                { k: 'Living area', v: `${listing.sqft.toLocaleString()} sqft` },
                { k: 'Year built', v: String(listing.yearBuilt) },
              ].map((s) => (
                <div key={s.k}>
                  <dt className="text-xs text-muted-foreground">{s.k}</dt>
                  <dd className="mt-0.5 text-base font-medium text-foreground tabular-nums">{s.v}</dd>
                </div>
              ))}
            </dl>
          </header>

          {/* Description */}
          <section className="border-b border-black/[0.07] pb-7">
            <h2 className="text-base font-semibold text-foreground">About this home</h2>
            <p
              className={cn(
                'mt-3 text-sm leading-relaxed text-muted-foreground sm:text-[15px]',
                !expandedDesc && 'line-clamp-3',
              )}
            >
              {listing.description}
            </p>
            {listing.description.length > 140 && (
              <button
                type="button"
                onClick={() => setExpandedDesc((v) => !v)}
                className="link-fill mt-2 text-xs font-medium"
              >
                {expandedDesc ? 'Show less' : 'Read full description'}
              </button>
            )}
          </section>

          {/* Amenities */}
          <section className="border-b border-black/[0.07] pb-7">
            <h2 className="text-base font-semibold text-foreground">Features & amenities</h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm text-foreground/80 sm:grid-cols-3">
              {listing.amenities.map((a) => (
                <li key={a} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#62B2FE]" />
                  {a}
                </li>
              ))}
            </ul>
          </section>

          {/* Estimated Monthly Cost Calculator */}
          <section className="border-b border-black/[0.07] pb-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">
                {isRent ? 'Estimated move-in costs' : 'Estimated monthly cost'}
              </h2>
              <span className="text-xl font-semibold text-foreground tabular-nums">
                {isRent
                  ? formatListingPrice(listing.price + (listing.depositAmount ?? listing.price), 'buy', currency, listing.currency)
                  : formatListingPrice(totalMonthlyEst, 'rent', currency, listing.currency)}
              </span>
            </div>

            {isRent ? (
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">First period rent</dt>
                  <dd className="font-medium text-foreground tabular-nums">
                    {formatListingPrice(listing.price, 'rent', currency, listing.currency)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Security deposit (refundable)</dt>
                  <dd className="font-medium text-foreground tabular-nums">
                    {formatListingPrice(listing.depositAmount ?? listing.price, 'buy', currency, listing.currency)}
                  </dd>
                </div>
              </dl>
            ) : (
              <div className="mt-5 space-y-5">
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <RangeSlider
                    min={5}
                    max={50}
                    step={5}
                    value={downPct}
                    onChange={setDownPct}
                    label="Down payment"
                    formatValue={(v) => `${v}% (${formatListingPrice(Math.round((listing.price * v) / 100), 'buy', currency, listing.currency)})`}
                  />
                  <RangeSlider
                    min={4}
                    max={9}
                    step={0.2}
                    value={interestRate}
                    onChange={(v) => setInterestRate(Number(v.toFixed(1)))}
                    label="Est. interest rate"
                    formatValue={(v) => `${v.toFixed(1)}%`}
                  />
                </div>

                <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-muted-foreground">Principal & interest</dt>
                    <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                      {formatListingPrice(Math.round(monthlyPI), 'rent', currency, listing.currency)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Est. property tax</dt>
                    <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                      {formatListingPrice(Math.round(monthlyTax), 'rent', currency, listing.currency)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Est. insurance</dt>
                    <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                      {formatListingPrice(monthlyIns, 'rent', currency, listing.currency)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Service / estate dues</dt>
                    <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                      {monthlyHoa > 0 ? formatListingPrice(monthlyHoa, 'rent', currency, listing.currency) : currency === 'NGN' ? '₦0' : '$0'}
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
              Estimate for planning only — not a loan offer, formal appraisal, or mortgage
              underwriting. Financing is provided by licensed external lenders.
            </p>
          </section>

          {/* Property History & Public-Record Provenance */}
          <section className="border-b border-black/[0.07] pb-7">
            <h2 className="text-base font-semibold text-foreground">Property records & source</h2>
            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Listing source</dt>
                <dd className="mt-0.5 font-medium text-foreground">{listing.provenance.source}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Annual tax (public record)</dt>
                <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                  {listing.taxAnnual
                    ? formatListingPrice(listing.taxAnnual, 'buy', currency, listing.currency)
                    : 'Not publicly listed'}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">{listing.provenance.publicRecordNote}</p>
          </section>

          {/* Neighborhood Map */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">Neighborhood</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {listing.address}, {listing.neighborhood}, {listing.city}, {listing.state}
                </p>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${listing.address}, ${listing.city}, ${listing.state} ${listing.zip}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => haptic.tap()}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-[#62B2FE]/60 hover:bg-[#EAF4FF]/60 hover:text-[#1f74d1]"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#1f74d1]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 21s6-5.6 6-10.5a6 6 0 1 0-12 0C6 15.4 12 21 12 21Z" />
                  <circle cx="12" cy="10.5" r="2" />
                </svg>
                Open in Google Maps ↗
              </a>
            </div>
            <div className="relative mt-4 h-64 overflow-hidden rounded-2xl border border-black/[0.07]">
              <iframe
                title={`Map of ${listing.neighborhood}`}
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${resolveMapBbox({
                  city: listing.city,
                  neighborhood: listing.neighborhood,
                  state: listing.state,
                  lat: listing.lat,
                  lng: listing.lng,
                  span: 0.035,
                })}&layer=mapnik`}
                loading="lazy"
                className="h-full w-full border-0"
              />
            </div>
          </section>
        </div>

        {/* Right 4 Columns: Sticky Contact & Offer/Apply Card */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 rounded-3xl border border-black/[0.07] bg-white p-6 shadow-[0_24px_60px_-38px_rgba(16,40,70,0.24)]">
            <div className="flex items-center gap-3 border-b border-black/[0.06] pb-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EAF4FF] text-xs font-semibold text-[#1f74d1]">
                {listing.host.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-foreground">{listing.host.name}</p>
                  {listing.host.verified && (
                    <span
                      title="Verified host"
                      aria-label="Verified host"
                      className="inline-flex shrink-0 items-center text-[#1f74d1]"
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
                        <path d="M12 2.25c-1.08 0-2.06.59-2.58 1.5a2.98 2.98 0 0 0-3.36.74 2.98 2.98 0 0 0-.74 3.36 2.98 2.98 0 0 0 0 5.16 2.98 2.98 0 0 0 .74 3.36 2.98 2.98 0 0 0 3.36.74 2.98 2.98 0 0 0 5.16 0 2.98 2.98 0 0 0 3.36-.74 2.98 2.98 0 0 0 .74-3.36 2.98 2.98 0 0 0 0-5.16 2.98 2.98 0 0 0-.74-3.36 2.98 2.98 0 0 0-3.36-.74A2.98 2.98 0 0 0 12 2.25Zm3.78 7.53-4.5 4.5a.75.75 0 0 1-1.06 0l-2-2a.75.75 0 1 1 1.06-1.06l1.47 1.47 3.97-3.97a.75.75 0 1 1 1.06 1.06Z" />
                      </svg>
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {listing.host.role} · {listing.host.responseTime}
                </p>
              </div>
            </div>

            {user.isAdmin ? (
              <div className="mt-5 space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1f74d1]">
                  Read-only moderation preview
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Administrators inspect listings in read-only mode. Approve, request changes, or reject from the Moderation Queue — owner data cannot be edited directly.
                </p>
                <LiquidMetalButton variant="accent" fullWidth href="/admin?tab=moderation">
                  Return to Moderation Queue
                </LiquidMetalButton>
              </div>
            ) : listing.isOwnListing ? (
              <div className="mt-5 space-y-2.5">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  This is your listing (
                  <span className="font-medium capitalize text-foreground">
                    {listing.status.replace('_', ' ')}
                  </span>
                  ). Manage pricing, media, or availability from your seller workspace.
                </p>
                <LiquidMetalButton
                  variant="accent"
                  fullWidth
                  href={`/my-listings/new?edit=${encodeURIComponent(listing.id)}`}
                >
                  Edit listing
                </LiquidMetalButton>
                <Link
                  href="/my-listings"
                  onClick={() => haptic.tap()}
                  className="flex w-full items-center justify-center rounded-full border border-black/[0.09] bg-white py-3 text-sm font-medium text-foreground transition-colors hover:border-[#62B2FE]/60 hover:text-brand-ink"
                >
                  Manage in My Listings
                </Link>
              </div>
            ) : listing.status !== 'live' && listing.status !== 'under_offer' ? (
              <div className="mt-5 space-y-3">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  This property is currently{' '}
                  <span className="font-medium capitalize text-foreground">
                    {listing.status.replace('_', ' ')}
                  </span>{' '}
                  and is not accepting new inquiries, viewings, or offers.
                </p>
                <LiquidMetalButton variant="accent" fullWidth href={`/search?mode=${listing.mode}`}>
                  Browse available homes
                </LiquidMetalButton>
              </div>
            ) : (
              <div className="mt-5 space-y-2.5">
                <LiquidMetalButton
                  variant="accent"
                  fullWidth
                  onClick={() => {
                    haptic.step()
                    setActionModalOpen(true)
                  }}
                >
                  {isRent ? 'Apply to rent' : 'Make an offer'}
                </LiquidMetalButton>

                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    haptic.tap()
                    setTourModalOpen(true)
                  }}
                  className="w-full rounded-full border border-black/[0.09] bg-white py-3 text-sm font-medium text-foreground transition-colors hover:border-[#62B2FE]/60 hover:text-brand-ink"
                >
                  Request a tour
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    haptic.tap()
                    setMessageModalOpen(true)
                  }}
                  className="w-full rounded-full py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  Ask a question (keeps phone private)
                </motion.button>
              </div>
            )}

            <p className="mt-5 border-t border-black/[0.06] pt-4 text-[11px] leading-relaxed text-muted-foreground">
              HOUSEIWANT coordinates tours, messages, offers, and documents. Independent
              inspections, title search, and closing are handled by licensed professionals.
            </p>
          </div>
        </aside>
      </div>

      {/* Similar Properties */}
      {similar.length > 0 && (
        <section className="mt-16 border-t border-black/[0.07] pt-10">
          <h2 className="text-base font-semibold text-foreground">Similar homes nearby</h2>
          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((s) => {
              const saved = savedIds.includes(s.id)
              return (
                <article key={s.id} className="group">
                  <Link
                    href={getListingHref(s.id, { status: s.status })}
                    onClick={() => haptic.tap()}
                    className="relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-muted"
                  >
                    <Image
                      src={s.images[0].url}
                      alt={s.images[0].alt}
                      fill
                      sizes="(min-width: 1024px) 380px, 50vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </Link>
                  <div className="mt-3 flex items-start justify-between gap-2">
                    <Link href={getListingHref(s.id, { status: s.status })} className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-foreground tabular-nums">
                        {formatListingPrice(s.price, s.mode, currency, s.currency)}
                      </p>
                      <p className="truncate text-sm text-foreground/85">{s.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {s.address} · {s.beds} bd · {s.baths} ba
                      </p>
                    </Link>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.82 }}
                      onClick={() => {
                        haptic.step()
                        toggleSaveListing(s.id)
                      }}
                      aria-label={saved ? 'Remove from saved' : 'Save home'}
                      className={cn(
                        'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                        saved ? 'text-[#ff8fa3]' : 'text-foreground/35 hover:text-foreground',
                      )}
                    >
                      <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} aria-hidden>
                        <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.1a4.3 4.3 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20Z" />
                      </svg>
                    </motion.button>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {/* Fullscreen Lightbox */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] flex items-center justify-center bg-[#070b10]/95 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label="Fullscreen photo viewer"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close fullscreen viewer"
              className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              ×
            </button>
            <div className="relative h-[80vh] w-full max-w-5xl">
              <Image
                src={listing.images[photoIdx].url}
                alt={listing.images[photoIdx].alt}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>
            {listing.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevPhoto}
                  aria-label="Previous photo"
                  className="absolute left-5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={nextPhoto}
                  aria-label="Next photo"
                  className="absolute right-5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                >
                  ›
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Request Tour Modal */}
      <AnimatePresence>
        {tourModalOpen && (
          <div className="fixed inset-0 z-[85] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Request a tour">
            <motion.button
              type="button"
              aria-label="Close"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setTourModalOpen(false)}
              className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
            />
            <motion.form
              onSubmit={handleTourSubmit}
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-6 shadow-2xl"
            >
              <h3 className="text-lg font-medium text-foreground">Request a viewing</h3>
              <p className="mt-1 text-xs text-muted-foreground">{listing.address}</p>

              <div className="mt-4 grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'in_person', label: 'In-person' },
                    { id: 'virtual', label: 'Virtual tour' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      haptic.tap()
                      setTourType(t.id)
                    }}
                    className={cn(
                      'rounded-xl border py-2.5 text-xs font-medium transition-colors',
                      tourType === t.id
                        ? 'border-[#62B2FE] bg-[#EAF4FF] text-[#1f74d1]'
                        : 'border-border text-muted-foreground',
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-foreground/80">Preferred date</span>
                  <input
                    type="date"
                    required
                    value={tourDate}
                    onChange={(e) => setTourDate(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-base text-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-foreground/80">Time slot</span>
                  <select
                    value={tourSlot}
                    onChange={(e) => {
                      setTourSlot(e.target.value)
                      setTourConflict('')
                    }}
                    className="mt-1.5 w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-base text-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-sm"
                  >
                    {TOUR_TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {tourConflict && (
                <p role="alert" className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  {tourConflict}
                </p>
              )}

              <div className="mt-6 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTourModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <LiquidMetalButton type="submit" variant="accent" size="sm" disabled={tourSubmitting}>
                  {tourSubmitting ? <Spinner label="Requesting tour" /> : tourDone ? 'Requested ✓' : 'Confirm request'}
                </LiquidMetalButton>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Make Offer / Apply to Rent Modal */}
      <AnimatePresence>
        {actionModalOpen && (
          <div className="fixed inset-0 z-[85] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={isRent ? 'Apply to rent' : 'Make an offer'}>
            <motion.button
              type="button"
              aria-label="Close"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActionModalOpen(false)}
              className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
            />
            <motion.form
              onSubmit={handleOfferSubmit}
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-6 shadow-2xl"
            >
              <h3 className="text-lg font-medium text-foreground">
                {isRent ? 'Submit rental application' : 'Submit structured offer'}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {listing.address} · Tracked with full version history & audit log
              </p>

              {!isRent && (
                <label className="mt-4 block">
                  <span className="text-xs font-medium text-foreground/80">
                    Offer amount ({currency === 'NGN' ? '₦ NGN' : '$ USD'})
                  </span>
                  <input
                    type="number"
                    required
                    min={currency === 'NGN' ? 1_000_000 : 10_000}
                    step={currency === 'NGN' ? 500_000 : 1_000}
                    value={offerDisplayAmount}
                    onChange={(e) => setOfferDisplayAmount(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-base font-medium text-foreground tabular-nums focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </label>
              )}

              <label className="mt-4 block">
                <span className="text-xs font-medium text-foreground/80">
                  {isRent ? 'Preferred move-in date' : 'Target closing date'}
                </span>
                <input
                  type="date"
                  required
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-base text-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-sm"
                />
              </label>

              <label className="mt-4 block">
                <span className="text-xs font-medium text-foreground/80">Note to {listing.host.role.toLowerCase()} (optional)</span>
                <textarea
                  rows={3}
                  value={offerNote}
                  onChange={(e) => setOfferNote(e.target.value)}
                  placeholder={
                    isRent
                      ? 'Attach your reusable renter profile and share any move-in notes...'
                      : 'Pre-approval letter attached in Document Centre...'
                  }
                  className="mt-1.5 w-full rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-base text-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-sm"
                />
              </label>

              <div className="mt-6 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActionModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <LiquidMetalButton type="submit" variant="accent" size="sm" disabled={actionSubmitting}>
                  {actionSubmitting ? <Spinner label="Submitting" /> : isRent ? 'Send application' : 'Submit offer'}
                </LiquidMetalButton>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Ask a Question Modal */}
      <AnimatePresence>
        {messageModalOpen && (
          <div className="fixed inset-0 z-[85] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Ask a question">
            <motion.button
              type="button"
              aria-label="Close"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMessageModalOpen(false)}
              className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
            />
            <motion.form
              onSubmit={handleMessageSubmit}
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-6 shadow-2xl"
            >
              <h3 className="text-lg font-medium text-foreground">Message {listing.host.name}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Your phone number and private email stay hidden inside HOUSEIWANT Messages.
              </p>

              <textarea
                rows={4}
                required
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder={`Hi ${listing.host.name.split(' ')[0]}, I'm interested in ${listing.address}...`}
                className="mt-4 w-full rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-base text-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-sm"
              />

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMessageModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <LiquidMetalButton type="submit" variant="accent" size="sm" disabled={msgSubmitting}>
                  {msgSubmitting ? <Spinner label="Sending message" /> : 'Send message'}
                </LiquidMetalButton>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="listing"
        targetId={listing.id}
        targetTitle={`${listing.title} (${listing.address})`}
      />
    </>
  )
}
