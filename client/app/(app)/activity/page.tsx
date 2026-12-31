'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { motion } from 'motion/react'
import { ConfirmModal } from '@/components/ui/confirm-modal'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { formatListingPrice } from '@/lib/format'
import { getOfferHref } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import type { TransactionItem, TransactionKind, TransactionStatus } from '@/lib/data/types'
import { cn } from '@/lib/utils'

const STATUS_META: Record<
  TransactionStatus,
  { label: string; dot: string; badge: string; stepIndex: number }
> = {
  inquiry_sent: {
    label: 'Inquiry sent',
    dot: 'bg-[#62B2FE]',
    badge: 'bg-[#EAF4FF] text-[#1f74d1]',
    stepIndex: 0,
  },
  submitted: {
    label: 'Submitted',
    dot: 'bg-[#62B2FE]',
    badge: 'bg-[#EAF4FF] text-[#1f74d1]',
    stepIndex: 0,
  },
  under_review: {
    label: 'Under review',
    dot: 'bg-[#62B2FE]',
    badge: 'bg-[#EAF4FF] text-[#1f74d1]',
    stepIndex: 1,
  },
  countered: {
    label: 'Counter-offer',
    dot: 'bg-amber-400',
    badge: 'bg-amber-50 text-amber-800',
    stepIndex: 2,
  },
  accepted: {
    label: 'Accepted',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700',
    stepIndex: 3,
  },
  off_platform: {
    label: 'Continuing directly',
    dot: 'bg-[#62B2FE]',
    badge: 'bg-[#EAF4FF] text-[#1f74d1]',
    stepIndex: 3,
  },
  completed: {
    label: 'Completed',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700',
    stepIndex: 5,
  },
  withdrawn: {
    label: 'Withdrawn',
    dot: 'bg-black/30',
    badge: 'bg-black/[0.05] text-muted-foreground',
    stepIndex: -1,
  },
  declined: {
    label: 'Declined',
    dot: 'bg-red-400',
    badge: 'bg-red-50 text-[#e15c76]',
    stepIndex: -1,
  },
}

const KIND_LABEL: Record<TransactionKind, string> = {
  offer: 'Purchase offer',
  rental_application: 'Rental application',
  inquiry: 'Inquiry',
}

function getMilestones(tx: TransactionItem) {
  const isRent = tx.kind === 'rental_application'
  return [
    {
      title: isRent ? 'Application submitted' : 'Offer submitted',
      detail: tx.versions[0]
        ? `v1 submitted by ${tx.versions[0].createdBy} · ${tx.versions[0].createdAt}`
        : 'Initial terms shared on HOUSEIWANT',
    },
    {
      title: isRent ? 'Landlord & document review' : 'Seller & document review',
      detail: isRent
        ? 'Reviewing income proof, references, and lease dates.'
        : 'Reviewing terms, proof of funds / pre-approval, and contingencies.',
    },
    {
      title: isRent ? 'Terms & fee confirmation' : 'Negotiation / counter-offers',
      detail:
        tx.versions.length > 1
          ? `Currently on v${tx.versions.length} · Updated ${tx.updatedAt}`
          : 'Structured versioning keeps every revision clear.',
    },
    {
      title: isRent ? 'Application accepted' : 'Offer accepted',
      detail: 'Both parties confirm agreed terms inside HOUSEIWANT.',
    },
    {
      title: isRent ? 'Lease signing & key handover' : 'Offline inspections, title & closing',
      detail:
        'Completed offline with licensed professionals (HOUSEIWANT tracks status & documents only).',
    },
  ]
}

function ActivityContent() {
  const params = useSearchParams()
  const highlightId = params.get('highlight')

  const { user, listings, transactions, updateTransactionStatus } = useHouseIWant()
  const currency = user.currency ?? 'USD'

  const [kindFilter, setKindFilter] = useState<'all' | TransactionKind>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'closed'>('all')
  const [selectedId, setSelectedId] = useState<string>(highlightId ?? transactions[0]?.id ?? '')
  const [followUpNote, setFollowUpNote] = useState('')
  const [pendingConfirm, setPendingConfirm] = useState<null | {
    title: string
    description: string
    confirmLabel: string
    tone: 'default' | 'destructive'
    action: () => void
  }>(null)

  useEffect(() => {
    if (highlightId && transactions.some((t) => t.id === highlightId)) {
      setSelectedId(highlightId)
    }
  }, [highlightId, transactions])

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (kindFilter !== 'all' && t.kind !== kindFilter) return false
      if (statusFilter === 'active' && (t.status === 'withdrawn' || t.status === 'declined' || t.status === 'completed')) {
        return false
      }
      if (statusFilter === 'closed' && t.status !== 'withdrawn' && t.status !== 'declined' && t.status !== 'accepted' && t.status !== 'completed') {
        return false
      }
      return true
    })
  }, [transactions, kindFilter, statusFilter])

  const selectedTx = useMemo(
    () =>
      filtered.find((t) => t.id === selectedId) ??
      transactions.find((t) => t.id === selectedId) ??
      filtered[0] ??
      null,
    [filtered, transactions, selectedId],
  )

  const selectedListing = useMemo(
    () => (selectedTx ? listings.find((l) => l.id === selectedTx.listingId) ?? null : null),
    [listings, selectedTx],
  )

  const activeCount = transactions.filter(
    (t) => t.status !== 'withdrawn' && t.status !== 'declined',
  ).length
  const attentionCount = transactions.filter((t) => t.status === 'countered').length

  return (
    <>
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/[0.06] pb-6">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
            Activity & transactions
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track every offer, rental application, milestone, and audit update in one clear timeline.
          </p>
        </div>

        <div className="flex items-center gap-6 text-xs">
          <div>
            <span className="text-muted-foreground">Active</span>
            <p className="mt-0.5 text-lg font-semibold text-foreground tabular-nums">
              {activeCount}
            </p>
          </div>
          <div className="h-7 w-px bg-black/[0.07]" />
          <div>
            <span className="text-muted-foreground">Needs reply</span>
            <p className="mt-0.5 text-lg font-semibold text-[#1f74d1] tabular-nums">
              {attentionCount}
            </p>
          </div>
        </div>
      </div>

      {/* Filter pills */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: 'All activity' },
              { id: 'offer', label: 'Offers' },
              { id: 'rental_application', label: 'Rental applications' },
              { id: 'inquiry', label: 'Inquiries' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                haptic.tap()
                setKindFilter(f.id)
              }}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                kindFilter === f.id
                  ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                  : 'bg-white/80 text-foreground/70 ring-1 ring-black/[0.07] hover:text-foreground',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'active', label: 'In progress' },
              { id: 'closed', label: 'Completed' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                haptic.tap()
                setStatusFilter(s.id)
              }}
              className={cn(
                'rounded-full px-3 py-1 text-[11px] font-medium transition-colors',
                statusFilter === s.id
                  ? 'bg-[#EAF4FF] text-[#1f74d1]'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main split: Left filterable list + Right Vertical Milestone Timeline */}
      {filtered.length === 0 ? (
        <section className="py-20 text-center">
          <p className="font-serif text-3xl text-foreground/85">No transactions here yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            When you submit an offer, send a rental application, or start an inquiry on a home, its milestones and audit trail appear here.
          </p>
          <div className="mt-6 flex justify-center">
            <LiquidMetalButton href="/search">Explore homes</LiquidMetalButton>
          </div>
        </section>
      ) : (
        <section className="mt-7 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left 5 cols: Transaction cards */}
          <div className="space-y-3 lg:col-span-5">
            {filtered.map((tx, idx) => {
              const listing = listings.find((l) => l.id === tx.listingId)
              const meta = STATUS_META[tx.status]
              const latest = tx.versions[tx.versions.length - 1]
              const isSelected = selectedTx?.id === tx.id

              return (
                <motion.button
                  key={tx.id}
                  type="button"
                  whileTap={{ scale: 0.99 }}
                  onClick={() => {
                    haptic.tap()
                    setSelectedId(tx.id)
                  }}
                  className={cn(
                    'w-full rounded-2xl border p-4 text-left transition-all',
                    isSelected
                      ? 'border-[#62B2FE]/60 bg-white shadow-[0_16px_38px_-28px_rgba(31,116,209,0.35)]'
                      : 'border-black/[0.06] bg-white/70 hover:border-black/[0.12] hover:bg-white',
                  )}
                >
                  <div className="flex items-start gap-3">
                    {listing && (
                      <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-muted">
                        <Image
                          src={listing.images[0].url}
                          alt={listing.images[0].alt}
                          fill
                          loading={idx < 3 ? 'eager' : 'lazy'}
                          sizes="64px"
                          className="object-cover"
                        />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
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
                          v{tx.versions.length} · {tx.updatedAt}
                        </span>
                      </div>

                      <p className="mt-1.5 truncate text-sm font-medium text-foreground">
                        {listing?.address ?? 'Property transaction'}
                      </p>

                      <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="truncate">{KIND_LABEL[tx.kind]}</span>
                        {latest && (
                          <span className="shrink-0 font-semibold text-foreground tabular-nums">
                            {formatListingPrice(
                              latest.amount,
                              tx.kind === 'rental_application' ? 'rent' : 'buy',
                              currency,
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 border-t border-black/[0.05] pt-2.5 text-xs leading-relaxed text-muted-foreground">
                    {tx.nextAction}
                  </p>
                </motion.button>
              )
            })}
          </div>

          {/* Right 7 cols: Vertical Milestone Timeline + Immutable Audit Trail */}
          {selectedTx && (
            <div className="border-t border-black/[0.07] pt-6 lg:col-span-7 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              {/* Selected Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/[0.06] pb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#1f74d1]">
                      {KIND_LABEL[selectedTx.kind]}
                    </span>
                    <span className="text-xs text-muted-foreground">·</span>
                    <span className="text-xs text-muted-foreground">
                      {selectedTx.counterpartyName}
                    </span>
                  </div>
                  <h2 className="mt-1 text-xl font-medium text-foreground">
                    {selectedListing?.address ?? 'Transaction overview'}
                  </h2>
                  {selectedListing && (
                    <p className="text-xs text-muted-foreground">
                      {selectedListing.neighborhood}, {selectedListing.city}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={getOfferHref(selectedTx.id)}
                    onClick={() => haptic.tap()}
                    className="rounded-full bg-[#EAF4FF] px-4 py-2 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/45 transition-colors hover:bg-[#dceeff]"
                  >
                    Open full {selectedTx.kind === 'rental_application' ? 'application' : 'offer'} →
                  </Link>
                  <Link
                    href={`/messages?${selectedTx.conversationId ? `conversationId=${encodeURIComponent(selectedTx.conversationId)}` : `listingId=${encodeURIComponent(selectedTx.listingId)}`}`}
                    onClick={() => haptic.tap()}
                    title="Open messages"
                    aria-label="Open messages"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-foreground/70 ring-1 ring-black/[0.08] transition-colors hover:bg-[#EAF4FF]/60 hover:text-[#1f74d1]"
                  >
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M21 11.5a8 8 0 0 1-11.6 7.1L4 20l1.2-4.6A8 8 0 1 1 21 11.5Z" />
                    </svg>
                  </Link>
                  <Link
                    href={`/documents?listingId=${encodeURIComponent(selectedTx.listingId)}&transactionId=${encodeURIComponent(selectedTx.id)}`}
                    onClick={() => haptic.tap()}
                    title="Open documents"
                    aria-label="Open documents"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-foreground/70 ring-1 ring-black/[0.08] transition-colors hover:bg-[#EAF4FF]/60 hover:text-[#1f74d1]"
                  >
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
                      <path d="M14 3v5h5M9 13h6M9 17h4" />
                    </svg>
                  </Link>
                </div>
              </div>

              {/* Next action callout */}
              <div className="mt-5 flex items-start justify-between gap-4 border-b border-black/[0.06] pb-5">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                    Next step
                  </p>
                  <p className="mt-1 text-sm font-medium text-foreground">{selectedTx.nextAction}</p>
                </div>
                {selectedTx.versions[selectedTx.versions.length - 1] && (
                  <div className="text-right">
                    <p className="text-[11px] text-muted-foreground">
                      Latest terms (v{selectedTx.versions.length})
                    </p>
                    <p className="mt-0.5 text-base font-semibold text-foreground tabular-nums">
                      {formatListingPrice(
                        selectedTx.versions[selectedTx.versions.length - 1].amount,
                        selectedTx.kind === 'rental_application' ? 'rent' : 'buy',
                        currency,
                      )}
                    </p>
                  </div>
                )}
              </div>

              {/* Vertical Milestone Timeline */}
              <div className="mt-6">
                <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Milestone progress
                </h3>

                <ol className="relative mt-5 space-y-6 pl-7">
                  {/* Vertical hairline rail */}
                  <span
                    aria-hidden
                    className="absolute bottom-2 left-[10px] top-2 w-px bg-black/[0.09]"
                  />

                  {getMilestones(selectedTx).map((m, idx) => {
                    const currentStep = STATUS_META[selectedTx.status].stepIndex
                    const isDone = currentStep > idx
                    const isCurrent = currentStep === idx
                    const isClosedEarly = currentStep === -1 && idx === 0

                    return (
                      <li key={m.title} className="relative">
                        <span
                          className={cn(
                            'absolute -left-7 top-0.5 flex h-5 w-5 items-center justify-center rounded-full border text-[10px] transition-colors',
                            isDone
                              ? 'border-[#1f74d1] bg-[#1f74d1] text-white'
                              : isCurrent
                                ? 'border-[#62B2FE] bg-[#EAF4FF] text-[#1f74d1] ring-4 ring-[#62B2FE]/15'
                                : isClosedEarly
                                  ? 'border-black/25 bg-black/10 text-foreground/60'
                                  : 'border-black/15 bg-[#fafaf8] text-muted-foreground',
                          )}
                        >
                          {isDone ? (
                            <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          ) : (
                            <span
                              className={cn(
                                'h-1.5 w-1.5 rounded-full',
                                isCurrent ? 'bg-[#1f74d1]' : 'bg-transparent',
                              )}
                            />
                          )}
                        </span>

                        <p
                          className={cn(
                            'text-sm font-medium',
                            isDone || isCurrent ? 'text-foreground' : 'text-muted-foreground',
                          )}
                        >
                          {m.title}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                          {m.detail}
                        </p>
                      </li>
                    )
                  })}
                </ol>
              </div>

              {/* Off-platform / Direct Agreement Follow-up Check-in */}
              {selectedTx.status !== 'withdrawn' &&
                selectedTx.status !== 'declined' &&
                selectedTx.status !== 'completed' && (
                  <div className="mt-8 border-t border-black/[0.06] pt-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                        Direct / off-platform check-in
                      </h3>
                      <span className="text-[11px] text-muted-foreground">
                        No paperwork required
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      Handling this directly with the owner or landlord offline? Let us know how it’s going so your timeline stays accurate.
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <motion.button
                        type="button"
                        whileHover={{ y: -1, scale: 1.01 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          haptic.step()
                          updateTransactionStatus(
                            selectedTx.id,
                            'off_platform',
                            followUpNote.trim() ||
                              'Continuing directly with owner/landlord offline — still discussing or vetting.',
                          )
                          setFollowUpNote('')
                        }}
                        className="rounded-full bg-[#EAF4FF] px-3.5 py-1.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/35 transition-colors hover:bg-[#dceeff] hover:ring-[#62B2FE]/60"
                      >
                        Continuing offline
                      </motion.button>

                      <motion.button
                        type="button"
                        whileHover={{ y: -1, scale: 1.01 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          haptic.tap()
                          setPendingConfirm({
                            title: 'Mark deal as paid & completed?',
                            description:
                              'This closes the transaction as completed in your activity history.',
                            confirmLabel: 'Mark completed',
                            tone: 'default',
                            action: () => {
                              updateTransactionStatus(
                                selectedTx.id,
                                'completed',
                                followUpNote.trim() ||
                                  'Marked completed — agreed directly and moved in / closed.',
                              )
                              setFollowUpNote('')
                            },
                          })
                        }}
                        className="rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/70 transition-colors hover:bg-emerald-100/80"
                      >
                        Paid & completed
                      </motion.button>

                      <motion.button
                        type="button"
                        whileHover={{ y: -1, scale: 1.01 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          haptic.tap()
                          setPendingConfirm({
                            title: 'Close as didn’t work out?',
                            description:
                              'This will mark the transaction as withdrawn in your timeline.',
                            confirmLabel: 'Yes, close it',
                            tone: 'destructive',
                            action: () => {
                              updateTransactionStatus(
                                selectedTx.id,
                                'withdrawn',
                                followUpNote.trim() || 'Follow-up update: decided not to proceed.',
                              )
                              setFollowUpNote('')
                            },
                          })
                        }}
                        className="rounded-full bg-red-50/80 px-3.5 py-1.5 text-xs font-medium text-[#d9435f] ring-1 ring-red-200/70 transition-colors hover:bg-red-100/80"
                      >
                        Didn’t work out
                      </motion.button>
                    </div>

                    <input
                      type="text"
                      value={followUpNote}
                      onChange={(e) => setFollowUpNote(e.target.value)}
                      placeholder="Optional check-in note (e.g., met landlord, keys collected)..."
                      className="mt-3 w-full rounded-xl border border-black/[0.08] bg-white/85 px-3.5 py-2 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-xs"
                    />
                  </div>
                )}

              {/* Immutable Audit Trail */}
              <div className="mt-8 border-t border-black/[0.06] pt-6">
                <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Audit log
                </h3>

                <ul className="mt-4 divide-y divide-black/[0.05]">
                  {selectedTx.auditLog.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-medium text-foreground">{entry.actor}</span>{' '}
                        <span className="text-muted-foreground">— {entry.action}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-medium',
                            entry.source === 'external_update'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-black/[0.04] text-muted-foreground',
                          )}
                        >
                          {entry.source === 'external_update' ? 'External update' : 'Platform'}
                        </span>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {entry.timestamp}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Layer 3 Boundary Notice */}
              <p className="mt-6 border-t border-black/[0.06] pt-4 text-[11px] leading-relaxed text-muted-foreground">
                {selectedTx.externalBoundaryNote}
              </p>
            </div>
          )}
        </section>
      )}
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

export default function ActivityPage() {
  return (
    <Suspense
      fallback={
        <>
          <PageSkeleton variant="split" />
        </>
      }
    >
      <ActivityContent />
    </Suspense>
  )
}
