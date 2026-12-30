'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { AppShell } from '@/components/app/app-shell'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { RangeSlider } from '@/components/ui/range-slider'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { formatListingPrice } from '@/lib/format'
import { haptic } from '@/lib/haptics'
import type { Listing, ListingMode, PropertyType } from '@/lib/data/types'
import { cn } from '@/lib/utils'

type SortKey = 'recommended' | 'price_asc' | 'price_desc' | 'newest' | 'sqft'

const PROPERTY_TYPES: { id: PropertyType | 'all'; label: string }[] = [
  { id: 'all', label: 'All homes' },
  { id: 'house', label: 'Houses' },
  { id: 'condo', label: 'Condos' },
  { id: 'townhome', label: 'Townhomes' },
  { id: 'apartment', label: 'Apartments' },
]

const BED_OPTIONS = [
  { val: 1, label: '1+ bd' },
  { val: 2, label: '2+ bd' },
  { val: 3, label: '3+ bd' },
  { val: 4, label: '4+ bd' },
]

/** Full-width real OpenStreetMap interactive panel with persisted filtered listings bar. */
function FullWidthMapView({
  listings,
  selectedId,
  onSelect,
  currency,
}: {
  listings: Listing[]
  selectedId: string | null
  onSelect: (id: string) => void
  currency: 'USD' | 'NGN'
}) {
  const selected = listings.find((l) => l.id === selectedId) ?? listings[0] ?? null
  const bbox = '-122.735,45.485,-122.605,45.555'
  const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik`
  const googleMapsUrl = selected
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selected.address}, ${selected.city}, ${selected.state} ${selected.zip}`)}`
    : 'https://www.google.com/maps/search/?api=1&query=Portland%2C%20OR'

  return (
    <div className="relative flex h-[62dvh] min-h-[460px] w-full flex-col overflow-hidden rounded-3xl border border-black/[0.08] bg-[#eaf1f8] shadow-[0_20px_50px_-34px_rgba(16,40,70,0.22)]">
      <iframe
        title="Interactive neighborhood map"
        src={mapSrc}
        loading="lazy"
        className="h-full w-full flex-1 border-0"
      />

      <a
        href={googleMapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => haptic.tap()}
        className="absolute right-3.5 top-3.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-md ring-1 ring-black/[0.07] backdrop-blur-md transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#1f74d1]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 21s6-5.6 6-10.5a6 6 0 1 0-12 0C6 15.4 12 21 12 21Z" />
          <circle cx="12" cy="10.5" r="2" />
        </svg>
        Open in Google Maps ↗
      </a>

      {selected && (
        <div className="border-t border-black/[0.07] bg-white/95 p-3.5 backdrop-blur-xl">
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {listings.map((l) => {
              const active = l.id === selected.id
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    haptic.tap()
                    onSelect(l.id)
                  }}
                  className={cn(
                    'rounded-full px-3 py-1 text-[11px] font-semibold tabular-nums transition-colors',
                    active
                      ? 'bg-[#62B2FE] text-[#04121f]'
                      : 'bg-foreground/[0.05] text-foreground/75 hover:bg-[#EAF4FF] hover:text-[#1f74d1]',
                  )}
                >
                  {formatListingPrice(l.price, l.mode, currency)} · {l.neighborhood}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-3.5">
            <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-xl">
              <Image
                src={selected.images[0].url}
                alt={selected.images[0].alt}
                fill
                loading="eager"
                sizes="80px"
                className="object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground tabular-nums">
                {formatListingPrice(selected.price, selected.mode, currency)}
              </p>
              <p className="truncate text-xs font-medium text-foreground">{selected.title}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {selected.address} · {selected.beds} bd · {selected.baths} ba
              </p>
            </div>
            <LiquidMetalButton href={`/listing/${selected.id}`} variant="accent" size="sm">
              View
            </LiquidMetalButton>
          </div>
        </div>
      )}
    </div>
  )
}

function SearchContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, listings, savedIds, toggleSaveListing, addSavedSearch } = useHouseIWant()

  const currency = user.currency ?? 'USD'
  const initialMode = (searchParams.get('mode') === 'rent' ? 'rent' : 'buy') as ListingMode
  const initialQuery = searchParams.get('q') ?? ''

  const [mode, setMode] = useState<ListingMode>(initialMode)
  const [query, setQuery] = useState(initialQuery)
  const [minBeds, setMinBeds] = useState<number>(0)
  const [propertyType, setPropertyType] = useState<PropertyType | 'all'>('all')
  const defaultMax = mode === 'rent' ? 5000 : 1500000
  const [maxPriceUsd, setMaxPriceUsd] = useState<number>(initialMode === 'rent' ? 5000 : 1500000)
  const [sortBy, setSortBy] = useState<SortKey>('recommended')

  const [showMap, setShowMap] = useState(false)
  const [priceOpen, setPriceOpen] = useState(false)
  const [saveModalOpen, setSaveModalOpen] = useState(false)
  const [searchName, setSearchName] = useState('')
  const [alertFreq, setAlertFreq] = useState<'instant' | 'daily' | 'weekly'>('daily')
  const [savedConfirm, setSavedConfirm] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  // Close price range popover & save-search modal cleanly on Escape / click-outside
  useEffect(() => {
    if (!priceOpen && !saveModalOpen) return
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (priceOpen && !target?.closest('[data-price-popover]')) {
        setPriceOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPriceOpen(false)
        setSaveModalOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [priceOpen, saveModalOpen])

  const switchMode = (next: ListingMode) => {
    if (next === mode) return
    haptic.step()
    setMode(next)
    setMaxPriceUsd(next === 'rent' ? 5000 : 1500000)
    setSelectedId(null)
    const params = new URLSearchParams(searchParams.toString())
    params.set('mode', next)
    router.replace(`/search?${params.toString()}`, { scroll: false })
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = listings.filter((l) => {
      if (l.mode !== mode) return false
      if (l.status !== 'live' && l.status !== 'under_offer') return false
      if (l.price > maxPriceUsd) return false
      if (minBeds > 0 && l.beds < minBeds) return false
      if (propertyType !== 'all' && l.propertyType !== propertyType) return false
      if (q) {
        const hay = `${l.title} ${l.address} ${l.neighborhood} ${l.city} ${l.state} ${l.zip}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    const sorted = [...list]
    if (sortBy === 'price_asc') sorted.sort((a, b) => a.price - b.price)
    if (sortBy === 'price_desc') sorted.sort((a, b) => b.price - a.price)
    if (sortBy === 'newest') sorted.sort((a, b) => b.yearBuilt - a.yearBuilt)
    if (sortBy === 'sqft') sorted.sort((a, b) => b.sqft - a.sqft)
    return sorted
  }, [listings, mode, maxPriceUsd, minBeds, propertyType, query, sortBy])

  const priceFiltered = maxPriceUsd < defaultMax

  const resetFilters = () => {
    haptic.tap()
    setQuery('')
    setMinBeds(0)
    setPropertyType('all')
    setMaxPriceUsd(defaultMax)
    setPriceOpen(false)
  }

  const handleSaveSearch = (e: React.FormEvent) => {
    e.preventDefault()
    haptic.success()
    addSavedSearch({
      name: searchName.trim() || `${query.trim() || 'Portland'} (${mode})`,
      mode,
      query: query.trim() || 'Portland, OR',
      maxPrice: maxPriceUsd,
      minBeds: minBeds || undefined,
      alertFrequency: alertFreq,
    })
    setSavedConfirm(true)
    window.setTimeout(() => {
      setSavedConfirm(false)
      setSaveModalOpen(false)
      setSearchName('')
    }, 900)
  }

  return (
    <AppShell>
      {/* Row 1: Unified Search Pill + Save Search */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2 rounded-2xl border border-black/[0.07] bg-white p-1.5 shadow-[0_8px_28px_-20px_rgba(16,40,70,0.2)] sm:flex-nowrap sm:rounded-full">
          <div
            role="tablist"
            aria-label="Listing mode"
            className="inline-flex shrink-0 rounded-full bg-foreground/[0.055] p-1"
          >
            {(['buy', 'rent'] as const).map((m) => {
              const active = mode === m
              return (
                <motion.button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => switchMode(m)}
                  className={cn(
                    'relative rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-colors',
                    active ? 'text-[#04121f]' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="search-mode-pill"
                      className="absolute inset-0 rounded-full bg-[#62B2FE] shadow-sm"
                      transition={{ type: 'spring', stiffness: 480, damping: 32 }}
                    />
                  )}
                  <span className="relative">{m}</span>
                </motion.button>
              )
            })}
          </div>

          <div className="relative flex min-w-[160px] flex-1 items-center">
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
              <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4-4" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city or area..."
              className="h-9 w-full bg-transparent pl-9 pr-3 text-base text-foreground placeholder:text-xs placeholder:text-muted-foreground focus:outline-none sm:text-sm sm:placeholder:text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="mr-1 flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                ×
              </button>
            )}
          </div>
        </div>

        <div className="w-full shrink-0 sm:w-auto">
          <LiquidMetalButton
            variant="accent"
            size="sm"
            fullWidth
            onClick={() => {
              haptic.tap()
              setSaveModalOpen(true)
            }}
          >
            Save search
          </LiquidMetalButton>
        </div>
      </section>

      {/* Row 2: Clean Wrapping Filter Chips (no horizontal overflow on mobile, themed sky-blue active state) */}
      <section className="relative mt-4 flex flex-wrap items-center justify-between gap-2.5 border-b border-black/[0.06] pb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {PROPERTY_TYPES.map((t) => {
            const active = propertyType === t.id
            return (
              <motion.button
                key={t.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  haptic.tap()
                  setPropertyType(t.id)
                }}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/60'
                    : 'bg-white text-foreground/70 ring-1 ring-black/[0.07] hover:text-foreground',
                )}
              >
                {t.label}
              </motion.button>
            )
          })}

          <span aria-hidden className="mx-0.5 hidden h-4 w-px bg-black/[0.08] sm:inline-block" />

          {BED_OPTIONS.map((b) => {
            const active = minBeds === b.val
            return (
              <motion.button
                key={b.val}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  haptic.tap()
                  setMinBeds(active ? 0 : b.val)
                }}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/60'
                    : 'bg-white text-foreground/70 ring-1 ring-black/[0.07] hover:text-foreground',
                )}
              >
                {b.label}
              </motion.button>
            )
          })}

          {/* Inline Price Range Popover Trigger (replaces bloated full-screen filter drawer) */}
          <div data-price-popover className="relative">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                haptic.tap()
                setPriceOpen((v) => !v)
              }}
              aria-expanded={priceOpen}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                priceFiltered || priceOpen
                  ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/60'
                  : 'bg-white text-foreground/70 ring-1 ring-black/[0.07] hover:text-foreground',
              )}
            >
              <span>
                {priceFiltered
                  ? `Up to ${formatListingPrice(maxPriceUsd, mode, currency)}`
                  : mode === 'rent'
                    ? 'Rent range'
                    : 'Price range'}
              </span>
              <svg viewBox="0 0 24 24" className="h-3 w-3 opacity-70" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </motion.button>

            <AnimatePresence>
              {priceOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="absolute left-0 top-10 z-30 w-[min(88vw,20rem)] rounded-2xl border border-black/[0.08] bg-white p-3 shadow-2xl"
                >
                  <RangeSlider
                    min={mode === 'rent' ? 1000 : 300000}
                    max={defaultMax}
                    step={mode === 'rent' ? 100 : 25000}
                    value={maxPriceUsd}
                    onChange={setMaxPriceUsd}
                    label={mode === 'rent' ? 'Max rent' : 'Max price'}
                    formatValue={(v) => formatListingPrice(v, mode, currency)}
                    className="border-0 p-2 shadow-none"
                  />
                  <div className="mt-2 flex items-center justify-between border-t border-black/[0.06] px-2 pt-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setMaxPriceUsd(defaultMax)
                      }}
                      className="text-xs font-medium text-muted-foreground hover:text-foreground"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setPriceOpen(false)
                      }}
                      className="rounded-full bg-[#62B2FE] px-3.5 py-1 text-xs font-semibold text-[#04121f]"
                    >
                      Done
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Full-Width Map / List Switch */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => {
            haptic.step()
            setShowMap((v) => !v)
          }}
          aria-pressed={showMap}
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors',
            showMap
              ? 'bg-[#62B2FE] text-[#04121f]'
              : 'bg-white text-foreground ring-1 ring-black/[0.08] hover:ring-[#62B2FE]/60',
          )}
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4Zm0 0v13m6-10.5v13" />
          </svg>
          <span>{showMap ? 'Show list' : 'Show map'}</span>
        </motion.button>
      </section>

      {/* Results Count + Sort */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-foreground">
          {filtered.length} {filtered.length === 1 ? 'home' : 'homes'}{' '}
          {mode === 'rent' ? 'for rent' : 'for sale'}
        </p>

        <select
          aria-label="Sort listings"
          value={sortBy}
          onChange={(e) => {
            haptic.tap()
            setSortBy(e.target.value as SortKey)
          }}
          className="h-8 rounded-full border border-black/[0.08] bg-white px-3 text-xs text-foreground focus:border-[#62B2FE] focus:outline-none"
        >
          <option value="recommended">Sort: Recommended</option>
          <option value="price_asc">Price: Low to high</option>
          <option value="price_desc">Price: High to low</option>
          <option value="newest">Newest built</option>
          <option value="sqft">Largest sqft</option>
        </select>
      </div>

      {/* Main Results: Either Full-Width Map OR Full-Width Grid (state persists seamlessly) */}
      <div className="mt-6">
        {filtered.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-lg font-medium tracking-[-0.02em] text-foreground">
              No matching homes right now
            </p>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Try widening your budget, clearing a filter chip, or searching another neighborhood.
            </p>
            <div className="mt-6">
              <LiquidMetalButton variant="accent" size="sm" onClick={resetFilters}>
                Reset filters
              </LiquidMetalButton>
            </div>
          </div>
        ) : showMap ? (
          <FullWidthMapView
            listings={filtered}
            selectedId={selectedId}
            onSelect={setSelectedId}
            currency={currency}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((l, idx) => {
              const isSaved = savedIds.includes(l.id)
              const hasDrop = Boolean(l.previousPrice && l.previousPrice > l.price)
              return (
                <article key={l.id} className="group">
                  <Link
                    href={`/listing/${l.id}`}
                    onClick={() => haptic.tap()}
                    className="relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-muted"
                  >
                    <Image
                      src={l.images[0].url}
                      alt={l.images[0].alt}
                      fill
                      loading={idx < 3 ? 'eager' : 'lazy'}
                      sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                      {l.status === 'under_offer' && (
                        <span className="rounded-full bg-amber-50/95 px-2.5 py-1 text-[10px] font-semibold text-amber-800 backdrop-blur-md">
                          Under offer
                        </span>
                      )}
                      {hasDrop && (
                        <span className="rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-[#1f74d1] shadow-sm backdrop-blur-md">
                          Price reduced
                        </span>
                      )}
                    </div>
                  </Link>

                  <div className="mt-3 flex items-start justify-between gap-2">
                    <Link href={`/listing/${l.id}`} onClick={() => haptic.tap()} className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold tracking-[-0.015em] text-foreground tabular-nums">
                        {formatListingPrice(l.price, l.mode, currency)}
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
      </div>

      {/* Save Search Modal */}
      <AnimatePresence>
        {saveModalOpen && (
          <div className="fixed inset-0 z-[85] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Save search">
            <motion.button
              type="button"
              aria-label="Close"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSaveModalOpen(false)}
              className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
            />
            <motion.form
              onSubmit={handleSaveSearch}
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-6 shadow-2xl"
            >
              <h3 className="text-lg font-medium text-foreground">Save this search</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Get calm alerts when matching homes list or reduce in price.
              </p>

              <label className="mt-4 block">
                <span className="text-xs font-medium text-foreground/80">Search name</span>
                <input
                  type="text"
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  placeholder={`${query || 'Portland'} · ${mode === 'rent' ? 'Rentals' : 'Homes'}`}
                  className="mt-1.5 w-full rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-base text-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-sm"
                />
              </label>

              <div className="mt-4">
                <span className="text-xs font-medium text-foreground/80">Alert frequency</span>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(['instant', 'daily', 'weekly'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setAlertFreq(f)
                      }}
                      className={cn(
                        'rounded-xl border py-2 text-xs font-medium capitalize transition-colors',
                        alertFreq === f
                          ? 'border-[#62B2FE] bg-[#EAF4FF] text-[#1f74d1]'
                          : 'border-border text-muted-foreground',
                      )}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSaveModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <LiquidMetalButton type="submit" variant="accent" size="sm">
                  {savedConfirm ? 'Saved ✓' : 'Save search'}
                </LiquidMetalButton>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </AppShell>
  )
}

export default function SearchPage() {
  return (
    <Suspense>
      <SearchContent />
    </Suspense>
  )
}
