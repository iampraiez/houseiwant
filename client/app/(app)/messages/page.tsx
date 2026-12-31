'use client'

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { ReportModal } from '@/components/app/report-modal'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { formatListingPrice } from '@/lib/format'
import { getListingHref, getOfferHref } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

const QUICK_REPLIES = [
  'Is this property still available?',
  'Can we schedule a viewing this week?',
  'Could you share service charges and move-in terms?',
  'Is the price open to a structured offer?',
]

function MessagesContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const {
    user,
    listings,
    conversations,
    sendMessage,
    markConversationRead,
    toggleMuteConversation,
    submitTransaction,
  } = useHouseIWant()

  const currency = user.currency ?? 'USD'
  const [query, setQuery] = useState('')
  const [activeId, setActiveId] = useState<string>(() => {
    const paramConv = searchParams.get('conversationId')
    if (paramConv) return paramConv
    const paramListing = searchParams.get('listingId')
    if (paramListing) {
      const found = conversations.find((c) => c.listingId === paramListing)
      if (found) return found.id
    }
    return conversations[0]?.id ?? ''
  })
  const [mobileShowThread, setMobileShowThread] = useState(
    Boolean(searchParams.get('conversationId') || searchParams.get('listingId')),
  )
  const [draft, setDraft] = useState('')
  const [attachmentName, setAttachmentName] = useState<string | null>(null)
  const [attachmentError, setAttachmentError] = useState<string | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [converting, setConverting] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Sync deep-linked `?conversationId=` or `?listingId=` query parameters
  useEffect(() => {
    const paramConv = searchParams.get('conversationId')
    if (paramConv && conversations.some((c) => c.id === paramConv)) {
      setActiveId(paramConv)
      setMobileShowThread(true)
      return
    }
    const paramListing = searchParams.get('listingId')
    if (paramListing) {
      const found = conversations.find((c) => c.listingId === paramListing)
      if (found) {
        setActiveId(found.id)
        setMobileShowThread(true)
      }
    }
  }, [searchParams, conversations])

  const filteredConversations = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return conversations
    return conversations.filter((c) => {
      const listing = listings.find((l) => l.id === c.listingId)
      return (
        c.counterpartyName.toLowerCase().includes(q) ||
        (listing?.address.toLowerCase().includes(q) ?? false) ||
        (listing?.city.toLowerCase().includes(q) ?? false) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
      )
    })
  }, [conversations, listings, query])

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? filteredConversations[0] ?? null,
    [conversations, filteredConversations, activeId],
  )

  const activeListing = useMemo(
    () =>
      activeConversation
        ? listings.find((l) => l.id === activeConversation.listingId) ?? null
        : null,
    [listings, activeConversation],
  )

  useEffect(() => {
    if (activeConversation && activeConversation.unreadCount > 0) {
      markConversationRead(activeConversation.id)
    }
  }, [activeConversation, markConversationRead])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [activeConversation?.messages.length])

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeConversation) return
    if (!draft.trim() && !attachmentName) return
    haptic.tap()
    sendMessage(activeConversation.id, draft.trim(), attachmentName ?? undefined)
    setDraft('')
    setAttachmentName(null)
  }

  const canConvertToOffer = Boolean(
    activeListing &&
      !activeListing.isOwnListing &&
      (activeListing.status === 'live' || activeListing.status === 'under_offer'),
  )

  const handleConvertToOffer = async () => {
    if (!activeListing || !activeConversation || !canConvertToOffer) return
    haptic.step()
    setConverting(true)
    const isRent = activeListing.mode === 'rent'
    await new Promise((res) => window.setTimeout(res, 240))
    const txId = submitTransaction(
      {
        kind: isRent ? 'rental_application' : 'offer',
        listingId: activeListing.id,
        counterpartyName: `${activeConversation.counterpartyName} (${activeConversation.counterpartyRole})`,
        status: 'submitted',
        nextAction: isRent
          ? 'Rental application started from messages. Awaiting landlord review.'
          : `Offer v1 (${formatListingPrice(activeListing.price, 'buy', currency, activeListing.currency)}) started from messages.`,
        externalBoundaryNote:
          'HOUSEIWANT coordinates offers, messages, and documents. Independent inspections, title verification, and legal closing happen offline with licensed professionals.',
        conversationId: activeConversation.id,
        versions: [
          {
            version: 1,
            createdAt: 'Just now',
            createdBy: user.name,
            amount: activeListing.price,
            deposit: isRent
              ? activeListing.depositAmount ?? activeListing.price
              : Math.round(activeListing.price * 0.02),
            targetDate: '2027-02-01',
            financingType: isRent ? 'Standard lease' : 'Pre-approved mortgage',
            contingencies: isRent
              ? ['Standard lease review']
              : ['Inspection period', 'Title documentation check'],
            note: 'Converted directly from private conversation.',
          },
        ],
      },
      isRent
        ? `Started rental application from messages for ${activeListing.address}`
        : `Submitted Offer v1 from messages for ${activeListing.address}`,
    )
    setConverting(false)
    haptic.success()
    router.push(getOfferHref(txId))
  }

  const isMuted = Boolean(activeConversation?.muted)

  return (
    <>
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/[0.06] pb-5">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
            Messages
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Private, property-threaded conversations — personal phone & email stay hidden until you choose to share.
          </p>
        </div>
      </div>

      {conversations.length === 0 ? (
        <section className="py-20 text-center">
          <p className="font-serif text-3xl text-foreground/85">Your inbox is quiet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Ask a question on any listing to start a private conversation with the owner, landlord, or agent.
          </p>
          <div className="mt-6 flex justify-center">
            <LiquidMetalButton href="/search">Explore homes</LiquidMetalButton>
          </div>
        </section>
      ) : (
        <section className="mt-6 grid min-h-[620px] grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: Conversation list */}
          <aside
            className={cn(
              'flex flex-col border-black/[0.07] lg:col-span-4 lg:border-r lg:pr-5 xl:col-span-3',
              mobileShowThread && 'hidden lg:flex',
            )}
          >
            <div className="relative">
              <svg
                viewBox="0 0 24 24"
                className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                aria-hidden
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search threads or addresses"
                className="w-full rounded-full border border-black/[0.08] bg-white/90 py-2 pl-9 pr-3.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-xs"
              />
            </div>

            <div className="thin-scroll mt-4 flex-1 divide-y divide-black/[0.05] overflow-y-auto">
              {filteredConversations.map((conv) => {
                const listing = listings.find((l) => l.id === conv.listingId)
                const lastMsg = conv.messages[conv.messages.length - 1]
                const isActive = activeConversation?.id === conv.id
                const convMuted = Boolean(conv.muted)

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      haptic.tap()
                      setActiveId(conv.id)
                      setMobileShowThread(true)
                      if (conv.unreadCount > 0) markConversationRead(conv.id)
                    }}
                    className={cn(
                      'flex w-full items-start gap-3 rounded-2xl px-3 py-3.5 text-left transition-colors',
                      isActive ? 'bg-[#EAF4FF]/75' : 'hover:bg-black/[0.025]',
                    )}
                  >
                    {listing ? (
                      <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-muted">
                        <Image
                          src={listing.images[0].url}
                          alt={listing.images[0].alt}
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF4FF] text-xs font-semibold text-[#1f74d1]">
                        {conv.counterpartyName.slice(0, 2).toUpperCase()}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-foreground">
                          {conv.counterpartyName}
                        </p>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {conv.lastActivity}
                        </span>
                      </div>
                      <p className="truncate text-[11px] font-medium text-[#1f74d1]">
                        {listing?.address ?? conv.counterpartyRole}
                      </p>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-muted-foreground">
                          {lastMsg?.text ?? 'No messages yet'}
                        </p>
                        <div className="flex shrink-0 items-center gap-1">
                          {convMuted && (
                            <span className="text-[10px] text-muted-foreground" title="Muted">
                              🔇
                            </span>
                          )}
                          {conv.unreadCount > 0 && (
                            <span className="h-2 w-2 rounded-full bg-[#62B2FE]" />
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </aside>

          {/* Center column: Active conversation thread */}
          <div
            className={cn(
              'flex flex-col lg:col-span-8 xl:col-span-6',
              !mobileShowThread && 'hidden lg:flex',
            )}
          >
            {activeConversation ? (
              <>
                {/* Thread header */}
                <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] pb-3.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setMobileShowThread(false)
                      }}
                      aria-label="Back to conversations"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-foreground/70 hover:bg-black/[0.04] lg:hidden"
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="m15 18-6-6 6-6" />
                      </svg>
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h2 className="truncate text-sm font-semibold text-foreground">
                          {activeConversation.counterpartyName}
                        </h2>
                        {activeListing?.host.verified && (
                          <span title="Verified host" aria-label="Verified host" className="text-[#1f74d1]">
                            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
                              <path d="M12 2.25c-1.08 0-2.06.59-2.58 1.5a2.98 2.98 0 0 0-3.36.74 2.98 2.98 0 0 0-.74 3.36 2.98 2.98 0 0 0 0 5.16 2.98 2.98 0 0 0 .74 3.36 2.98 2.98 0 0 0 3.36.74 2.98 2.98 0 0 0 5.16 0 2.98 2.98 0 0 0 3.36-.74 2.98 2.98 0 0 0 .74-3.36 2.98 2.98 0 0 0 0-5.16 2.98 2.98 0 0 0-.74-3.36 2.98 2.98 0 0 0-3.36-.74A2.98 2.98 0 0 0 12 2.25Zm3.78 7.53-4.5 4.5a.75.75 0 0 1-1.06 0l-2-2a.75.75 0 1 1 1.06-1.06l1.47 1.47 3.97-3.97a.75.75 0 1 1 1.06 1.06Z" />
                            </svg>
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {activeConversation.counterpartyRole}
                        {activeListing ? ` · ${activeListing.address}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Utility actions + compact Convert / Property link on <xl screens */}
                  <div className="flex items-center gap-1.5">
                    {activeListing && (
                      <Link
                        href={getListingHref(activeListing.id, { status: activeListing.status })}
                        onClick={() => haptic.tap()}
                        className="hidden rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-foreground/80 ring-1 ring-black/[0.08] hover:text-[#1f74d1] sm:inline-flex xl:hidden"
                      >
                        Property
                      </Link>
                    )}
                    {canConvertToOffer && activeListing && (
                      <button
                        type="button"
                        disabled={converting}
                        onClick={handleConvertToOffer}
                        className="rounded-full bg-[#EAF4FF] px-3 py-1 text-[11px] font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff] disabled:opacity-50 xl:hidden"
                      >
                        {activeListing.mode === 'rent' ? 'Apply' : 'Make offer'}
                      </button>
                    )}

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        haptic.tap()
                        toggleMuteConversation(activeConversation.id)
                      }}
                      title={isMuted ? 'Unmute conversation' : 'Mute notifications'}
                      aria-label={isMuted ? 'Unmute conversation' : 'Mute notifications'}
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                        isMuted
                          ? 'bg-[#EAF4FF] text-[#1f74d1]'
                          : 'text-muted-foreground hover:bg-black/[0.04] hover:text-foreground',
                      )}
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                        {isMuted && <line x1="2" y1="2" x2="22" y2="22" />}
                      </svg>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        haptic.tap()
                        setReportOpen(true)
                      }}
                      title="Report conversation"
                      aria-label="Report conversation"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-red-50 hover:text-[#e15c76]"
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                        <line x1="4" y1="22" x2="4" y2="15" />
                      </svg>
                    </motion.button>
                  </div>
                </div>

                {/* Messages stream */}
                <div className="thin-scroll flex-1 space-y-3.5 overflow-y-auto py-5 pr-1">
                  {activeConversation.messages.map((msg) => {
                    if (msg.sender === 'system') {
                      return (
                        <div key={msg.id} className="flex justify-center">
                          <span className="rounded-full bg-black/[0.04] px-3 py-1 text-[11px] text-muted-foreground">
                            {msg.text}
                          </span>
                        </div>
                      )
                    }
                    const isMe = msg.sender === 'me'
                    return (
                      <div
                        key={msg.id}
                        className={cn('flex flex-col', isMe ? 'items-end' : 'items-start')}
                      >
                        <div
                          className={cn(
                            'max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                            isMe
                              ? 'rounded-br-sm bg-[#EAF4FF] text-[#0c2d4d] ring-1 ring-[#62B2FE]/30'
                              : 'rounded-bl-sm bg-white text-foreground ring-1 ring-black/[0.07]',
                          )}
                        >
                          {msg.text && <p>{msg.text}</p>}
                          {msg.attachmentName && (
                            <Link
                              href={`/documents${activeListing ? `?listingId=${encodeURIComponent(activeListing.id)}` : ''}`}
                              onClick={() => haptic.tap()}
                              className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-white/80 px-2.5 py-1 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/30 hover:bg-white"
                            >
                              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                              </svg>
                              <span className="max-w-[200px] truncate">{msg.attachmentName}</span>
                            </Link>
                          )}
                        </div>
                        <span className="mt-1 flex items-center gap-1 px-1 text-[10px] text-muted-foreground">
                          {msg.timestamp}
                          {isMe && (
                            <span className="text-[#1f74d1]" aria-label={msg.read ? 'Read' : 'Sent'}>
                              {msg.read ? '✓✓' : '✓'}
                            </span>
                          )}
                        </span>
                      </div>
                    )
                  })}
                  <div ref={messagesEndRef} />
                </div>

                {/* Quick-reply template chips */}
                <div className="flex flex-wrap gap-1.5 border-t border-black/[0.06] pt-3">
                  {QUICK_REPLIES.map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setDraft(tpl)
                      }}
                      className="rounded-full bg-white px-3 py-1 text-[11px] text-muted-foreground ring-1 ring-black/[0.07] transition-colors hover:bg-[#EAF4FF]/60 hover:text-[#1f74d1]"
                    >
                      {tpl}
                    </button>
                  ))}
                </div>

                {/* Attachment preview */}
                <AnimatePresence>
                  {attachmentName && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      className="mt-2.5 flex items-center gap-2"
                    >
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF4FF] px-3 py-1 text-xs font-medium text-[#1f74d1]">
                        {attachmentName}
                        <button
                          type="button"
                          onClick={() => setAttachmentName(null)}
                          aria-label="Remove attachment"
                          className="ml-1 hover:text-foreground"
                        >
                          ×
                        </button>
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {attachmentError && (
                  <p role="alert" className="mt-2 text-xs text-[#d9435f]">
                    {attachmentError}
                  </p>
                )}

                {/* Composer */}
                <form onSubmit={handleSend} className="mt-3 flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp,.doc,.docx"
                    className="hidden"
                    onChange={(e) => {
                      setAttachmentError(null)
                      const f = e.target.files?.[0]
                      e.target.value = ''
                      if (!f) return
                      if (f.size > 15 * 1024 * 1024) {
                        haptic.error()
                        setAttachmentError('Attachments must be 15 MB or smaller.')
                        return
                      }
                      if (f.type === 'image/svg+xml' || f.name.toLowerCase().endsWith('.svg')) {
                        haptic.error()
                        setAttachmentError('SVG attachments are blocked for security. Use PDF, PNG, or JPG.')
                        return
                      }
                      haptic.tap()
                      setAttachmentName(f.name)
                    }}
                  />
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach file"
                    aria-label="Attach file"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-foreground/70 ring-1 ring-black/[0.08] transition-colors hover:bg-[#EAF4FF]/60 hover:text-[#1f74d1]"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                    </svg>
                  </motion.button>

                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message..."
                    className="h-10 flex-1 rounded-full border border-black/[0.09] bg-white px-4 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
                  />

                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.9 }}
                    disabled={!draft.trim() && !attachmentName}
                    aria-label="Send message"
                    title="Send"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1f74d1] text-white transition-opacity hover:opacity-95 disabled:opacity-35"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <line x1="22" y1="2" x2="11" y2="13" />
                      <polygon points="22 2 15 22 11 13 2 9 22 2" />
                    </svg>
                  </motion.button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                Select a conversation to read messages.
              </div>
            )}
          </div>

          {/* Right column: Linked Property Context (desktop xl+) */}
          <aside className="hidden border-l border-black/[0.07] pl-5 xl:col-span-3 xl:block">
            {activeListing ? (
              <div className="sticky top-20">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Linked property
                </p>

                <Link
                  href={getListingHref(activeListing.id, { status: activeListing.status })}
                  onClick={() => haptic.tap()}
                  className="relative mt-3 block aspect-[16/10] w-full overflow-hidden rounded-2xl bg-muted"
                >
                  <Image
                    src={activeListing.images[0].url}
                    alt={activeListing.images[0].alt}
                    fill
                    loading="eager"
                    sizes="300px"
                    className="object-cover"
                  />
                </Link>

                <p className="mt-3 text-lg font-semibold text-foreground tabular-nums">
                  {formatListingPrice(activeListing.price, activeListing.mode, currency, activeListing.currency)}
                </p>
                <Link
                  href={getListingHref(activeListing.id, { status: activeListing.status })}
                  className="link-fill mt-0.5 inline-block text-sm font-medium text-foreground"
                >
                  {activeListing.address}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {activeListing.neighborhood}, {activeListing.city} · {activeListing.beds} bd ·{' '}
                  {activeListing.baths} ba · {activeListing.sqft.toLocaleString()} sqft
                </p>

                <div className="mt-5 space-y-2 border-t border-black/[0.06] pt-4">
                  {canConvertToOffer && (
                    <LiquidMetalButton
                      variant="accent"
                      fullWidth
                      size="sm"
                      disabled={converting}
                      onClick={handleConvertToOffer}
                    >
                      {activeListing.mode === 'rent' ? 'Convert to application' : 'Convert to offer'}
                    </LiquidMetalButton>
                  )}

                  <Link
                    href="/tours"
                    onClick={() => haptic.tap()}
                    className="flex w-full items-center justify-center rounded-full border border-black/[0.09] bg-white py-2 text-xs font-medium text-foreground transition-colors hover:border-[#62B2FE]/60 hover:text-[#1f74d1]"
                  >
                    Schedule viewing
                  </Link>

                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${activeListing.address}, ${activeListing.city}, ${activeListing.state}`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-1 py-1.5 text-xs text-muted-foreground transition-colors hover:text-[#1f74d1]"
                  >
                    Open in Google Maps ↗
                  </a>
                </div>
              </div>
            ) : null}
          </aside>
        </section>
      )}

      {activeConversation && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          targetType="message"
          targetId={activeConversation.id}
          targetTitle={`Conversation with ${activeConversation.counterpartyName}`}
        />
      )}
    </>
  )
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MessagesContent />
    </Suspense>
  )
}
