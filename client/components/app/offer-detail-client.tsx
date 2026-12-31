'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { AnimatePresence, motion } from 'motion/react'
import { ConfirmModal } from '@/components/ui/confirm-modal'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useApiQuery } from '@/lib/api/use-query'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { baseUsdToDisplay, displayToBaseUsd, formatListingPrice } from '@/lib/format'
import { getListingHref } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import type { Listing, TransactionItem, TransactionStatus } from '@/lib/data/types'
import { cn } from '@/lib/utils'

const STATUS_LABEL: Record<TransactionStatus, { label: string; cls: string }> = {
  inquiry_sent: { label: 'Inquiry sent', cls: 'bg-[#EAF4FF] text-[#1f74d1]' },
  submitted: { label: 'Submitted', cls: 'bg-[#EAF4FF] text-[#1f74d1]' },
  under_review: { label: 'Under review', cls: 'bg-[#EAF4FF] text-[#1f74d1]' },
  countered: { label: 'Counter-offer', cls: 'bg-amber-50 text-amber-800' },
  accepted: { label: 'Accepted', cls: 'bg-emerald-50 text-emerald-700' },
  off_platform: { label: 'Continuing directly', cls: 'bg-[#EAF4FF] text-[#1f74d1]' },
  completed: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700' },
  withdrawn: { label: 'Withdrawn', cls: 'bg-black/[0.05] text-muted-foreground' },
  declined: { label: 'Declined', cls: 'bg-red-50 text-[#e15c76]' },
}

const SPRING = { type: 'spring' as const, stiffness: 460, damping: 28 }

type PendingConfirm =
  | null
  | {
      title: string
      description: string
      confirmLabel: string
      tone: 'default' | 'destructive'
      action: () => void
    }

export function OfferDetailClient({ id }: { id: string }) {
  const {
    hydrated,
    user,
    listings,
    transactions,
    documents,
    conversations,
    addCounterVersion,
    updateTransactionStatus,
  } = useHouseIWant()

  const currency = user.currency ?? 'USD'
  const storeTx = useMemo(() => transactions.find((t) => t.id === id) ?? null, [transactions, id])
  const { data: fetchedTx, isLoading: fetchingTx } = useApiQuery<TransactionItem>(
    !storeTx && id ? `/api/transactions/${encodeURIComponent(id)}` : null,
    { enabled: Boolean(id && !storeTx), staleTimeMs: 30_000 },
  )
  const tx = storeTx ?? fetchedTx ?? null

  const storeListing = useMemo(
    () => (tx ? listings.find((l) => l.id === tx.listingId) ?? null : null),
    [listings, tx],
  )
  const { data: fetchedListing } = useApiQuery<Listing>(
    tx && !storeListing ? `/api/listings/${encodeURIComponent(tx.listingId)}` : null,
    { enabled: Boolean(tx && !storeListing), staleTimeMs: 30_000 },
  )
  const listing = storeListing ?? fetchedListing ?? null
  const linkedDocs = useMemo(
    () =>
      tx
        ? documents.filter((d) => d.transactionId === tx.id || d.listingId === tx.listingId)
        : [],
    [documents, tx],
  )
  const linkedConversation = useMemo(
    () =>
      tx
        ? conversations.find((c) => c.id === tx.conversationId || c.listingId === tx.listingId) ??
          null
        : null,
    [conversations, tx],
  )

  const latest = tx?.versions[tx.versions.length - 1]
  const previous = tx && tx.versions.length > 1 ? tx.versions[tx.versions.length - 2] : null

  const [counterOpen, setCounterOpen] = useState(false)
  const [counterAmount, setCounterAmount] = useState<number>(latest?.amount ?? 0)
  const [counterDeposit, setCounterDeposit] = useState<number>(latest?.deposit ?? 0)
  const [counterDate, setCounterDate] = useState<string>(latest?.targetDate ?? '2027-02-15')
  const [counterNote, setCounterNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [followUpNote, setFollowUpNote] = useState('')
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null)

  if (!hydrated || (fetchingTx && !tx)) {
    return <PageSkeleton />
  }

  if (!tx) {
    return (
      <>
        <section className="py-24 text-center">
          <p className="font-serif text-4xl text-foreground/85">Transaction not found</p>
          <p className="mt-2 text-sm text-muted-foreground">
            This offer or application may have been archived or removed.
          </p>
          <div className="mt-6 flex justify-center">
            <LiquidMetalButton href="/activity">Back to activity</LiquidMetalButton>
          </div>
        </section>
      </>
    )
  }

  const isRent = tx.kind === 'rental_application'
  const isHostSide = Boolean(listing?.isOwnListing)
  const actorRoleLabel = isHostSide
    ? isRent
      ? 'Landlord'
      : 'Seller'
    : isRent
      ? 'Applicant'
      : 'Buyer'
  const statusInfo = STATUS_LABEL[tx.status]
  const canRespond =
    tx.status !== 'withdrawn' && tx.status !== 'declined' && tx.status !== 'completed'

  const handleCounterSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!counterAmount || counterAmount <= 0) return
    haptic.step()
    setSubmitting(true)
    await new Promise((res) => window.setTimeout(res, 220))
    const normalizedAmountUsd = displayToBaseUsd(
      counterAmount,
      isRent ? 'rent' : 'buy',
      currency,
    )
    const normalizedDepositUsd = counterDeposit
      ? displayToBaseUsd(counterDeposit, 'buy', currency)
      : undefined
    addCounterVersion(tx.id, {
      createdBy: `${user.name} (${actorRoleLabel})`,
      amount: normalizedAmountUsd,
      deposit: normalizedDepositUsd,
      targetDate: counterDate,
      financingType: latest?.financingType ?? (isRent ? 'Standard lease' : 'Pre-approved mortgage'),
      contingencies: latest?.contingencies ?? [],
      note: counterNote.trim() || undefined,
    })
    setSubmitting(false)
    haptic.success()
    setCounterNote('')
    setCounterOpen(false)
  }

  return (
    <>
      {/* Back breadcrumb */}
      <div className="mb-5 flex items-center justify-between gap-3">
        <Link
          href="/activity"
          onClick={() => haptic.tap()}
          className="link-fill inline-flex items-center gap-1.5 text-xs font-medium"
        >
          ← Back to activity
        </Link>

        <span
          className={cn(
            'inline-flex items-center rounded-full px-3 py-1 text-xs font-medium',
            statusInfo.cls,
          )}
        >
          {statusInfo.label}
        </span>
      </div>

      {/* Summary Header */}
      <header className="flex flex-wrap items-center justify-between gap-6 border-b border-black/[0.07] pb-6">
        <div className="flex items-center gap-4">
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
                loading="eager"
                sizes="112px"
                className="object-cover transition-transform duration-500 hover:scale-[1.03]"
              />
            </Link>
          )}
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#1f74d1]">
              {isRent ? 'Rental application' : 'Purchase offer'} · v{tx.versions.length}
            </p>
            <h1 className="mt-1 text-2xl font-medium tracking-tight text-foreground">
              {listing?.address ?? 'Property transaction'}
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {listing ? `${listing.neighborhood}, ${listing.city} · ` : ''}
              With {tx.counterpartyName} · Updated {tx.updatedAt}
            </p>
          </div>
        </div>

        {latest && (
          <div className="flex items-baseline gap-6 sm:text-right">
            <div>
              <p className="text-xs text-muted-foreground">
                {isRent ? 'Proposed rent' : 'Current offer'}
              </p>
              <p className="mt-0.5 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {formatListingPrice(latest.amount, isRent ? 'rent' : 'buy', currency)}
              </p>
            </div>
            <div className="hidden h-9 w-px bg-black/[0.07] sm:block" />
            <div className="hidden sm:block">
              <p className="text-xs text-muted-foreground">
                {isRent ? 'Target move-in' : 'Target closing'}
              </p>
              <p className="mt-0.5 text-base font-medium text-foreground tabular-nums">
                {latest.targetDate}
              </p>
            </div>
          </div>
        )}
      </header>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left 8 cols: Terms Diff, Counter Composer, Documents + Messages 2-col, Audit Log */}
        <div className="space-y-9 lg:col-span-8">
          {/* Structured Terms & v1 -> v2 Side-by-Side Diff */}
          <section className="border-b border-black/[0.07] pb-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">
                {previous
                  ? `Version comparison (v${previous.version} → v${latest?.version})`
                  : `Structured terms (v${latest?.version ?? 1})`}
              </h2>
              <span className="text-xs text-muted-foreground">
                {tx.versions.length} {tx.versions.length === 1 ? 'version' : 'versions'} recorded
              </span>
            </div>

            {latest && (
              <div className="thin-scroll mt-4 overflow-x-auto">
                <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-black/[0.06] text-xs text-muted-foreground">
                      <th className="w-44 py-2.5 pr-4 font-medium">Term</th>
                      {previous && (
                        <th className="px-3 py-2.5 font-medium">
                          v{previous.version} ({previous.createdBy.split(' ')[0]})
                        </th>
                      )}
                      <th className="px-3 py-2.5 font-semibold text-foreground">
                        v{latest.version} (Latest)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.05]">
                    <tr>
                      <td className="py-3.5 pr-4 text-xs text-muted-foreground">
                        {isRent ? 'Rent' : 'Offer price'}
                      </td>
                      {previous && (
                        <td className="px-3 py-3.5 text-muted-foreground line-through decoration-black/25 tabular-nums">
                          {formatListingPrice(previous.amount, isRent ? 'rent' : 'buy', currency)}
                        </td>
                      )}
                      <td className="px-3 py-3.5 tabular-nums">
                        <span
                          className={cn(
                            'font-semibold',
                            previous && previous.amount !== latest.amount
                              ? 'rounded-full bg-[#EAF4FF] px-2.5 py-0.5 text-[#1f74d1]'
                              : 'text-foreground',
                          )}
                        >
                          {formatListingPrice(latest.amount, isRent ? 'rent' : 'buy', currency)}
                        </span>
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3.5 pr-4 text-xs text-muted-foreground">
                        {isRent ? 'Caution / security deposit' : 'Deposit / earnest funds'}
                      </td>
                      {previous && (
                        <td className="px-3 py-3.5 text-muted-foreground tabular-nums">
                          {previous.deposit
                            ? formatListingPrice(previous.deposit, 'buy', currency)
                            : '—'}
                        </td>
                      )}
                      <td className="px-3 py-3.5 font-medium text-foreground tabular-nums">
                        {latest.deposit ? formatListingPrice(latest.deposit, 'buy', currency) : '—'}
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3.5 pr-4 text-xs text-muted-foreground">
                        {isRent ? 'Target move-in' : 'Target closing'}
                      </td>
                      {previous && (
                        <td className="px-3 py-3.5 text-muted-foreground tabular-nums">
                          {previous.targetDate}
                        </td>
                      )}
                      <td className="px-3 py-3.5 tabular-nums">
                        <span
                          className={cn(
                            'font-medium',
                            previous && previous.targetDate !== latest.targetDate
                              ? 'rounded-full bg-[#EAF4FF] px-2.5 py-0.5 text-[#1f74d1]'
                              : 'text-foreground',
                          )}
                        >
                          {latest.targetDate}
                        </span>
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3.5 pr-4 text-xs text-muted-foreground">
                        {isRent ? 'Lease structure' : 'Payment / financing'}
                      </td>
                      {previous && (
                        <td className="px-3 py-3.5 text-muted-foreground">
                          {previous.financingType ?? '—'}
                        </td>
                      )}
                      <td className="px-3 py-3.5 text-foreground">{latest.financingType ?? '—'}</td>
                    </tr>

                    <tr>
                      <td className="py-3.5 pr-4 align-top text-xs text-muted-foreground">
                        Conditions
                      </td>
                      {previous && (
                        <td className="px-3 py-3.5 align-top text-xs text-muted-foreground">
                          {previous.contingencies.join(' · ') || 'None'}
                        </td>
                      )}
                      <td className="px-3 py-3.5 align-top text-xs text-foreground">
                        {latest.contingencies.join(' · ') || 'None'}
                      </td>
                    </tr>

                    {(previous?.note || latest.note) && (
                      <tr>
                        <td className="py-3.5 pr-4 align-top text-xs text-muted-foreground">Note</td>
                        {previous && (
                          <td className="px-3 py-3.5 align-top text-xs text-muted-foreground">
                            {previous.note ?? '—'}
                          </td>
                        )}
                        <td className="px-3 py-3.5 align-top text-xs text-foreground/85">
                          {latest.note ?? '—'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Inline Counter-Offer Composer */}
            <AnimatePresence>
              {counterOpen && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleCounterSubmit}
                  className="mt-6 overflow-hidden border-t border-black/[0.06] pt-5"
                >
                  <p className="text-sm font-medium text-foreground">
                    Propose v{tx.versions.length + 1} terms
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="text-xs text-muted-foreground">
                        {isRent
                          ? `Proposed rent (${currency === 'NGN' ? '₦/yr' : '$/mo'})`
                          : `Offer amount (${currency})`}
                      </label>
                      <input
                        type="number"
                        value={counterAmount}
                        onChange={(e) => setCounterAmount(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-black/[0.09] bg-white px-3 py-2 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Deposit ({currency})</label>
                      <input
                        type="number"
                        value={counterDeposit}
                        onChange={(e) => setCounterDeposit(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-black/[0.09] bg-white px-3 py-2 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Target date</label>
                      <input
                        type="date"
                        value={counterDate}
                        onChange={(e) => setCounterDate(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-black/[0.09] bg-white px-3 py-2 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                      />
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={counterNote}
                    onChange={(e) => setCounterNote(e.target.value)}
                    placeholder="Add context for your counter-proposal..."
                    className="mt-3 w-full resize-none rounded-xl border border-black/[0.09] bg-white px-3 py-2 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-xs"
                  />

                  <div className="mt-3 flex items-center justify-end gap-2">
                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      transition={SPRING}
                      onClick={() => {
                        haptic.tap()
                        setCounterOpen(false)
                      }}
                      className="rounded-full px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-black/[0.04] hover:text-foreground"
                    >
                      Cancel
                    </motion.button>
                    <motion.button
                      type="submit"
                      disabled={submitting}
                      whileHover={{ y: -1, scale: 1.015 }}
                      whileTap={{ scale: 0.96 }}
                      transition={SPRING}
                      className="inline-flex min-w-[128px] items-center justify-center rounded-full bg-[#1f74d1] px-5 py-2 text-xs font-medium text-white shadow-[0_10px_24px_-12px_rgba(31,116,209,0.75)] transition-colors hover:bg-[#1965ba] disabled:opacity-50"
                    >
                      {submitting ? (
                        <Spinner className="h-3.5 w-3.5 text-white" />
                      ) : (
                        `Send v${tx.versions.length + 1}`
                      )}
                    </motion.button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </section>

          {/* Linked Documents & Messages — balanced 2-column grid on desktop */}
          <section className="grid grid-cols-1 gap-8 border-b border-black/[0.07] pb-8 sm:grid-cols-2">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">
                  Documents <span className="font-normal text-muted-foreground">(optional)</span>
                </h2>
                <Link
                  href={`/documents?listingId=${encodeURIComponent(tx.listingId)}&transactionId=${encodeURIComponent(tx.id)}`}
                  onClick={() => haptic.tap()}
                  className="link-fill text-xs font-medium"
                >
                  Open all →
                </Link>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                Direct agreements never require paperwork to complete.
              </p>

              {linkedDocs.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">No documents attached yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-black/[0.05]">
                  {linkedDocs.map((doc) => (
                    <li key={doc.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{doc.title}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {doc.fileName} · v{doc.version}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#EAF4FF] px-2 py-0.5 text-[10px] font-medium capitalize text-[#1f74d1]">
                        {doc.eSignStatus.replace('_', ' ')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">Linked messages</h2>
                <Link
                  href={`/messages?${linkedConversation ? `conversationId=${encodeURIComponent(linkedConversation.id)}` : `listingId=${encodeURIComponent(tx.listingId)}`}`}
                  onClick={() => haptic.tap()}
                  className="link-fill text-xs font-medium"
                >
                  Open thread →
                </Link>
              </div>
              {linkedConversation ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs font-medium text-foreground">
                    {linkedConversation.counterpartyName}{' '}
                    <span className="font-normal text-muted-foreground">
                      · {linkedConversation.lastActivity}
                    </span>
                  </p>
                  <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                    “{linkedConversation.messages[linkedConversation.messages.length - 1]?.text}”
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-xs text-muted-foreground">
                  No message thread started for this property yet.
                </p>
              )}
            </div>
          </section>

          {/* Immutable Audit Log */}
          <section>
            <h2 className="text-base font-semibold text-foreground">Immutable audit trail</h2>
            <ul className="mt-4 divide-y divide-black/[0.05]">
              {tx.auditLog.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-medium text-foreground">{entry.actor}</span>{' '}
                    <span className="text-muted-foreground">— {entry.action}</span>
                  </div>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {entry.timestamp}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[11px] leading-relaxed text-muted-foreground">
              {tx.externalBoundaryNote}
            </p>
          </section>
        </div>

        {/* Right 4 cols: Frameless Sticky Action Column on Desktop */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 border-t border-black/[0.07] pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div className="border-b border-black/[0.06] pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Next step
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-foreground">{tx.nextAction}</p>
            </div>

            {canRespond ? (
              <>
                <div className="mt-5 space-y-2.5">
                  {tx.status !== 'accepted' && tx.status !== 'off_platform' && (
                    <LiquidMetalButton
                      variant="accent"
                      fullWidth
                      onClick={() => {
                        haptic.tap()
                        setPendingConfirm({
                          title: `Accept v${tx.versions.length} terms?`,
                          description:
                            'Both parties will see this version marked as accepted in the activity timeline and audit trail.',
                          confirmLabel: `Accept v${tx.versions.length}`,
                          tone: 'default',
                          action: () =>
                            updateTransactionStatus(
                              tx.id,
                              'accepted',
                              `Accepted v${tx.versions.length} terms on HOUSEIWANT.`,
                            ),
                        })
                      }}
                    >
                      Accept v{tx.versions.length} terms
                    </LiquidMetalButton>
                  )}

                  <motion.button
                    type="button"
                    whileHover={{ y: -1, scale: 1.01 }}
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING}
                    onClick={() => {
                      haptic.tap()
                      setCounterAmount(
                        baseUsdToDisplay(latest?.amount ?? 0, isRent ? 'rent' : 'buy', currency),
                      )
                      setCounterDeposit(
                        baseUsdToDisplay(latest?.deposit ?? 0, 'buy', currency),
                      )
                      setCounterDate(latest?.targetDate ?? '2027-02-15')
                      setCounterOpen((v) => !v)
                    }}
                    className="w-full rounded-full border border-black/[0.09] bg-white py-2.5 text-xs font-medium text-foreground shadow-[0_4px_14px_-10px_rgba(16,40,70,0.2)] transition-colors hover:border-[#62B2FE]/60 hover:bg-[#f7fbff] hover:text-[#1f74d1]"
                  >
                    {counterOpen ? 'Close counter form' : 'Propose counter-terms'}
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={{ y: -1, scale: 1.01 }}
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING}
                    onClick={() => {
                      haptic.step()
                      updateTransactionStatus(
                        tx.id,
                        'off_platform',
                        'Continuing directly with owner/landlord off-platform (no formal paperwork required).',
                      )
                    }}
                    className="w-full rounded-full bg-[#EAF4FF] py-2.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/35 transition-colors hover:bg-[#dceeff] hover:ring-[#62B2FE]/60"
                  >
                    Continue directly / off-platform
                  </motion.button>

                  <div className="grid grid-cols-2 gap-2">
                    <motion.button
                      type="button"
                      whileHover={{ y: -1, scale: 1.01 }}
                      whileTap={{ scale: 0.97 }}
                      transition={SPRING}
                      onClick={() => {
                        haptic.tap()
                        setPendingConfirm({
                          title: `Decline this ${isRent ? 'application' : 'offer'}?`,
                          description:
                            'Declining records a formal decision in the immutable audit trail and closes active negotiation.',
                          confirmLabel: 'Decline',
                          tone: 'destructive',
                          action: () =>
                            updateTransactionStatus(
                              tx.id,
                              'declined',
                              `Declined by ${user.name} (${actorRoleLabel}).`,
                            ),
                        })
                      }}
                      className="w-full rounded-full bg-red-50/80 py-2.5 text-xs font-medium text-[#d9435f] ring-1 ring-red-200/70 transition-colors hover:bg-red-100/80"
                    >
                      Decline
                    </motion.button>

                    <motion.button
                      type="button"
                      whileHover={{ y: -1, scale: 1.01 }}
                      whileTap={{ scale: 0.97 }}
                      transition={SPRING}
                      onClick={() => {
                        haptic.tap()
                        setPendingConfirm({
                          title: `Withdraw this ${isRent ? 'application' : 'offer'}?`,
                          description:
                            'Withdrawing closes this thread and notifies the other party. You would need to submit a new one if you change your mind.',
                          confirmLabel: 'Yes, withdraw',
                          tone: 'destructive',
                          action: () =>
                            updateTransactionStatus(tx.id, 'withdrawn', 'Withdrawn by user.'),
                        })
                      }}
                      className="w-full rounded-full bg-red-50/80 py-2.5 text-xs font-medium text-[#d9435f] ring-1 ring-red-200/70 transition-colors hover:bg-red-100/80"
                    >
                      Withdraw
                    </motion.button>
                  </div>
                </div>

                {/* Follow-up Check-in */}
                <div className="mt-6 border-t border-black/[0.06] pt-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Follow-up check-in
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    Settled directly after vetting the place? Record the outcome cleanly.
                  </p>
                  <input
                    type="text"
                    value={followUpNote}
                    onChange={(e) => setFollowUpNote(e.target.value)}
                    placeholder="Optional note (e.g. paid landlord, moved in)..."
                    className="mt-2.5 w-full rounded-xl border border-black/[0.08] bg-[#fafaf8] px-3 py-2 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] focus:bg-white sm:text-xs"
                  />
                  <div className="mt-2.5 flex gap-2">
                    <motion.button
                      type="button"
                      whileHover={{ y: -1, scale: 1.01 }}
                      whileTap={{ scale: 0.97 }}
                      transition={SPRING}
                      onClick={() => {
                        haptic.tap()
                        setPendingConfirm({
                          title: 'Mark as paid & moved in?',
                          description:
                            'This will mark the deal as completed in your activity history.',
                          confirmLabel: 'Mark completed',
                          tone: 'default',
                          action: () => {
                            updateTransactionStatus(
                              tx.id,
                              'completed',
                              followUpNote.trim() ||
                                'Marked paid & completed via follow-up check-in.',
                            )
                            setFollowUpNote('')
                          },
                        })
                      }}
                      className="flex-1 rounded-full bg-emerald-50 py-2 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/70 transition-colors hover:bg-emerald-100/80"
                    >
                      Paid & moved in
                    </motion.button>
                    <motion.button
                      type="button"
                      whileHover={{ y: -1, scale: 1.01 }}
                      whileTap={{ scale: 0.97 }}
                      transition={SPRING}
                      onClick={() => {
                        haptic.tap()
                        setPendingConfirm({
                          title: 'Mark as passed?',
                          description:
                            'This will close the transaction as withdrawn in your timeline.',
                          confirmLabel: 'Yes, passed',
                          tone: 'destructive',
                          action: () => {
                            updateTransactionStatus(
                              tx.id,
                              'withdrawn',
                              followUpNote.trim() || 'Follow-up: did not proceed.',
                            )
                            setFollowUpNote('')
                          },
                        })
                      }}
                      className="rounded-full bg-red-50/75 px-4 py-2 text-xs font-medium text-[#d9435f] ring-1 ring-red-200/60 transition-colors hover:bg-red-100/80"
                    >
                      Passed
                    </motion.button>
                  </div>
                </div>
              </>
            ) : (
              <p className="mt-4 text-xs text-muted-foreground">
                This transaction is closed ({statusInfo.label.toLowerCase()}). Its full version history and audit trail remain saved here for reference.
              </p>
            )}
          </div>
        </aside>
      </div>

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
