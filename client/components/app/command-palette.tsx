'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { useHouseIWant } from '@/lib/store/houseiwant-store'

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

const PAGES = [
  { label: 'Dashboard', hint: 'Overview & next actions', href: '/dashboard' },
  { label: 'Search / Explore', hint: 'Buy & Rent listings with map', href: '/search' },
  { label: 'Saved Properties', hint: 'Collections, notes & comparison', href: '/saved' },
  { label: 'Activity & Offers', hint: 'Track offers & rental applications', href: '/activity' },
  { label: 'Messages', hint: 'Private conversations', href: '/messages' },
  { label: 'Documents', hint: 'Files & e-signature status', href: '/documents' },
  { label: 'My Listings', hint: 'Seller & landlord workspace', href: '/my-listings' },
  { label: 'Account & Settings', hint: 'Profile, alerts & security', href: '/account' },
  { label: 'Help Centre', hint: 'Guides & support tickets', href: '/help' },
  { label: 'Admin Back-Office', hint: 'Moderation, users & analytics', href: '/admin' },
]

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter()
  const { listings, conversations } = useHouseIWant()
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const q = query.trim().toLowerCase()

  const matchedPages = useMemo(
    () =>
      PAGES.filter(
        (p) => !q || p.label.toLowerCase().includes(q) || p.hint.toLowerCase().includes(q),
      ).slice(0, 5),
    [q],
  )

  const matchedListings = useMemo(
    () =>
      listings
        .filter(
          (l) =>
            !q ||
            l.title.toLowerCase().includes(q) ||
            l.address.toLowerCase().includes(q) ||
            l.neighborhood.toLowerCase().includes(q),
        )
        .slice(0, 4),
    [listings, q],
  )

  const matchedThreads = useMemo(
    () =>
      conversations
        .filter((c) => !q || c.counterpartyName.toLowerCase().includes(q))
        .slice(0, 3),
    [conversations, q],
  )

  const go = (href: string) => {
    onClose()
    router.push(href)
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh]"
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
                placeholder="Search homes, pages, or conversations..."
                className="w-full bg-transparent text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-sm"
              />
              <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                ESC
              </kbd>
            </div>

            <div className="thin-scroll max-h-[60vh] overflow-y-auto p-3">
              {matchedListings.length > 0 && (
                <div className="mb-3">
                  <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    Properties
                  </p>
                  {matchedListings.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => go(`/listing/${l.id}`)}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-brand-tint/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{l.title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {l.address} · {l.neighborhood}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-medium text-brand-ink">
                        ${l.price.toLocaleString()}
                        {l.mode === 'rent' ? '/mo' : ''}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {matchedPages.length > 0 && (
                <div className="mb-3">
                  <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    Workspace
                  </p>
                  {matchedPages.map((p) => (
                    <button
                      key={p.href}
                      type="button"
                      onClick={() => go(p.href)}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-muted/80"
                    >
                      <span className="text-sm font-medium text-foreground">{p.label}</span>
                      <span className="text-xs text-muted-foreground">{p.hint}</span>
                    </button>
                  ))}
                </div>
              )}

              {matchedThreads.length > 0 && (
                <div>
                  <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    Messages
                  </p>
                  {matchedThreads.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => go('/messages')}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-muted/80"
                    >
                      <span className="text-sm font-medium text-foreground">
                        {c.counterpartyName}
                      </span>
                      <span className="text-xs text-muted-foreground">{c.lastActivity}</span>
                    </button>
                  ))}
                </div>
              )}

              {matchedListings.length === 0 &&
                matchedPages.length === 0 &&
                matchedThreads.length === 0 && (
                  <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                    No matches for &ldquo;{query}&rdquo;. Try searching by neighborhood or page name.
                  </p>
                )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
