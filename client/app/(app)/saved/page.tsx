'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { AnimatePresence, motion } from 'motion/react'
import { ConfirmModal } from '@/components/ui/confirm-modal'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PlusInlinePrompt } from '@/components/ui/plus-inline-prompt'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { getPlanLimits } from '@/lib/entitlements'
import { formatListingPrice } from '@/lib/format'
import { getListingHref, getSavedSearchHref } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

export default function SavedPage() {
  const {
    user,
    listings,
    savedIds,
    savedNotes,
    collections,
    savedSearches,
    toggleSaveListing,
    updateSavedNote,
    createCollection,
    deleteCollection,
    toggleListingInCollection,
    addSavedSearch,
    deleteSavedSearch,
  } = useHouseIWant()

  const currency = user.currency ?? 'USD'
  const limits = getPlanLimits(user)
  const [plusPrompt, setPlusPrompt] = useState<{ title: string; description: string } | null>(null)

  const [activeCollectionId, setActiveCollectionId] = useState<string>('all')
  const [creatingCollection, setCreatingCollection] = useState(false)
  const [newCollectionName, setNewCollectionName] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [compareOpen, setCompareOpen] = useState(false)
  const [openNoteId, setOpenNoteId] = useState<string | null>(null)
  const [openColMenuId, setOpenColMenuId] = useState<string | null>(null)
  const [bulkColMenuOpen, setBulkColMenuOpen] = useState(false)
  const [shareCopied, setShareCopied] = useState(false)
  const [alertCreated, setAlertCreated] = useState(false)
  const [pendingConfirm, setPendingConfirm] = useState<null | {
    title: string
    description: string
    confirmLabel: string
    action: () => void
  }>(null)

  // Close collection popovers when clicking anywhere outside or pressing Escape
  useEffect(() => {
    if (!openColMenuId && !bulkColMenuOpen) return
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target?.closest('[data-col-menu]')) {
        setOpenColMenuId(null)
        setBulkColMenuOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenColMenuId(null)
        setBulkColMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openColMenuId, bulkColMenuOpen])

  const savedListings = useMemo(
    () => listings.filter((l) => savedIds.includes(l.id)),
    [listings, savedIds],
  )

  const activeCollection = useMemo(
    () => collections.find((c) => c.id === activeCollectionId) ?? null,
    [collections, activeCollectionId],
  )

  const visibleListings = useMemo(() => {
    if (activeCollectionId === 'all' || !activeCollection) return savedListings
    return savedListings.filter((l) => activeCollection.listingIds.includes(l.id))
  }, [savedListings, activeCollectionId, activeCollection])

  const compareListings = useMemo(
    () => savedListings.filter((l) => selectedIds.includes(l.id)).slice(0, limits.maxCompareHomes),
    [savedListings, selectedIds, limits.maxCompareHomes],
  )

  const allCompareAmenities = useMemo(() => {
    const set = new Set<string>()
    compareListings.forEach((l) => l.amenities.forEach((a) => set.add(a)))
    return Array.from(set).slice(0, 8)
  }, [compareListings])

  const toggleSelect = (id: string) => {
    haptic.tap()
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id)
      if (prev.length >= limits.maxCompareHomes) {
        setPlusPrompt({
          title: `Compare up to ${limits.maxCompareHomes} homes on Free`,
          description:
            'Upgrade to Plus to compare up to 4 homes side-by-side across price, dues, amenities, and specs.',
        })
        return prev
      }
      return [...prev, id]
    })
  }

  const handleCreateCollection = (e: React.FormEvent) => {
    e.preventDefault()
    if (collections.length >= limits.maxCollections) {
      setCreatingCollection(false)
      setPlusPrompt({
        title: `Free includes ${limits.maxCollections} custom collection`,
        description:
          'Upgrade to Plus to organise saved homes into unlimited collections and shareable shortlists.',
      })
      return
    }
    const trimmed = newCollectionName.trim()
    if (!trimmed) return
    haptic.success()
    createCollection(trimmed)
    setNewCollectionName('')
    setCreatingCollection(false)
  }

  const handleBulkRemove = () => {
    haptic.step()
    selectedIds.forEach((id) => {
      if (activeCollection) {
        toggleListingInCollection(activeCollection.id, id)
      } else {
        toggleSaveListing(id)
      }
    })
    setSelectedIds([])
    setCompareOpen(false)
  }

  const handleBulkAddToCollection = (collectionId: string) => {
    haptic.success()
    const target = collections.find((c) => c.id === collectionId)
    if (!target) return
    selectedIds.forEach((id) => {
      if (!target.listingIds.includes(id)) {
        toggleListingInCollection(collectionId, id)
      }
    })
    setBulkColMenuOpen(false)
  }

  const handleCreateAlertFromSaved = () => {
    if (visibleListings.length === 0) return
    if (savedSearches.length >= limits.maxSavedSearches) {
      haptic.tap()
      setPlusPrompt({
        title: `Free includes ${limits.maxSavedSearches} active search alert`,
        description:
          'Upgrade to Plus for unlimited saved search alerts and Instant notifications when matching homes list.',
      })
      return
    }
    haptic.success()
    const first = visibleListings[0]
    const maxPrice = Math.max(...visibleListings.map((l) => l.price))
    addSavedSearch({
      name: activeCollection
        ? `${activeCollection.name} alert`
        : `Similar to ${visibleListings.length} saved homes`,
      mode: first.mode,
      currency: first.currency ?? currency,
      query: first.city,
      maxPrice,
      minBeds: Math.min(...visibleListings.map((l) => l.beds)),
      alertFrequency: 'daily',
    })
    setAlertCreated(true)
    window.setTimeout(() => setAlertCreated(false), 2600)
  }

  const shareTitle = activeCollection ? activeCollection.name : 'Saved shortlist'

  const handleCopyShareLink = () => {
    if (visibleListings.length === 0) return
    const idsParam = visibleListings.map((l) => l.id).join(',')
    const path = `/saved/shared?title=${encodeURIComponent(shareTitle)}&ids=${encodeURIComponent(idsParam)}`
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}${path}`
        : `https://houseiwant.com${path}`
    void navigator.clipboard?.writeText(url).catch(() => {})
    haptic.success()
    setShareCopied(true)
    window.setTimeout(() => setShareCopied(false), 1800)
  }

  return (
    <>
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/[0.06] pb-6">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
            Saved homes
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Organise your shortlist, keep private notes, and compare homes side by side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={handleCreateAlertFromSaved}
            disabled={visibleListings.length === 0}
            aria-label={alertCreated ? 'Alert created' : 'Create alert from saved homes'}
            title={alertCreated ? 'Alert created' : 'Create alert'}
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full transition-colors disabled:opacity-40',
              alertCreated
                ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                : 'bg-white text-foreground/70 ring-1 ring-black/[0.08] hover:bg-[#EAF4FF]/60 hover:text-[#1f74d1] hover:ring-[#62B2FE]/40',
            )}
          >
            {alertCreated ? (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            )}
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={handleCopyShareLink}
            disabled={visibleListings.length === 0}
            aria-label={shareCopied ? 'Share link copied' : 'Copy shareable collection link'}
            title={shareCopied ? 'Link copied' : 'Copy shareable link'}
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full transition-colors disabled:opacity-40',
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

          {selectedIds.length >= 2 && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                haptic.step()
                setCompareOpen((v) => !v)
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors',
                compareOpen
                  ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/50'
                  : 'bg-[#62B2FE]/15 text-[#1f74d1] ring-1 ring-[#62B2FE]/35 hover:bg-[#EAF4FF]',
              )}
            >
              {compareOpen
                ? 'Back to grid'
                : `Compare (${Math.min(selectedIds.length, limits.maxCompareHomes)})`}
            </motion.button>
          )}
        </div>
      </div>

      {plusPrompt && (
        <PlusInlinePrompt
          className="mt-4"
          title={plusPrompt.title}
          description={plusPrompt.description}
          currency={currency}
          onDismiss={() => setPlusPrompt(null)}
        />
      )}

      {/* Collections filter strip */}
      <div data-tour="saved-collections" className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            haptic.tap()
            setActiveCollectionId('all')
            setCompareOpen(false)
          }}
          className={cn(
            'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
            activeCollectionId === 'all'
              ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
              : 'bg-white/80 text-foreground/70 ring-1 ring-black/[0.07] hover:text-foreground',
          )}
        >
          All saved
          <span className="ml-1.5 opacity-70 tabular-nums">{savedListings.length}</span>
        </button>

        {collections.map((col) => {
          const count = col.listingIds.filter((id) => savedIds.includes(id)).length
          const isActive = activeCollectionId === col.id
          return (
            <div key={col.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => {
                  haptic.tap()
                  setActiveCollectionId(col.id)
                  setCompareOpen(false)
                }}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                    : 'bg-white/80 text-foreground/70 ring-1 ring-black/[0.07] hover:text-foreground',
                )}
              >
                {col.name}
                <span className="opacity-70 tabular-nums">{count}</span>
              </button>
              {isActive && (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    haptic.tap()
                    setPendingConfirm({
                      title: `Delete “${col.name}” collection?`,
                      description:
                        'This removes the collection folder. Your saved homes will remain in All saved.',
                      confirmLabel: 'Delete collection',
                      action: () => {
                        deleteCollection(col.id)
                        setActiveCollectionId('all')
                      },
                    })
                  }}
                  aria-label={`Delete ${col.name} collection`}
                  title="Delete collection"
                  className="ml-1 flex h-6 w-6 items-center justify-center rounded-full bg-red-50/70 text-[#d9435f] transition-colors hover:bg-red-100/80"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </motion.button>
              )}
            </div>
          )
        })}

        {creatingCollection ? (
          <form onSubmit={handleCreateCollection} className="inline-flex items-center gap-1.5">
            <input
              type="text"
              autoFocus
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              placeholder="Collection name"
              className="w-40 rounded-full border border-[#62B2FE]/50 bg-white px-3.5 py-1 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground sm:text-xs"
            />
            <button
              type="submit"
              className="rounded-full bg-[#EAF4FF] px-3 py-1.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingCollection(false)
                setNewCollectionName('')
              }}
              className="px-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              haptic.tap()
              setCreatingCollection(true)
            }}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-black/[0.04] hover:text-foreground"
          >
            + New collection
          </button>
        )}
      </div>

      {/* Bulk actions bar */}
      <AnimatePresence>
        {selectedIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-black/[0.06] py-3"
          >
            <div className="flex items-center gap-3 text-xs">
              <span className="font-medium text-foreground tabular-nums">
                {selectedIds.length} selected
              </span>
              {selectedIds.length > 4 && (
                <span className="text-muted-foreground">
                  (first 4 used for side-by-side comparison)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    haptic.step()
                    setCompareOpen((v) => !v)
                  }}
                  className="rounded-full bg-[#EAF4FF] px-3.5 py-1.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/45 transition-colors"
                >
                  {compareOpen ? 'Exit compare' : `Compare (${Math.min(selectedIds.length, 4)})`}
                </button>
              )}

              {collections.length > 0 && (
                <div className="relative" data-col-menu>
                  <button
                    type="button"
                    onClick={() => {
                      haptic.tap()
                      setBulkColMenuOpen((v) => !v)
                    }}
                    className="rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-foreground/80 ring-1 ring-black/[0.08] hover:text-foreground"
                  >
                    Add to collection
                  </button>
                  <AnimatePresence>
                    {bulkColMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        className="absolute right-0 z-30 mt-2 w-48 rounded-2xl border border-black/[0.08] bg-white p-1.5 shadow-lg"
                      >
                        {collections.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleBulkAddToCollection(c.id)}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-foreground/80 hover:bg-[#EAF4FF]/60 hover:text-[#1f74d1]"
                          >
                            <span className="truncate">{c.name}</span>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              <motion.button
                type="button"
                whileHover={{ y: -1, scale: 1.01 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  haptic.tap()
                  setPendingConfirm({
                    title: activeCollection
                      ? `Remove ${selectedIds.length} from “${activeCollection.name}”?`
                      : `Remove ${selectedIds.length} saved ${selectedIds.length === 1 ? 'home' : 'homes'}?`,
                    description: activeCollection
                      ? 'The selected homes will be removed from this collection.'
                      : 'The selected homes will be removed from your saved list.',
                    confirmLabel: 'Remove',
                    action: handleBulkRemove,
                  })
                }}
                className="rounded-full bg-red-50/80 px-3.5 py-1.5 text-xs font-medium text-[#d9435f] ring-1 ring-red-200/70 transition-colors hover:bg-red-100/80"
              >
                {activeCollection ? 'Remove from collection' : 'Remove saved'}
              </motion.button>

              <button
                type="button"
                onClick={() => {
                  haptic.tap()
                  setSelectedIds([])
                  setCompareOpen(false)
                }}
                className="px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
              >
                Clear
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main content: Side-by-Side Comparison OR Saved Grid */}
      {compareOpen && compareListings.length >= 2 ? (
        <section aria-label="Side-by-side property comparison" className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-medium text-foreground">
                Side-by-side comparison
              </h2>
              <p className="text-xs text-muted-foreground">
                Comparing {compareListings.length} saved properties across key details and your private notes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                haptic.tap()
                setCompareOpen(false)
              }}
              className="link-fill text-xs font-medium"
            >
              ← Return to saved grid
            </button>
          </div>

          <div className="thin-scroll overflow-x-auto pb-4">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-black/[0.08] align-top">
                  <th className="w-40 py-4 pr-4 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                    Property
                  </th>
                  {compareListings.map((item) => (
                    <th key={item.id} className="min-w-[200px] px-3 py-4 font-normal">
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-muted">
                        <Image
                          src={item.images[0].url}
                          alt={item.images[0].alt}
                          fill
                          loading="eager"
                          sizes="260px"
                          className="object-cover"
                        />
                      </div>
                      <div className="mt-3 flex items-start justify-between gap-2">
                        <Link
                          href={getListingHref(item.id, { status: item.status })}
                          className="link-fill text-sm font-medium text-foreground"
                        >
                          {item.address}
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            const next = selectedIds.filter((id) => id !== item.id)
                            setSelectedIds(next)
                            if (next.length < 2) setCompareOpen(false)
                          }}
                          aria-label={`Remove ${item.address} from comparison`}
                          className="text-xs text-muted-foreground hover:text-foreground"
                        >
                          ×
                        </button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {item.neighborhood}, {item.city}
                      </p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] text-sm">
                <tr>
                  <td className="py-3.5 pr-4 text-xs font-medium text-muted-foreground">Price</td>
                  {compareListings.map((item) => {
                    const dropped =
                      item.previousPrice !== undefined && item.previousPrice > item.price
                    return (
                      <td key={item.id} className="px-3 py-3.5">
                        <span className="font-semibold text-foreground tabular-nums">
                          {formatListingPrice(item.price, item.mode, currency, item.currency)}
                        </span>
                        {dropped && (
                          <span className="ml-2 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                            Price reduced
                          </span>
                        )}
                      </td>
                    )
                  })}
                </tr>

                <tr>
                  <td className="py-3.5 pr-4 text-xs font-medium text-muted-foreground">Listing type</td>
                  {compareListings.map((item) => (
                    <td key={item.id} className="px-3 py-3.5 capitalize text-foreground/85">
                      {item.mode === 'rent' ? 'For rent' : 'For sale'} · {item.propertyType}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 pr-4 text-xs font-medium text-muted-foreground">Bedrooms / Baths</td>
                  {compareListings.map((item) => (
                    <td key={item.id} className="px-3 py-3.5 tabular-nums text-foreground/85">
                      {item.beds} bed · {item.baths} bath
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 pr-4 text-xs font-medium text-muted-foreground">Living area</td>
                  {compareListings.map((item) => (
                    <td key={item.id} className="px-3 py-3.5 tabular-nums text-foreground/85">
                      {item.sqft.toLocaleString()} sqft
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 pr-4 text-xs font-medium text-muted-foreground">Year built</td>
                  {compareListings.map((item) => (
                    <td key={item.id} className="px-3 py-3.5 tabular-nums text-foreground/85">
                      {item.yearBuilt}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 pr-4 text-xs font-medium text-muted-foreground">
                    Service / estate dues
                  </td>
                  {compareListings.map((item) => (
                    <td key={item.id} className="px-3 py-3.5 tabular-nums text-foreground/85">
                      {item.hoaMonthly
                        ? formatListingPrice(item.hoaMonthly, 'rent', currency, item.currency)
                        : 'None listed'}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 pr-4 text-xs font-medium text-muted-foreground">Key amenities</td>
                  {compareListings.map((item) => (
                    <td key={item.id} className="px-3 py-3.5 align-top">
                      <ul className="space-y-1 text-xs text-foreground/80">
                        {allCompareAmenities.map((am) => {
                          const has = item.amenities.includes(am)
                          return (
                            <li
                              key={am}
                              className={cn(
                                'flex items-center gap-1.5',
                                !has && 'text-muted-foreground/45 line-through',
                              )}
                            >
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 rounded-full',
                                  has ? 'bg-[#62B2FE]' : 'bg-black/15',
                                )}
                              />
                              {am}
                            </li>
                          )
                        })}
                      </ul>
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 pr-4 text-xs font-medium text-muted-foreground">Your notes</td>
                  {compareListings.map((item) => (
                    <td key={item.id} className="px-3 py-3.5 align-top text-xs leading-relaxed text-muted-foreground">
                      {savedNotes[item.id] ? savedNotes[item.id] : 'No note added yet.'}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-4 pr-4 text-xs font-medium text-muted-foreground">Next step</td>
                  {compareListings.map((item) => (
                    <td key={item.id} className="px-3 py-4">
                      <Link
                        href={getListingHref(item.id, { status: item.status })}
                        onClick={() => haptic.tap()}
                        className="inline-flex items-center rounded-full bg-[#EAF4FF] px-3.5 py-1.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 transition-colors hover:bg-[#dceeff]"
                      >
                        Open home →
                      </Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : visibleListings.length === 0 ? (
        /* Frameless empty state directly on page background */
        <section className="py-20 text-center">
          <p className="font-serif text-3xl text-foreground/85">
            {activeCollection ? `No homes in “${activeCollection.name}” yet` : 'Nothing saved yet'}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            {activeCollection
              ? 'Assign any saved home to this collection from the All saved view, or explore new listings.'
              : 'Tap the heart beside any home while exploring to keep track of price changes, add private notes, and compare options.'}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            {activeCollection ? (
              <button
                type="button"
                onClick={() => setActiveCollectionId('all')}
                className="rounded-full bg-[#EAF4FF] px-5 py-2.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/45"
              >
                View all saved
              </button>
            ) : (
              <LiquidMetalButton href="/search">Explore homes</LiquidMetalButton>
            )}
          </div>
        </section>
      ) : (
        /* Saved listings grid — unobstructed photography */
        <section className="mt-7 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {visibleListings.map((item, idx) => {
            const isSelected = selectedIds.includes(item.id)
            const dropped =
              item.previousPrice !== undefined && item.previousPrice > item.price
            const noteText = savedNotes[item.id] ?? ''
            const noteExpanded = openNoteId === item.id
            const itemCollections = collections.filter((c) => c.listingIds.includes(item.id))

            return (
              <article key={item.id} className="group flex flex-col">
                {/* Unobstructed photo card */}
                <Link
                  href={getListingHref(item.id, { status: item.status })}
                  onClick={() => haptic.tap()}
                  className={cn(
                    'relative block aspect-[16/10] w-full overflow-hidden rounded-3xl bg-muted transition-all',
                    isSelected && 'ring-2 ring-[#62B2FE] ring-offset-2 ring-offset-[#fafaf8]',
                  )}
                >
                  <Image
                    src={item.images[0].url}
                    alt={item.images[0].alt}
                    fill
                    loading={idx < 3 ? 'eager' : 'lazy'}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.025]"
                  />
                </Link>

                {/* Price + price-change signal + heart below photo */}
                <div className="mt-3.5 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <Link
                      href={getListingHref(item.id, { status: item.status })}
                      className="text-lg font-semibold tracking-tight text-foreground tabular-nums"
                    >
                      {formatListingPrice(item.price, item.mode, currency, item.currency)}
                    </Link>
                    {dropped && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        ↓ Reduced
                      </span>
                    )}
                    {item.status === 'under_offer' && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                        Under offer
                      </span>
                    )}
                    {(item.status === 'sold' || item.status === 'rented' || item.status === 'expired') && (
                      <span className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[11px] font-medium capitalize text-muted-foreground">
                        {item.status === 'expired' ? 'Off market' : item.status}
                      </span>
                    )}
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.85 }}
                    onClick={() => {
                      haptic.tap()
                      toggleSaveListing(item.id)
                      setSelectedIds((prev) => prev.filter((id) => id !== item.id))
                    }}
                    aria-label={`Remove ${item.address} from saved`}
                    title="Unsave home"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#e15c76] transition-colors hover:bg-red-50/70"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" stroke="currentColor" strokeWidth={1.6} aria-hidden>
                      <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.1a4.3 4.3 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20Z" />
                    </svg>
                  </motion.button>
                </div>

                {/* Address & specs */}
                <Link
                  href={getListingHref(item.id, { status: item.status })}
                  className="mt-0.5 text-sm font-medium text-foreground/90 transition-colors hover:text-[#1f74d1]"
                >
                  {item.address}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {item.neighborhood}, {item.city} · {item.beds} bd · {item.baths} ba ·{' '}
                  {item.sqft.toLocaleString()} sqft
                </p>

                {/* Quiet inline controls: Compare + Collection + Note */}
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-black/[0.06] pt-3">
                  <button
                    type="button"
                    onClick={() => toggleSelect(item.id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                      isSelected
                        ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                        : 'text-muted-foreground ring-1 ring-black/[0.07] hover:text-foreground',
                    )}
                  >
                    <span
                      className={cn(
                        'h-2.5 w-2.5 rounded-full border transition-colors',
                        isSelected
                          ? 'border-[#1f74d1] bg-[#62B2FE]'
                          : 'border-black/25 bg-transparent',
                      )}
                    />
                    {isSelected ? 'Selected' : 'Compare'}
                  </button>

                  {/* Collection assign popover */}
                  <div className="relative" data-col-menu>
                    <button
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setOpenColMenuId((cur) => (cur === item.id ? null : item.id))
                      }}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-muted-foreground ring-1 ring-black/[0.07] transition-colors hover:text-foreground"
                    >
                      {itemCollections.length > 0
                        ? `${itemCollections[0].name}${itemCollections.length > 1 ? ` +${itemCollections.length - 1}` : ''}`
                        : 'Collection'}
                    </button>

                    <AnimatePresence>
                      {openColMenuId === item.id && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 4 }}
                          className="absolute left-0 z-30 mt-1.5 w-48 rounded-2xl border border-black/[0.08] bg-white p-1.5 shadow-lg"
                        >
                          {collections.length === 0 ? (
                            <p className="px-3 py-2 text-xs text-muted-foreground">
                              Create a collection above first.
                            </p>
                          ) : (
                            collections.map((col) => {
                              const checked = col.listingIds.includes(item.id)
                              return (
                                <button
                                  key={col.id}
                                  type="button"
                                  onClick={() => {
                                    haptic.tap()
                                    toggleListingInCollection(col.id, item.id)
                                  }}
                                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-foreground/80 hover:bg-[#EAF4FF]/60 hover:text-[#1f74d1]"
                                >
                                  <span className="truncate">{col.name}</span>
                                  {checked && <span className="text-[#1f74d1]">✓</span>}
                                </button>
                              )
                            })
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => {
                      haptic.tap()
                      setOpenNoteId((cur) => (cur === item.id ? null : item.id))
                    }}
                    aria-label={noteText ? 'Edit private note' : 'Add private note'}
                    title={noteText ? 'Edit note' : 'Add note'}
                    className={cn(
                      'ml-auto flex h-7 w-7 items-center justify-center rounded-full transition-colors',
                      noteText
                        ? 'bg-[#EAF4FF] text-[#1f74d1]'
                        : 'text-muted-foreground hover:bg-black/[0.04] hover:text-foreground',
                    )}
                  >
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  </motion.button>
                </div>

                {/* Inline private note preview or editor */}
                {noteExpanded ? (
                  <div className="mt-2.5">
                    <textarea
                      rows={2}
                      defaultValue={noteText}
                      autoFocus
                      placeholder="Add a private note (only visible to you)..."
                      onBlur={(e) => {
                        updateSavedNote(item.id, e.target.value.trim())
                        haptic.tap()
                        setOpenNoteId(null)
                      }}
                      className="w-full resize-none rounded-xl border border-[#62B2FE]/45 bg-white/90 px-3 py-2 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground sm:text-xs"
                    />
                  </div>
                ) : noteText ? (
                  <button
                    type="button"
                    onClick={() => setOpenNoteId(item.id)}
                    className="mt-2 text-left text-xs leading-relaxed text-muted-foreground transition-colors hover:text-foreground"
                  >
                    “{noteText}”
                  </button>
                ) : null}
              </article>
            )
          })}
        </section>
      )}

      {/* Saved Searches & Alerts */}
      <section className="mt-14 border-t border-black/[0.07] pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-foreground">Saved searches & alerts</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Get notified when matching listings arrive or prices drop.
            </p>
          </div>
          <Link href="/search" className="link-fill text-xs font-medium">
            New search →
          </Link>
        </div>

        {savedSearches.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">
            No saved search alerts yet. Save any search from Explore or tap the bell icon above to create one.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {savedSearches.map((s) => (
              <div
                key={s.id}
                className="flex flex-col justify-between border-t border-black/[0.07] pt-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={getSavedSearchHref(s)}
                      onClick={() => haptic.tap()}
                      className="link-fill text-sm font-medium text-foreground"
                    >
                      {s.name}
                    </Link>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {s.mode === 'rent' ? 'Rent' : 'Buy'}
                      {s.query ? ` · ${s.query}` : ''}
                      {s.maxPrice
                        ? ` · Up to ${formatListingPrice(s.maxPrice, s.mode, currency, s.currency ?? 'USD')}`
                        : ''}
                      {s.minBeds ? ` · ${s.minBeds}+ beds` : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Link
                      href={getSavedSearchHref(s)}
                      onClick={() => haptic.tap()}
                      aria-label={`Open ${s.name}`}
                      title="View matches"
                      className="flex h-7 w-7 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M7 17 17 7" />
                        <path d="M7 7h10v10" />
                      </svg>
                    </Link>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.88 }}
                      onClick={() => {
                        haptic.tap()
                        deleteSavedSearch(s.id)
                      }}
                      aria-label={`Delete alert ${s.name}`}
                      title="Remove alert"
                      className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-red-50 hover:text-[#e15c76]"
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M3 6h18" />
                        <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                      </svg>
                    </motion.button>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#62B2FE]" />
                  <span className="capitalize">{s.alertFrequency} alerts</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'Confirm'}
        tone="destructive"
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          pendingConfirm?.action()
          setPendingConfirm(null)
        }}
      />
    </>
  )
}
