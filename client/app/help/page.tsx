'use client'

import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AppShell } from '@/components/app/app-shell'
import { EditorialPage } from '@/components/landing/editorial-page'
import { Spinner } from '@/components/ui/spinner'
import { ApiError, apiFetch } from '@/lib/api/client'
import { useApiQuery } from '@/lib/api/use-query'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { haptic } from '@/lib/haptics'
import type { SupportTicket } from '@/lib/data/types'
import { cn } from '@/lib/utils'

type HelpCategory =
  | 'All'
  | 'Buying & Offers'
  | 'Renting & Direct Deals'
  | 'Listings & Sellers'
  | 'Account & Security'
  | 'Platform Boundaries'

const CATEGORIES: HelpCategory[] = [
  'All',
  'Buying & Offers',
  'Renting & Direct Deals',
  'Listings & Sellers',
  'Account & Security',
  'Platform Boundaries',
]

const ARTICLES: { id: string; category: Exclude<HelpCategory, 'All'>; q: string; a: string }[] = [
  {
    id: 'scope',
    category: 'Platform Boundaries',
    q: 'What does HOUSEIWANT handle vs. external professionals?',
    a: 'HOUSEIWANT coordinates discovery, saved shortlists, private messaging, tour scheduling, versioned offers, rental applications, and document exchange. Physical inspections, formal appraisals, title verification (such as C of O / Deed of Assignment / county title search), mortgage lending, and legal closing are always completed offline with licensed professionals.',
  },
  {
    id: 'direct-rent',
    category: 'Renting & Direct Deals',
    q: 'What if I agree directly with a landlord without formal paperwork?',
    a: 'That works seamlessly. Documents and e-signatures are completely optional on HOUSEIWANT. Use the “Continue directly / off-platform” option or Follow-up Check-in on Activity or Offer Detail to record when you have vetted, paid, and moved in.',
  },
  {
    id: 'reusable-app',
    category: 'Renting & Direct Deals',
    q: 'How do reusable rental applications work?',
    a: 'Complete your renter details and optional proof documents once, then attach them to participating rentals in a single tap while tracking status updates in your Activity timeline.',
  },
  {
    id: 'offers-diff',
    category: 'Buying & Offers',
    q: 'How does offer versioning (v1 → v2) work?',
    a: 'Every offer and counter-offer creates an immutable version (v1, v2, v3) with side-by-side highlights showing exactly what changed in price, deposit, target date, and conditions.',
  },
  {
    id: 'walkthrough-video',
    category: 'Listings & Sellers',
    q: 'Why attach a walkthrough video to my listing?',
    a: 'A short room-by-room walkthrough video lets prospective buyers and renters inspect layout, natural light, and finishes right inside the listing gallery — often saving both parties an unnecessary virtual tour.',
  },
  {
    id: 'moderation',
    category: 'Listings & Sellers',
    q: 'Why is my new listing in Pending review?',
    a: 'New submissions go through a quick quality and public-record check before appearing in public search. Drafts and pending listings stay private to you and never collect public views until approved.',
  },
  {
    id: 'locked-identity',
    category: 'Account & Security',
    q: 'Why are my verified name, email, and phone locked?',
    a: 'Once verified, your legal name, email, and phone are locked to protect your account, prevent impersonation, and preserve the integrity of your offer and message audit trail. Submit a support ticket below if you need a legal name update.',
  },
  {
    id: 'currency',
    category: 'Account & Security',
    q: 'How do USD ($) and NGN (₦) currencies work?',
    a: 'Switch display currency anytime in Account Settings. NGN automatically displays annual rent cadence (/yr) while USD displays monthly rent (/mo).',
  },
]

const TICKET_TOPICS = [
  'Legal name update',
  'Listing or moderation question',
  'Account & 2FA recovery',
  'Report a listing or user',
  'General question',
]

const SPRING = { type: 'spring' as const, stiffness: 460, damping: 28 }

export default function HelpPage() {
  const { hydrated, isAuthenticated } = useHouseIWant()
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState<HelpCategory>('All')
  const [openArticleId, setOpenArticleId] = useState<string | null>(ARTICLES[0].id)

  // Persisted support ticket state backed by GET/POST /api/support/tickets
  const { data: ticketData, refetch: refetchTickets } = useApiQuery<{ tickets: SupportTicket[] }>(
    '/api/support/tickets',
    {
      enabled: hydrated && isAuthenticated,
      staleTimeMs: 30_000,
      invalidationPrefix: '/api/support/tickets',
    },
  )
  const tickets = ticketData?.tickets ?? []

  const [topic, setTopic] = useState(TICKET_TOPICS[0])
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [ticketError, setTicketError] = useState('')
  const [submittedId, setSubmittedId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ARTICLES.filter((item) => {
      if (activeCategory !== 'All' && item.category !== activeCategory) return false
      if (!q) return true
      return (
        item.q.toLowerCase().includes(q) ||
        item.a.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      )
    })
  }, [query, activeCategory])

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    setTicketError('')
    if (!subject.trim() || !message.trim()) return
    haptic.step()
    setSubmitting(true)
    try {
      const res = await apiFetch<SupportTicket>('/api/support/tickets', {
        method: 'POST',
        body: JSON.stringify({
          category: topic,
          subject: subject.trim(),
          message: message.trim(),
        }),
      })
      setSubmitting(false)
      setSubmittedId(res.id)
      haptic.success()
      setSubject('')
      setMessage('')
      refetchTickets()
      window.setTimeout(() => setSubmittedId(null), 4000)
    } catch (err) {
      setSubmitting(false)
      haptic.error()
      setTicketError(
        err instanceof ApiError
          ? err.message
          : 'Unable to submit support ticket right now. Please try again.',
      )
    }
  }

  const bodyContent = (
    <>
      {/* Search + category filter */}
      <div className="space-y-4 pb-6">
        <div className="relative max-w-md">
          <svg
            viewBox="0 0 24 24"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4-4" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search help articles..."
            className="w-full rounded-full border border-black/[0.09] bg-white py-2.5 pl-10 pr-4 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                haptic.tap()
                setActiveCategory(cat)
              }}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                activeCategory === cat
                  ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                  : 'bg-white text-foreground/70 ring-1 ring-black/[0.08] hover:text-foreground',
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Expandable Knowledge Base */}
      <section aria-label="Knowledge base" className="divide-y divide-black/[0.07] border-t border-black/[0.07]">
        {filtered.map((item) => {
          const isOpen = openArticleId === item.id
          return (
            <div key={item.id} className="py-4">
              <button
                type="button"
                onClick={() => {
                  haptic.tap()
                  setOpenArticleId((cur) => (cur === item.id ? null : item.id))
                }}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-4 text-left"
              >
                <div>
                  <span className="text-[11px] font-medium text-[#1f74d1]">{item.category}</span>
                  <p className="mt-0.5 text-sm font-medium text-foreground">{item.q}</p>
                </div>
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-transform',
                    isOpen && 'rotate-45 bg-[#EAF4FF] text-[#1f74d1]',
                  )}
                >
                  +
                </span>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                      {item.a}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}

        {filtered.length === 0 && (
          <p className="py-8 text-sm text-muted-foreground">
            No articles matched “{query}”. Open a support ticket below and we’ll help directly.
          </p>
        )}
      </section>

      {/* Support Ticket Form + Ticket History */}
      <section className="mt-12 grid grid-cols-1 gap-10 border-t border-black/[0.08] pt-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 className="text-base font-semibold text-foreground">Contact support</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Need a legal name update, account help, or moderation clarification? We typically respond within 1 business day.
          </p>

          <form onSubmit={handleSubmitTicket} className="mt-5 space-y-4">
            <div>
              <label className="text-xs font-medium text-foreground/80">Topic</label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
              >
                {TICKET_TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-foreground/80">Subject</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your request"
                className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-foreground/80">Details</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share any listing address, offer ID, or context..."
                className="mt-1.5 w-full resize-none rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
              />
            </div>

            {ticketError && (
              <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2 text-xs text-red-700">
                {ticketError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-[#1f74d1]">
                {submittedId ? `Ticket ${submittedId} submitted ✓` : ''}
              </span>
              <motion.button
                type="submit"
                disabled={submitting}
                whileHover={{ y: -1, scale: 1.01 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING}
                className="inline-flex min-w-[140px] items-center justify-center rounded-full bg-[#1f74d1] px-5 py-2.5 text-xs font-medium text-white shadow-[0_10px_24px_-12px_rgba(31,116,209,0.75)] hover:bg-[#1965ba] disabled:opacity-50"
              >
                {submitting ? <Spinner className="h-3.5 w-3.5 text-white" /> : 'Submit ticket'}
              </motion.button>
            </div>
          </form>
        </div>

        {/* Ticket History */}
        <div className="lg:col-span-5">
          <h2 className="text-base font-semibold text-foreground">
            Your tickets ({tickets.length})
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Track open and past support requests.
          </p>

          <ul className="mt-5 divide-y divide-black/[0.06] border-t border-black/[0.06]">
            {tickets.map((t) => (
              <li key={t.id} className="py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium text-muted-foreground">
                    {t.id}
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-[10px] font-medium capitalize',
                      t.status === 'resolved'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-800',
                    )}
                  >
                    {t.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="mt-1 text-sm font-medium text-foreground">{t.subject}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {t.category} · {t.createdAt}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )

  if (hydrated && isAuthenticated) {
    return (
      <AppShell>
        <div className="max-w-4xl">
          <div className="border-b border-black/[0.07] pb-6">
            <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
              Help Centre
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Clear answers on how HOUSEIWANT works, how your privacy is protected, and direct support when you need a human.
            </p>
          </div>
          <div className="mt-6">{bodyContent}</div>
        </div>
      </AppShell>
    )
  }

  return (
    <EditorialPage
      eyebrow="Help Centre"
      title="How can we help?"
      description="Clear answers on how HOUSEIWANT works, how your privacy is protected, and direct support when you need a human."
    >
      {bodyContent}
    </EditorialPage>
  )
}
