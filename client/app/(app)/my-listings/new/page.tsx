'use client'

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { PlusInlinePrompt } from '@/components/ui/plus-inline-prompt'
import { Spinner } from '@/components/ui/spinner'
import { UnsavedChangesGuard } from '@/components/ui/unsaved-changes-guard'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { countActiveOwnListings, getPlanLimits } from '@/lib/entitlements'
import { formatListingPrice } from '@/lib/format'
import { resizeImageToDataUrl } from '@/lib/image-resize'
import { haptic } from '@/lib/haptics'
import { sanitizeExternalUrl, validateImageFile, validateVideoFile } from '@/lib/security'
import type { ListingMode, ListingStatus, PropertyType } from '@/lib/data/types'
import { cn } from '@/lib/utils'

const STEPS = [
  { id: 0, label: 'Location & basics' },
  { id: 1, label: 'Media & video' },
  { id: 2, label: 'Details & amenities' },
  { id: 3, label: 'Pricing & records' },
  { id: 4, label: 'Review & publish' },
] as const

const PROPERTY_TYPES: { id: PropertyType; label: string; hint: string }[] = [
  { id: 'house', label: 'House / Duplex', hint: 'Detached or semi-detached' },
  { id: 'townhome', label: 'Townhome / Terrace', hint: 'Multi-level terrace unit' },
  { id: 'apartment', label: 'Apartment / Flat', hint: 'Flat, loft, or mini-flat' },
  { id: 'condo', label: 'Condo / Serviced', hint: 'Serviced estate residence' },
]

const AMENITY_PRESETS = [
  '24/7 Power / Inverter',
  'Borehole / Treated Water',
  'Gated Estate Security',
  'Parking Space',
  'Fitted Kitchen',
  'Air Conditioning',
  'Balcony',
  'Private Backyard',
  'In-unit Laundry',
  'High-Speed Fibre',
  'EV Charger Ready',
  'Pet Friendly',
]

const SAMPLE_PHOTOS = [
  {
    url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
    alt: 'Modern home exterior',
  },
  {
    url: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80',
    alt: 'Bright open-plan living room',
  },
  {
    url: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=80',
    alt: 'Minimal modern kitchen',
  },
]

const DRAFT_STORAGE_KEY = 'houseiwant-listing-wizard-draft-v1'
const SPRING = { type: 'spring' as const, stiffness: 460, damping: 28 }

function ListingWizardContent() {
  const router = useRouter()
  const params = useSearchParams()
  const editId = params.get('edit')

  const { user, listings, createListing, updateListing } = useHouseIWant()
  const currency = user.currency ?? 'USD'
  const existing = useMemo(
    () => (editId ? listings.find((l) => l.id === editId) ?? null : null),
    [editId, listings],
  )

  const [step, setStep] = useState(0)
  const [mode, setMode] = useState<ListingMode>(existing?.mode ?? 'buy')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [address, setAddress] = useState(existing?.address ?? '')
  const [neighborhood, setNeighborhood] = useState(existing?.neighborhood ?? '')
  const [city, setCity] = useState(existing?.city ?? '')
  const [stateRegion, setStateRegion] = useState(existing?.state ?? '')
  const [zip, setZip] = useState(existing?.zip ?? '')
  const [propertyType, setPropertyType] = useState<PropertyType>(existing?.propertyType ?? 'house')
  const [beds, setBeds] = useState(existing?.beds ?? 3)
  const [baths, setBaths] = useState(existing?.baths ?? 2)
  const [sqft, setSqft] = useState(existing?.sqft ?? 1800)
  const [yearBuilt, setYearBuilt] = useState(existing?.yearBuilt ?? 2022)

  const [images, setImages] = useState<{ url: string; alt: string }[]>(
    existing?.images ?? [SAMPLE_PHOTOS[0]],
  )
  const [videoUrl, setVideoUrl] = useState(existing?.videoUrl ?? '')
  const [videoDuration, setVideoDuration] = useState(existing?.videoDuration ?? '')
  const [hasFloorPlan, setHasFloorPlan] = useState(Boolean(existing?.hasFloorPlan))
  const [hasVirtualTour, setHasVirtualTour] = useState(Boolean(existing?.hasVirtualTour))

  const [description, setDescription] = useState(existing?.description ?? '')
  const [amenities, setAmenities] = useState<string[]>(
    existing?.amenities ?? ['Fitted Kitchen', 'Parking Space'],
  )
  const [customAmenity, setCustomAmenity] = useState('')

  const listingCurrency = existing?.currency ?? currency
  const [displayPrice, setDisplayPrice] = useState<number>(() =>
    existing
      ? existing.price
      : listingCurrency === 'NGN'
        ? mode === 'rent'
          ? 2_200_000
          : 95_000_000
        : mode === 'rent'
          ? 2400
          : 480000,
  )
  const [displayServiceDues, setDisplayServiceDues] = useState<number>(() => existing?.hoaMonthly ?? 0)
  const [displayDeposit, setDisplayDeposit] = useState<number>(() => existing?.depositAmount ?? 0)
  const price = Math.max(0, Number(displayPrice) || 0)
  const serviceDues = Math.max(0, Number(displayServiceDues) || 0)
  const depositAmount = Math.max(0, Number(displayDeposit) || 0)
  const [availableFrom, setAvailableFrom] = useState(existing?.availableFrom ?? '2027-02-01')
  const [recordNote, setRecordNote] = useState(
    existing?.provenance.publicRecordNote ??
      'Owner-provided details; title & property documentation (e.g. C of O / Deed / local registry) verified offline with licensed professionals.',
  )

  const [isDirty, setIsDirty] = useState(false)
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [publishPlusBlocked, setPublishPlusBlocked] = useState(false)
  const [submitting, setSubmitting] = useState<'draft' | 'publish' | null>(null)
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null)

  const limits = getPlanLimits(user)
  const activeOwnCount = useMemo(
    () => countActiveOwnListings(listings, existing?.id),
    [listings, existing?.id],
  )

  const photoInputRef = useRef<HTMLInputElement>(null)
  const videoInputRef = useRef<HTMLInputElement>(null)

  // Restore autosaved draft when opening a fresh Create Listing session
  useEffect(() => {
    if (existing) return
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY)
      if (!raw) return
      const saved = JSON.parse(raw) as {
        title?: string
        address?: string
        neighborhood?: string
        city?: string
        stateRegion?: string
        zip?: string
        mode?: ListingMode
        propertyType?: PropertyType
        beds?: number
        baths?: number
        sqft?: number
        description?: string
        displayPrice?: number
      }
      if (saved.title) setTitle(saved.title)
      if (saved.address) setAddress(saved.address)
      if (saved.neighborhood) setNeighborhood(saved.neighborhood)
      if (saved.city) setCity(saved.city)
      if (saved.stateRegion) setStateRegion(saved.stateRegion)
      if (saved.zip) setZip(saved.zip)
      if (saved.mode) setMode(saved.mode)
      if (saved.propertyType) setPropertyType(saved.propertyType)
      if (typeof saved.beds === 'number') setBeds(saved.beds)
      if (typeof saved.baths === 'number') setBaths(saved.baths)
      if (typeof saved.sqft === 'number') setSqft(saved.sqft)
      if (saved.description) setDescription(saved.description)
      if (typeof saved.displayPrice === 'number' && saved.displayPrice > 0) {
        setDisplayPrice(saved.displayPrice)
      }
      setDraftSavedAt('Restored autosaved draft')
    } catch {
      // Ignore draft parse errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(existing)])

  // Autosave draft locally for new listings
  useEffect(() => {
    if (existing || !isDirty) return
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({
            title,
            address,
            neighborhood,
            city,
            stateRegion,
            zip,
            mode,
            propertyType,
            beds,
            baths,
            sqft,
            description,
            displayPrice,
          }),
        )
        setDraftSavedAt('Draft autosaved')
      } catch {
        // Ignore storage errors
      }
    }, 800)
    return () => window.clearTimeout(timer)
  }, [
    existing,
    isDirty,
    title,
    address,
    neighborhood,
    city,
    stateRegion,
    zip,
    mode,
    propertyType,
    beds,
    baths,
    sqft,
    description,
    displayPrice,
  ])

  const markDirty = () => {
    if (!isDirty) setIsDirty(true)
  }

  const handlePhotoUpload = async (files: FileList | null) => {
    setMediaError(null)
    if (!files || files.length === 0) return
    const valid: { url: string; alt: string }[] = []
    for (const f of Array.from(files)) {
      const err = validateImageFile(f)
      if (err) {
        haptic.error()
        setMediaError(err)
        continue
      }
      try {
        const dataUrl = await resizeImageToDataUrl(f, 1200, 0.82)
        valid.push({
          url: dataUrl,
          alt: f.name.replace(/\.[^.]+$/, ''),
        })
      } catch {
        valid.push({
          url: URL.createObjectURL(f),
          alt: f.name.replace(/\.[^.]+$/, ''),
        })
      }
    }
    if (valid.length === 0) return
    haptic.tap()
    markDirty()
    setImages((prev) => [...prev, ...valid])
  }

  const handleVideoUpload = (file?: File) => {
    setMediaError(null)
    if (!file) return
    const err = validateVideoFile(file)
    if (err) {
      haptic.error()
      setMediaError(err)
      return
    }
    haptic.tap()
    markDirty()
    setVideoUrl(URL.createObjectURL(file))
    if (!videoDuration) setVideoDuration('1:30')
  }

  const movePhoto = (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= images.length) return
    haptic.tap()
    markDirty()
    setImages((prev) => {
      const copy = [...prev]
      const [item] = copy.splice(idx, 1)
      copy.splice(target, 0, item)
      return copy
    })
  }

  const toggleAmenity = (label: string) => {
    haptic.tap()
    markDirty()
    setAmenities((prev) =>
      prev.includes(label) ? prev.filter((a) => a !== label) : [...prev, label],
    )
  }

  const validationIssues = useMemo(() => {
    const issues: { step: number; message: string }[] = []
    if (!title.trim()) issues.push({ step: 0, message: 'Add a property title' })
    if (!address.trim()) issues.push({ step: 0, message: 'Add a street address or estate name' })
    if (!city.trim()) issues.push({ step: 0, message: 'Add a city' })
    if (images.length === 0) issues.push({ step: 1, message: 'Add at least one property photo' })
    if (!description.trim()) issues.push({ step: 2, message: 'Write a short property description' })
    if (!price || price <= 0) issues.push({ step: 3, message: 'Enter a valid asking price or rent' })
    return issues
  }, [title, address, city, images.length, description, price])

  const persistListing = (status: ListingStatus) => {
    const safeVideo = sanitizeExternalUrl(videoUrl, { allowBlob: true })
    const payload = {
      title: title.trim() || 'Untitled Listing',
      address: address.trim() || 'Address pending',
      neighborhood: neighborhood.trim() || city.trim() || 'Central',
      city: city.trim() || 'Lagos',
      state: stateRegion.trim() || '',
      zip: zip.trim() || '',
      mode,
      currency: listingCurrency,
      price: Math.max(1, Number(price) || 0),
      beds,
      baths,
      sqft,
      yearBuilt,
      propertyType,
      status,
      images: images.length > 0 ? images : [SAMPLE_PHOTOS[0]],
      videoUrl: safeVideo ?? undefined,
      videoDuration: safeVideo ? videoDuration.trim() || '1:30' : undefined,
      description: description.trim() || 'Property description coming soon.',
      amenities,
      mapPos: existing?.mapPos ?? { x: 52, y: 46 },
      provenance: {
        source: 'Direct Verified Owner Listing',
        lastUpdated: 'Just now',
        publicRecordNote: recordNote.trim(),
      },
      hoaMonthly: serviceDues > 0 ? serviceDues : undefined,
      depositAmount: mode === 'rent' && depositAmount > 0 ? depositAmount : undefined,
      availableFrom: mode === 'rent' ? availableFrom : undefined,
      hasFloorPlan,
      hasVirtualTour,
      host: existing?.host ?? {
        id: 'host-self',
        name: user.name,
        role: mode === 'rent' ? 'Landlord' : 'Owner',
        verified: user.verifications.identity === 'verified',
        responseTime: 'Usually replies in 1 hr',
      },
    }

    if (existing) {
      updateListing(existing.id, payload)
    } else {
      createListing(payload)
      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY)
      } catch {
        // Ignore
      }
    }
    setIsDirty(false)
  }

  const handleFinish = async (targetStatus: 'draft' | 'pending_review') => {
    if (targetStatus === 'pending_review' && validationIssues.length > 0) {
      haptic.error()
      setStep(validationIssues[0].step)
      return
    }
    if (targetStatus === 'pending_review' && activeOwnCount >= limits.maxActiveListings) {
      haptic.tap()
      setPublishPlusBlocked(true)
      return
    }
    haptic.step()
    setSubmitting(targetStatus === 'draft' ? 'draft' : 'publish')
    await new Promise((res) => window.setTimeout(res, 260))
    persistListing(targetStatus)
    setSubmitting(null)
    haptic.success()
    router.push('/my-listings')
  }

  // Strict ownership guard: ONLY the listing owner may edit their listing (never Admins or other users)
  if (user.isAdmin || (editId && existing && !existing.isOwnListing)) {
    return (
      <>
        <section className="py-24 text-center">
          <p className="font-serif text-4xl italic text-foreground/85">Cannot edit this listing.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            {user.isAdmin
              ? 'Administrators moderate listings in read-only mode and cannot modify user-owned properties.'
              : 'Only the verified owner of this property can modify its details or pricing.'}
          </p>
          <div className="mt-6 flex justify-center">
            <LiquidMetalButton href={user.isAdmin ? '/admin' : '/my-listings'}>
              {user.isAdmin ? 'Back to Admin Console' : 'Back to My Listings'}
            </LiquidMetalButton>
          </div>
        </section>
      </>
    )
  }

  return (
    <>
      {/* Top breadcrumb & autosave indicator */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/my-listings"
          onClick={() => haptic.tap()}
          className="link-fill inline-flex items-center gap-1.5 text-xs font-medium"
        >
          ← Back to My Listings
        </Link>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          {draftSavedAt && <span>{draftSavedAt}</span>}
          <span className="tabular-nums">
            Step {step + 1} of {STEPS.length}
          </span>
        </div>
      </div>

      {/* Header */}
      <header className="border-b border-black/[0.06] pb-6">
        <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
          {existing ? `Edit ${existing.address}` : 'Create a new listing'}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Share clear photos, an optional walkthrough video, and transparent pricing.
        </p>

        {/* Horizontal step rail */}
        <nav aria-label="Listing steps" className="mt-5 flex flex-wrap gap-2">
          {STEPS.map((s) => {
            const isActive = step === s.id
            const isDone = step > s.id
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  haptic.tap()
                  setStep(s.id)
                }}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                    : isDone
                      ? 'bg-white text-foreground ring-1 ring-black/[0.08]'
                      : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span
                  className={cn(
                    'flex h-4 w-4 items-center justify-center rounded-full text-[10px]',
                    isDone
                      ? 'bg-[#1f74d1] text-white'
                      : isActive
                        ? 'bg-[#62B2FE]/25 text-[#1f74d1]'
                        : 'bg-black/[0.05] text-muted-foreground',
                  )}
                >
                  {isDone ? '✓' : s.id + 1}
                </span>
                {s.label}
              </button>
            )
          })}
        </nav>
      </header>

      {/* Step Content */}
      <div className="mt-8 max-w-4xl">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.section
              key="step-0"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-6"
            >
              {/* Mode toggle */}
              <div>
                <label className="text-xs font-medium text-foreground/80">Listing for</label>
                <div className="mt-2 inline-flex rounded-full bg-white p-1 ring-1 ring-black/[0.08]">
                  {(['buy', 'rent'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        markDirty()
                        setMode(m)
                      }}
                      className={cn(
                        'rounded-full px-5 py-1.5 text-xs font-medium transition-colors',
                        mode === m
                          ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/40'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {m === 'buy' ? 'For sale' : 'For rent'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-foreground/80">Listing title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      markDirty()
                      setTitle(e.target.value)
                    }}
                    placeholder="e.g. Modern 4-Bed Terrace Duplex in Lekki Phase 1"
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-foreground/80">
                    Street address or estate name
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => {
                      markDirty()
                      setAddress(e.target.value)
                    }}
                    placeholder="e.g. 12 Admiralty Way, Lekki Phase 1"
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground/80">
                    Neighbourhood / Area
                  </label>
                  <input
                    type="text"
                    value={neighborhood}
                    onChange={(e) => {
                      markDirty()
                      setNeighborhood(e.target.value)
                    }}
                    placeholder="e.g. Lekki Phase 1, Wuse II, Pearl District"
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground/80">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => {
                      markDirty()
                      setCity(e.target.value)
                    }}
                    placeholder="e.g. Lagos, Abuja, Portland"
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground/80">State / Region</label>
                  <input
                    type="text"
                    value={stateRegion}
                    onChange={(e) => {
                      markDirty()
                      setStateRegion(e.target.value)
                    }}
                    placeholder="e.g. Lagos, FCT, OR"
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground/80">
                    Postal code <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={zip}
                    onChange={(e) => {
                      markDirty()
                      setZip(e.target.value)
                    }}
                    placeholder="Optional"
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
                  />
                </div>
              </div>

              {/* Property type — clean frameless pill selector */}
              <div>
                <label className="text-xs font-medium text-foreground/80">Property type</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {PROPERTY_TYPES.map((pt) => {
                    const active = propertyType === pt.id
                    return (
                      <motion.button
                        key={pt.id}
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          haptic.tap()
                          markDirty()
                          setPropertyType(pt.id)
                        }}
                        title={pt.hint}
                        className={cn(
                          'rounded-full px-4 py-2 text-xs font-medium transition-colors',
                          active
                            ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                            : 'bg-white text-foreground/75 ring-1 ring-black/[0.08] hover:text-foreground',
                        )}
                      >
                        {pt.label}
                      </motion.button>
                    )
                  })}
                </div>
              </div>

              {/* Key dimensions */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <label className="text-xs font-medium text-foreground/80">Bedrooms</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={beds}
                    onChange={(e) => {
                      markDirty()
                      setBeds(Number(e.target.value))
                    }}
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground/80">Bathrooms</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    step={0.5}
                    value={baths}
                    onChange={(e) => {
                      markDirty()
                      setBaths(Number(e.target.value))
                    }}
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground/80">Living area (sqft)</label>
                  <input
                    type="number"
                    min={100}
                    value={sqft}
                    onChange={(e) => {
                      markDirty()
                      setSqft(Number(e.target.value))
                    }}
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground/80">Year built</label>
                  <input
                    type="number"
                    min={1900}
                    max={2030}
                    value={yearBuilt}
                    onChange={(e) => {
                      markDirty()
                      setYearBuilt(Number(e.target.value))
                    }}
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                  />
                </div>
              </div>
            </motion.section>
          )}

          {step === 1 && (
            <motion.section
              key="step-1"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-8"
            >
              {/* Photos */}
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-foreground">Property photos</h2>
                    <p className="text-xs text-muted-foreground">
                      The first photo is used as the cover. Reorder photos with the arrows.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      haptic.tap()
                      markDirty()
                      const next = SAMPLE_PHOTOS[images.length % SAMPLE_PHOTOS.length]
                      setImages((prev) => [...prev, next])
                    }}
                    className="link-fill text-xs font-medium"
                  >
                    + Add sample photo
                  </button>
                </div>

                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handlePhotoUpload(e.target.files)
                    e.target.value = ''
                  }}
                />

                {mediaError && (
                  <p role="alert" className="mt-3 border-l-2 border-[#e15c76] pl-3 text-xs text-[#d9435f]">
                    {mediaError}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {images.map((img, idx) => (
                    <div key={`${img.url}-${idx}`} className="group flex flex-col">
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-muted">
                        <Image
                          src={img.url}
                          alt={img.alt}
                          fill
                          loading={idx < 3 ? 'eager' : 'lazy'}
                          sizes="280px"
                          className="object-cover"
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{idx === 0 ? 'Cover photo' : `Photo ${idx + 1}`}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePhoto(idx, -1)}
                            aria-label="Move photo left"
                            className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-black/[0.05] disabled:opacity-30"
                          >
                            ←
                          </button>
                          <button
                            type="button"
                            disabled={idx === images.length - 1}
                            onClick={() => movePhoto(idx, 1)}
                            aria-label="Move photo right"
                            className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-black/[0.05] disabled:opacity-30"
                          >
                            →
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              haptic.tap()
                              markDirty()
                              setImages((prev) => prev.filter((_, i) => i !== idx))
                            }}
                            aria-label="Remove photo"
                            className="flex h-6 w-6 items-center justify-center rounded-full text-[#d9435f] hover:bg-red-50"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Icon-first upload tile */}
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => photoInputRef.current?.click()}
                    aria-label="Upload property photos"
                    title="Upload photos"
                    className="flex aspect-[16/10] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#62B2FE]/60 bg-[#EAF4FF]/30 transition-colors hover:bg-[#EAF4FF]/60"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#1f74d1] shadow-sm">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="17 8 12 3 7 8" />
                        <line x1="12" y1="3" x2="12" y2="15" />
                      </svg>
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">JPG · PNG · WEBP</span>
                  </motion.button>
                </div>
              </div>

              {/* Walkthrough Video Attachment */}
              <div className="border-t border-black/[0.07] pt-6">
                <h2 className="text-base font-semibold text-foreground">
                  Walkthrough video <span className="text-xs font-normal text-muted-foreground">(recommended)</span>
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Attach a short room-by-room video walkthrough so prospects can vet the property immediately without booking a live virtual tour.
                </p>

                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  onChange={(e) => {
                    handleVideoUpload(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => videoInputRef.current?.click()}
                    aria-label="Upload walkthrough video"
                    title="Upload walkthrough video"
                    className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[#62B2FE]/60 bg-[#EAF4FF]/30 py-5 transition-colors hover:bg-[#EAF4FF]/60 sm:col-span-4"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#1f74d1] shadow-sm">
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <polygon points="23 7 16 12 23 17 23 7" />
                        <rect x="1" y="5" width="15" height="14" rx="2" />
                      </svg>
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {videoUrl ? 'Replace video' : 'MP4 · MOV · WEBM'}
                    </span>
                  </motion.button>

                  <div className="space-y-3 sm:col-span-8">
                    <div>
                      <label className="text-xs text-muted-foreground">Or paste video URL</label>
                      <input
                        type="url"
                        value={videoUrl}
                        onChange={(e) => {
                          markDirty()
                          setVideoUrl(e.target.value)
                        }}
                        placeholder="https://..."
                        className="mt-1 w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-foreground/80">
                        <input
                          type="checkbox"
                          checked={hasFloorPlan}
                          onChange={(e) => {
                            markDirty()
                            setHasFloorPlan(e.target.checked)
                          }}
                          className="h-3.5 w-3.5 accent-[#1f74d1]"
                        />
                        Floor plan available
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-foreground/80">
                        <input
                          type="checkbox"
                          checked={hasVirtualTour}
                          onChange={(e) => {
                            markDirty()
                            setHasVirtualTour(e.target.checked)
                          }}
                          className="h-3.5 w-3.5 accent-[#1f74d1]"
                        />
                        Offer live virtual tours
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {step === 2 && (
            <motion.section
              key="step-2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-7"
            >
              <div>
                <div className="flex items-baseline justify-between">
                  <label className="text-xs font-medium text-foreground/80">
                    Property description
                  </label>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {description.length} characters
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={description}
                  onChange={(e) => {
                    markDirty()
                    setDescription(e.target.value)
                  }}
                  placeholder="Highlight natural light, road access, estate security, power supply, recent upgrades, and nearby landmarks..."
                  className="mt-1.5 w-full resize-y rounded-2xl border border-black/[0.09] bg-white px-4 py-3 text-base leading-relaxed text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground/80">Features & amenities</label>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {AMENITY_PRESETS.map((am) => {
                    const active = amenities.includes(am)
                    return (
                      <motion.button
                        key={am}
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => toggleAmenity(am)}
                        className={cn(
                          'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                          active
                            ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                            : 'bg-white text-foreground/75 ring-1 ring-black/[0.08] hover:text-foreground',
                        )}
                      >
                        {am}
                      </motion.button>
                    )
                  })}
                </div>

                <div className="mt-4 flex max-w-sm gap-2">
                  <input
                    type="text"
                    value={customAmenity}
                    onChange={(e) => setCustomAmenity(e.target.value)}
                    placeholder="Add custom feature (e.g. Swimming pool)"
                    className="flex-1 rounded-full border border-black/[0.09] bg-white px-3.5 py-1.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = customAmenity.trim()
                      if (!trimmed) return
                      if (!amenities.includes(trimmed)) {
                        toggleAmenity(trimmed)
                      }
                      setCustomAmenity('')
                    }}
                    className="rounded-full bg-[#EAF4FF] px-3.5 py-1.5 text-xs font-medium text-[#1f74d1]"
                  >
                    Add
                  </button>
                </div>
              </div>
            </motion.section>
          )}

          {step === 3 && (
            <motion.section
              key="step-3"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-foreground/80">
                    {mode === 'rent'
                      ? `Rent amount (${currency === 'NGN' ? '₦/year' : '$/month'})`
                      : `Asking price (${currency === 'NGN' ? '₦ NGN' : '$ USD'})`}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={displayPrice}
                    onChange={(e) => {
                      markDirty()
                      setDisplayPrice(Number(e.target.value))
                    }}
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                  />
                  <p className="mt-1 text-xs text-[#1f74d1] tabular-nums">
                    Displays as: {formatListingPrice(price || 0, mode, currency, listingCurrency)}
                  </p>
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground/80">
                    Service charge / estate dues ({currency === 'NGN' ? '₦/yr' : '$/mo'}){' '}
                    <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={displayServiceDues}
                    onChange={(e) => {
                      markDirty()
                      setDisplayServiceDues(Number(e.target.value))
                    }}
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                  />
                </div>

                {mode === 'rent' && (
                  <>
                    <div>
                      <label className="text-xs font-medium text-foreground/80">
                        Caution / security deposit ({currency}){' '}
                        <span className="font-normal text-muted-foreground">(optional)</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={displayDeposit}
                        onChange={(e) => {
                          markDirty()
                          setDisplayDeposit(Number(e.target.value))
                        }}
                        className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-foreground/80">
                        Available from
                      </label>
                      <input
                        type="date"
                        value={availableFrom}
                        onChange={(e) => {
                          markDirty()
                          setAvailableFrom(e.target.value)
                        }}
                        className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="border-t border-black/[0.06] pt-5">
                <label className="text-xs font-medium text-foreground/80">
                  Property records & title documentation note
                </label>
                <textarea
                  rows={2}
                  value={recordNote}
                  onChange={(e) => {
                    markDirty()
                    setRecordNote(e.target.value)
                  }}
                  className="mt-1.5 w-full resize-none rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-xs"
                />
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Shown transparently as provenance info. Formal title checks (e.g., C of O, Deed of Assignment, or county registry) are completed offline.
                </p>
              </div>
            </motion.section>
          )}

          {step === 4 && (
            <motion.section
              key="step-4"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-8"
            >
              {validationIssues.length > 0 && (
                <div className="border-l-2 border-amber-400 pl-4">
                  <p className="text-xs font-semibold text-amber-900">
                    Complete before submitting for review
                  </p>
                  <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                    {validationIssues.map((issue) => (
                      <li key={issue.message}>
                        <button
                          type="button"
                          onClick={() => {
                            haptic.tap()
                            setStep(issue.step)
                          }}
                          className="link-fill text-xs font-medium text-amber-800"
                        >
                          {issue.message} →
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Clean editorial listing preview */}
              <div className="grid grid-cols-1 gap-7 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl bg-muted">
                    {images[0] ? (
                      <Image
                        src={images[0].url}
                        alt={images[0].alt}
                        fill
                        loading="eager"
                        sizes="380px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                        No cover photo yet
                      </div>
                    )}
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span>
                      {images.length} {images.length === 1 ? 'photo' : 'photos'}
                    </span>
                    {videoUrl && (
                      <>
                        <span>·</span>
                        <span className="font-medium text-emerald-700">Walkthrough video</span>
                      </>
                    )}
                    {hasFloorPlan && (
                      <>
                        <span>·</span>
                        <span>Floor plan</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-col justify-center sm:col-span-7">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#EAF4FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1f74d1]">
                      {mode === 'rent' ? 'For rent' : 'For sale'}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {PROPERTY_TYPES.find((p) => p.id === propertyType)?.label}
                    </span>
                  </div>

                  <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                    {formatListingPrice(price || 0, mode, currency, listingCurrency)}
                  </p>

                  <h2 className="mt-1 text-base font-medium text-foreground">
                    {title.trim() || 'Untitled property'}
                  </h2>

                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {[address.trim(), neighborhood.trim(), city.trim(), stateRegion.trim()]
                      .filter(Boolean)
                      .join(', ') || 'Location not added yet'}
                  </p>

                  <p className="mt-2 text-xs font-medium text-foreground/80 tabular-nums">
                    {beds} bd · {baths} ba · {sqft.toLocaleString()} sqft · Built {yearBuilt}
                  </p>

                  {description.trim() && (
                    <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                      {description.trim()}
                    </p>
                  )}
                </div>
              </div>

              {/* Structured frameless summary with quick jump-to-edit icons */}
              <div className="grid grid-cols-1 gap-x-8 gap-y-5 border-t border-black/[0.07] pt-6 sm:grid-cols-2">
                {[
                  {
                    label: 'Location & dimensions',
                    stepIdx: 0,
                    value:
                      [address.trim(), city.trim(), stateRegion.trim()].filter(Boolean).join(', ') ||
                      'Incomplete',
                    sub: `${beds} bed · ${baths} bath · ${sqft.toLocaleString()} sqft`,
                  },
                  {
                    label: 'Media & walkthrough',
                    stepIdx: 1,
                    value: `${images.length} ${images.length === 1 ? 'photo' : 'photos'}${videoUrl ? ' + Walkthrough video' : ''}`,
                    sub: [
                      hasFloorPlan && 'Floor plan',
                      hasVirtualTour && 'Live virtual tour',
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Standard gallery',
                  },
                  {
                    label: 'Amenities',
                    stepIdx: 2,
                    value:
                      amenities.length > 0
                        ? `${amenities.slice(0, 3).join(', ')}${amenities.length > 3 ? ` +${amenities.length - 3}` : ''}`
                        : 'None selected',
                    sub: description.trim() ? `${description.trim().length} char description` : 'Description missing',
                  },
                  {
                    label: 'Pricing & terms',
                    stepIdx: 3,
                    value: formatListingPrice(price || 0, mode, currency, listingCurrency),
                    sub: [
                      serviceDues > 0 && `Dues: ${formatListingPrice(serviceDues, 'rent', currency, listingCurrency)}`,
                      mode === 'rent' && depositAmount > 0 && `Deposit: ${formatListingPrice(depositAmount, 'buy', currency, listingCurrency)}`,
                      mode === 'rent' && availableFrom && `Available ${availableFrom}`,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'No extra dues listed',
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-start justify-between gap-3 border-t border-black/[0.05] pt-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                        {row.label}
                      </p>
                      <p className="mt-1 truncate text-sm font-medium text-foreground">
                        {row.value}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{row.sub}</p>
                    </div>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        haptic.tap()
                        setStep(row.stepIdx)
                      }}
                      title={`Edit ${row.label.toLowerCase()}`}
                      aria-label={`Edit ${row.label.toLowerCase()}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                      </svg>
                    </motion.button>
                  </div>
                ))}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Bottom Wizard Navigation */}
        {publishPlusBlocked && (
          <PlusInlinePrompt
            className="mt-6"
            title={`Active listing limit reached (${limits.maxActiveListings} on Free)`}
            description="You can save this property as a draft for free right now, or upgrade to Plus to publish unlimited active listings with priority placement."
            currency={currency}
            onDismiss={() => setPublishPlusBlocked(false)}
          />
        )}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.07] pt-6">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            disabled={step === 0}
            onClick={() => {
              haptic.tap()
              setStep((s) => Math.max(0, s - 1))
            }}
            className="rounded-full bg-white px-4 py-2 text-xs font-medium text-foreground/80 ring-1 ring-black/[0.08] transition-colors hover:text-foreground disabled:opacity-35"
          >
            ← Previous
          </motion.button>

          <div className="flex flex-wrap items-center gap-2.5">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              disabled={submitting !== null}
              onClick={() => handleFinish('draft')}
              className="inline-flex min-w-[116px] items-center justify-center rounded-full bg-white px-4 py-2 text-xs font-medium text-foreground/80 ring-1 ring-black/[0.09] hover:border-[#62B2FE]/50 hover:text-[#1f74d1]"
            >
              {submitting === 'draft' ? <Spinner className="h-3.5 w-3.5" /> : 'Save as draft'}
            </motion.button>

            {step < STEPS.length - 1 ? (
              <motion.button
                type="button"
                whileHover={{ y: -1, scale: 1.01 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING}
                onClick={() => {
                  haptic.step()
                  setStep((s) => Math.min(STEPS.length - 1, s + 1))
                }}
                className="rounded-full bg-[#1f74d1] px-5 py-2 text-xs font-medium text-white shadow-[0_10px_24px_-12px_rgba(31,116,209,0.75)] hover:bg-[#1965ba]"
              >
                Continue →
              </motion.button>
            ) : (
              <LiquidMetalButton
                variant="accent"
                size="sm"
                disabled={submitting !== null}
                onClick={() => handleFinish('pending_review')}
              >
                {submitting === 'publish' ? (
                  <Spinner className="h-3.5 w-3.5 text-white" />
                ) : existing ? (
                  'Save & resubmit'
                ) : (
                  'Submit for review'
                )}
              </LiquidMetalButton>
            )}
          </div>
        </div>
      </div>

      <UnsavedChangesGuard
        isDirty={isDirty}
        onSave={() => persistListing('draft')}
        title="Unsaved listing draft"
        description="Save your progress as a draft before leaving, or discard your changes?"
      />
    </>
  )
}

export default function NewListingPage() {
  return (
    <Suspense
      fallback={
        <>
          <PageSkeleton variant="detail" />
        </>
      }
    >
      <ListingWizardContent />
    </Suspense>
  )
}
