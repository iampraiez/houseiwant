'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PlusInlinePrompt } from '@/components/ui/plus-inline-prompt'
import { RangeSlider } from '@/components/ui/range-slider'
import { Spinner } from '@/components/ui/spinner'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { useApiQuery, useDebouncedValue } from '@/lib/api/use-query'
import { getPlanLimits } from '@/lib/entitlements'
import { formatListingPrice } from '@/lib/format'
import { getListingHref } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import type { Listing, ListingMode, PropertyType } from '@/lib/data/types'
import { cn } from '@/lib/utils'

const FullWidthMapView = dynamic(
  () => import('@/components/app/search-map-view').then((m) => m.FullWidthMapView),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[62dvh] min-h-[460px] w-full items-center justify-center rounded-3xl border border-black/[0.06] bg-white/70 text-xs text-muted-foreground">
        Loading map…
      </div>
    ),
  },
)

type SortKey = 'recommended' | 'price_asc' | 'price_desc' | 'newest' | 'sqft'

interface ListingsSearchResponse {
  items: Listing[]
  total: number
  page: number
  limit: number
  totalPages: number
  hasMore: boolean
  tookMs: number
}

const PAGE_SIZE = 12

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

function SearchContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, savedIdSet, savedSearches, toggleSaveListing, addSavedSearch } = useHouseIWant()
  const limits = getPlanLimits(user)
  const atSavedSearchLimit = savedSearches.length >= limits.maxSavedSearches

  const currency = user.currency ?? 'USD'
  const initialMode = (searchParams.get('mode') === 'rent' ? 'rent' : 'buy') as ListingMode
  const initialQuery = searchParams.get('q') ?? ''
  const initialBeds = Number(searchParams.get('minBeds') ?? '0') || 0
  const initialType = (searchParams.get('type') as PropertyType | 'all') || 'all'
  const initialSort = (searchParams.get('sort') as SortKey) || 'recommended'
  const initialPage = Math.max(1, Number(searchParams.get('page') ?? '1') || 1)

  const [mode, setMode] = useState<ListingMode>(initialMode)
  const [query, setQuery] = useState(initialQuery)
  const [minBeds, setMinBeds] = useState<number>(initialBeds)
  const [propertyType, setPropertyType] = useState<PropertyType | 'all'>(initialType)

  const sliderBounds = useMemo(() => {
    if (currency === 'NGN') {
      return mode === 'rent'
        ? { min: 250_000, max: 12_000_000, step: 250_000 }
        : { min: 15_000_000, max: 500_000_000, step: 5_000_000 }
    }
    return mode === 'rent'
      ? { min: 500, max: 5_000, step: 100 }
      : { min: 150_000, max: 1_500_000, step: 25_000 }
  }, [currency, mode])

  const defaultMax = sliderBounds.max
  const [maxPrice, setMaxPrice] = useState<number>(
    Number(searchParams.get('maxPrice')) || sliderBounds.max,
  )
  const [sortBy, setSortBy] = useState<SortKey>(initialSort)
  const [page, setPage] = useState<number>(initialPage)

  // Keep slider cap synced when user switches currency or mode
  useEffect(() => {
    setMaxPrice((prev) => (prev > sliderBounds.max || prev < sliderBounds.min ? sliderBounds.max : prev))
  }, [sliderBounds])

  const [showMap, setShowMap] = useState(false)
  const [priceOpen, setPriceOpen] = useState(false)
  const [saveModalOpen, setSaveModalOpen] = useState(false)
  const [searchName, setSearchName] = useState('')
  const [alertFreq, setAlertFreq] = useState<'instant' | 'daily' | 'weekly'>('daily')
  const [instantPlusHint, setInstantPlusHint] = useState(false)
  const [savedConfirm, setSavedConfirm] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  // Debounce fast-changing inputs so typing or sliding never floods the search index
  const debouncedQuery = useDebouncedValue(query.trim(), 240)
  const debouncedMaxPrice = useDebouncedValue(maxPrice, 160)

  // Reset to page 1 when any filter or search query changes
  useEffect(() => {
    setPage(1)
  }, [mode, debouncedQuery, debouncedMaxPrice, minBeds, propertyType, sortBy])

  // Keep URL query parameters cleanly synced so Back/Forward & bookmarks restore exact search state
  useEffect(() => {
    const params = new URLSearchParams()
    params.set('mode', mode)
    if (debouncedQuery) params.set('q', debouncedQuery)
    if (minBeds > 0) params.set('minBeds', String(minBeds))
    if (propertyType !== 'all') params.set('type', propertyType)
    if (debouncedMaxPrice < defaultMax) params.set('maxPrice', String(debouncedMaxPrice))
    if (sortBy !== 'recommended') params.set('sort', sortBy)
    if (page > 1) params.set('page', String(page))
    const nextSearch = params.toString()
    if (nextSearch !== searchParams.toString()) {
      router.replace(`/search?${nextSearch}`, { scroll: false })
    }
  }, [mode, debouncedQuery, minBeds, propertyType, debouncedMaxPrice, defaultMax, sortBy, page, router, searchParams])

  // Build indexed, paginated server search endpoint (served by MSW now, Search Index / PostGIS in production)
  const searchUrl = useMemo(() => {
    const params = new URLSearchParams({
      mode,
      currency,
      sort: sortBy,
      page: String(page),
      limit: String(PAGE_SIZE),
    })
    if (debouncedQuery) params.set('q', debouncedQuery)
    if (debouncedMaxPrice < defaultMax) params.set('maxPrice', String(debouncedMaxPrice))
    if (minBeds > 0) params.set('minBeds', String(minBeds))
    if (propertyType !== 'all') params.set('propertyType', propertyType)
    return `/api/listings?${params.toString()}`
  }, [mode, currency, debouncedQuery, debouncedMaxPrice, defaultMax, minBeds, propertyType, sortBy, page])

  const { data, isLoading, isFetching } = useApiQuery<ListingsSearchResponse>(searchUrl, {
    staleTimeMs: 30_000,
    keepPreviousData: true,
    invalidationPrefix: '/api/listings',
  })

  const filtered = data?.items ?? []
  const totalCount = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1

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
    const nextMax =
      currency === 'NGN'
        ? next === 'rent'
          ? 12_000_000
          : 500_000_000
        : next === 'rent'
          ? 5_000
          : 1_500_000
    setMaxPrice(nextMax)
    setSelectedId(null)
    setPage(1)
  }

  const priceFiltered = maxPrice < defaultMax

  const resetFilters = () => {
    haptic.tap()
    setQuery('')
    setMinBeds(0)
    setPropertyType('all')
    setMaxPrice(defaultMax)
    setPage(1)
    setPriceOpen(false)
  }

  const handleSaveSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (atSavedSearchLimit) return
    haptic.success()
    addSavedSearch({
      name: searchName.trim() || `${query.trim() || (currency === 'NGN' ? 'Lagos' : 'Portland')} (${mode})`,
      mode,
      currency,
      query: query.trim() || (currency === 'NGN' ? 'Lagos' : 'Portland, OR'),
      maxPrice,
      minBeds: minBeds || undefined,
      alertFrequency: limits.allowInstantAlerts ? alertFreq : alertFreq === 'instant' ? 'daily' : alertFreq,
    })
    setSavedConfirm(true)
    window.setTimeout(() => {
      setSavedConfirm(false)
      setSaveModalOpen(false)
      setSearchName('')
    }, 900)
  }

  return (
    <>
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

          {/* Inline Price Range Popover Trigger */}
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
                  ? `Up to ${formatListingPrice(maxPrice, mode, currency, currency)}`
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
                    min={sliderBounds.min}
                    max={sliderBounds.max}
                    step={sliderBounds.step}
                    value={maxPrice}
                    onChange={setMaxPrice}
                    label={mode === 'rent' ? 'Max rent' : 'Max price'}
                    formatValue={(v) => formatListingPrice(v, mode, currency, currency)}
                    className="border-0 p-2 shadow-none"
                  />
                  <div className="mt-2 flex items-center justify-between border-t border-black/[0.06] px-2 pt-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setMaxPrice(defaultMax)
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

      {/* Results Count + Subtle Revalidating Indicator + Sort */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-foreground">
            {isLoading
              ? 'Searching homes…'
              : `${totalCount} ${totalCount === 1 ? 'home' : 'homes'} ${mode === 'rent' ? 'for rent' : 'for sale'}`}
          </p>
          {isFetching && !isLoading && (
            <Spinner className="h-3.5 w-3.5 text-[#1f74d1]" />
          )}
        </div>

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

      {/* Main Results: Initial Skeleton OR Full-Width Map OR Full-Width Paginated Grid */}
      <div className={cn('mt-6 transition-opacity duration-200', isFetching && !isLoading && 'opacity-70')}>
        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[4/3] w-full rounded-2xl bg-black/[0.05]" />
                <div className="mt-3 h-4 w-28 rounded bg-black/[0.06]" />
                <div className="mt-2 h-3.5 w-48 rounded bg-black/[0.05]" />
                <div className="mt-1.5 h-3 w-36 rounded bg-black/[0.04]" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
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
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((l, idx) => {
                const isSaved = savedIdSet.has(l.id)
                const hasDrop = Boolean(l.previousPrice && l.previousPrice > l.price)
                return (
                  <article
                    key={l.id}
                    className="group [contain-intrinsic-size:0_320px] [content-visibility:auto]"
                  >
                    <Link
                      href={getListingHref(l.id, { status: l.status })}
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

            {/* Server-driven Pagination Controls */}
            {totalPages > 1 && (
              <nav
                aria-label="Search results pagination"
                className="mt-10 flex items-center justify-between border-t border-black/[0.06] pt-6"
              >
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={page <= 1}
                  onClick={() => {
                    haptic.tap()
                    setPage((p) => Math.max(1, p - 1))
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className="rounded-full bg-white px-4 py-1.5 text-xs font-medium text-foreground ring-1 ring-black/[0.08] transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1] disabled:pointer-events-none disabled:opacity-40"
                >
                  ← Previous
                </motion.button>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  Page {page} of {totalPages}
                </span>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={page >= totalPages}
                  onClick={() => {
                    haptic.tap()
                    setPage((p) => Math.min(totalPages, p + 1))
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className="rounded-full bg-white px-4 py-1.5 text-xs font-medium text-foreground ring-1 ring-black/[0.08] transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1] disabled:pointer-events-none disabled:opacity-40"
                >
                  Next →
                </motion.button>
              </nav>
            )}
          </>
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

              {atSavedSearchLimit ? (
                <div className="mt-5 space-y-4">
                  <PlusInlinePrompt
                    title="Saved search limit reached (1 on Free)"
                    description="Free includes 1 active search alert. Upgrade to Plus for unlimited saved searches and real-time Instant alerts."
                    currency={currency}
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setSaveModalOpen(false)}
                      className="rounded-full px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
                    >
                      Close
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <label className="mt-4 block">
                    <span className="text-xs font-medium text-foreground/80">Search name</span>
                    <input
                      type="text"
                      value={searchName}
                      onChange={(e) => setSearchName(e.target.value)}
                      placeholder={`${query || (currency === 'NGN' ? 'Lagos' : 'Portland')} · ${mode === 'rent' ? 'Rentals' : 'Homes'}`}
                      className="mt-1.5 w-full rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-base text-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-sm"
                    />
                  </label>

                  <div className="mt-4">
                    <span className="text-xs font-medium text-foreground/80">Alert frequency</span>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {(['instant', 'daily', 'weekly'] as const).map((f) => {
                        const locked = f === 'instant' && !limits.allowInstantAlerts
                        return (
                          <button
                            key={f}
                            type="button"
                            onClick={() => {
                              haptic.tap()
                              if (locked) {
                                setInstantPlusHint(true)
                                return
                              }
                              setInstantPlusHint(false)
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
                            {locked && <span className="ml-1 text-[10px] text-[#1f74d1]">✦</span>}
                          </button>
                        )
                      })}
                    </div>
                    {instantPlusHint && (
                      <PlusInlinePrompt
                        className="mt-3"
                        title="Instant alerts are a Plus feature"
                        description="Beat the crowd with real-time alerts the moment a matching home drops. Daily & Weekly digests stay free."
                        currency={currency}
                        onDismiss={() => setInstantPlusHint(false)}
                      />
                    )}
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
                </>
              )}
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}

export default function SearchPage() {
  return (
    <Suspense>
      <SearchContent />
    </Suspense>
  )
}
