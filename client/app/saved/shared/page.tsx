'use client'

import { Suspense, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'motion/react'
import { BrandName } from '@/components/ui/logo'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { UserAvatar } from '@/components/ui/user-avatar'
import { useApiQuery } from '@/lib/api/use-query'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { formatListingPrice } from '@/lib/format'
import { getListingHref } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import type { Listing } from '@/lib/data/types'
import { cn } from '@/lib/utils'

function SharedCollectionContent() {
  const router = useRouter()
  const params = useSearchParams()
  const { hydrated, isAuthenticated, user, listings, savedIdSet, toggleSaveListing } =
    useHouseIWant()
  const currency = user.currency ?? 'USD'

  const title = params.get('title')?.trim() || 'Shared shortlist'
  const rawIds = params.get('ids') ?? ''
  const [savedAllDone, setSavedAllDone] = useState(false)
  const [copied, setCopied] = useState(false)

  const idList = useMemo(
    () =>
      rawIds
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [rawIds],
  )

  // Public server fetch for shared shortlists so independent visitors see listings even when logged out
  const { data: remoteShared, isLoading } = useApiQuery<{ items: Listing[] }>(
    idList.length > 0 ? `/api/listings?ids=${encodeURIComponent(idList.join(','))}` : null,
    {
      enabled: idList.length > 0,
      staleTimeMs: 30_000,
    },
  )

  const sharedListings = useMemo(() => {
    if (idList.length === 0) return []
    const merged = new Map<string, Listing>()
    listings.forEach((l) => merged.set(l.id, l))
    ;(remoteShared?.items ?? []).forEach((l) => merged.set(l.id, l))
    return idList.map((id) => merged.get(id)).filter((l): l is Listing => Boolean(l))
  }, [idList, listings, remoteShared])

  const requireAuthOrRun = (fn: () => void) => {
    if (!isAuthenticated) {
      haptic.tap()
      const currentPath = `/saved/shared?${params.toString()}`
      router.push(`/login?next=${encodeURIComponent(currentPath)}`)
      return
    }
    fn()
  }

  const handleSaveAll = () => {
    requireAuthOrRun(() => {
      haptic.success()
      sharedListings.forEach((item) => {
        if (!savedIdSet.has(item.id)) {
          toggleSaveListing(item.id)
        }
      })
      setSavedAllDone(true)
      window.setTimeout(() => setSavedAllDone(false), 2400)
    })
  }

  const handleCopy = () => {
    if (typeof window !== 'undefined') {
      void navigator.clipboard?.writeText(window.location.href).catch(() => {})
    }
    haptic.success()
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-[#fafaf8]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2">
            <BrandName className="text-base" />
          </Link>

          <div className="flex items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={handleCopy}
              aria-label={copied ? 'Link copied' : 'Copy share link'}
              title={copied ? 'Link copied' : 'Copy link'}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                copied
                  ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                  : 'bg-white text-foreground/70 ring-1 ring-black/[0.08] hover:text-[#1f74d1]',
              )}
            >
              {copied ? (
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

            {hydrated && isAuthenticated ? (
              <Link
                href={user.isAdmin ? '/admin' : '/saved'}
                onClick={() => haptic.tap()}
                className="inline-flex items-center gap-2 rounded-full bg-white py-1 pl-1.5 pr-3.5 text-xs font-medium text-foreground ring-1 ring-black/[0.08] transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
              >
                <UserAvatar
                  name={user.name}
                  avatarUrl={user.avatarUrl}
                  isPlus={!user.isAdmin && user.subscription?.plan === 'plus'}
                  size="sm"
                />
                <span>{user.isAdmin ? 'Admin Console' : 'My Saved'} →</span>
              </Link>
            ) : (
              <Link
                href="/login"
                onClick={() => haptic.tap()}
                className="rounded-full bg-[#EAF4FF] px-3.5 py-1.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 transition-colors hover:bg-[#dceeff]"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/[0.06] pb-6">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#1f74d1]">
              Shared collection
            </p>
            <h1 className="mt-1 text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {sharedListings.length} {sharedListings.length === 1 ? 'home' : 'homes'} shared via{' '}
              <BrandName />
            </p>
          </div>

          {sharedListings.length > 0 && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleSaveAll}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors',
                savedAllDone
                  ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                  : 'bg-white text-foreground/85 ring-1 ring-black/[0.09] hover:border-[#62B2FE]/50 hover:text-[#1f74d1]',
              )}
            >
              {savedAllDone
                ? 'Saved to your shortlist ✓'
                : isAuthenticated
                  ? 'Save all to my shortlist'
                  : 'Sign in to save shortlist'}
            </motion.button>
          )}
        </div>

        {isLoading && sharedListings.length === 0 ? (
          <div className="mt-8">
            <PageSkeleton variant="grid" />
          </div>
        ) : sharedListings.length === 0 ? (
          <section className="py-20 text-center">
            <p className="font-serif text-3xl text-foreground/85">This shared list is empty</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              The link may be incomplete or the shared homes are no longer listed.
            </p>
            <div className="mt-6 flex justify-center">
              <LiquidMetalButton href="/">Back to HOUSEIWANT</LiquidMetalButton>
            </div>
          </section>
        ) : (
          <section className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {sharedListings.map((item, idx) => {
              const isSaved = isAuthenticated && savedIdSet.has(item.id)
              const detailHref = isAuthenticated
                ? getListingHref(item.id, { status: item.status })
                : `/login?next=${encodeURIComponent(getListingHref(item.id, { status: item.status }))}`
              return (
                <article key={item.id} className="group flex flex-col">
                  <Link
                    href={detailHref}
                    onClick={() => haptic.tap()}
                    className="relative block aspect-[16/10] w-full overflow-hidden rounded-3xl bg-muted"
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

                  <div className="mt-3.5 flex items-center justify-between gap-2">
                    <Link
                      href={detailHref}
                      className="text-lg font-semibold tracking-tight text-foreground tabular-nums"
                    >
                      {formatListingPrice(item.price, item.mode, currency, item.currency)}
                    </Link>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.85 }}
                      onClick={() =>
                        requireAuthOrRun(() => {
                          haptic.step()
                          toggleSaveListing(item.id)
                        })
                      }
                      aria-label={isSaved ? 'Remove from saved' : 'Save home'}
                      title={isSaved ? 'Saved' : 'Save home'}
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                        isSaved
                          ? 'text-[#e15c76] hover:bg-red-50/70'
                          : 'text-foreground/45 hover:bg-black/[0.04] hover:text-[#e15c76]',
                      )}
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.7} aria-hidden>
                        <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.1a4.3 4.3 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20Z" />
                      </svg>
                    </motion.button>
                  </div>

                  <Link
                    href={detailHref}
                    className="mt-0.5 text-sm font-medium text-foreground/90 transition-colors hover:text-[#1f74d1]"
                  >
                    {item.address}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {item.neighborhood}, {item.city} · {item.beds} bd · {item.baths} ba ·{' '}
                    {item.sqft.toLocaleString()} sqft
                  </p>
                </article>
              )
            })}
          </section>
        )}
      </main>
    </div>
  )
}

export default function SharedCollectionPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8">
          <PageSkeleton variant="grid" />
        </div>
      }
    >
      <SharedCollectionContent />
    </Suspense>
  )
}
