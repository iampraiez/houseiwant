'use client'

import { useState } from 'react'
import Link from 'next/link'
import { EditorialPage, EditorialSection } from '@/components/landing/editorial-page'

const ARTICLES = [
  {
    q: 'Platform scope & boundaries',
    a: 'HOUSEIWANT coordinates discovery, saved searches, private messaging, tour scheduling, versioned offers, reusable rental applications, and document exchange. Physical inspections, formal appraisals, title search, mortgage lending, and legal closing are always handled by independent licensed professionals.',
  },
  {
    q: 'Listing verification',
    a: 'Listings are synced from regional feeds or submitted by identity-verified owners and landlords, then cross-checked against available municipal public records where supported.',
  },
  {
    q: 'Messaging privacy',
    a: 'All conversations stay inside HOUSEIWANT Messages so your personal phone number and private email remain hidden until you choose to share them.',
  },
  {
    q: 'Reusable rental applications',
    a: 'Complete your renter profile and documents once, then attach them to participating rental listings in one tap while tracking review updates on your Activity timeline.',
  },
  {
    q: 'Currencies (USD & NGN)',
    a: 'Switch display currency between USD ($) and NGN (₦) during onboarding, on the pricing section, or anytime in Account Settings.',
  },
]

export default function HelpPage() {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const filtered = ARTICLES.filter(
    (a) => !q || a.q.toLowerCase().includes(q) || a.a.toLowerCase().includes(q),
  )

  return (
    <EditorialPage
      eyebrow="Help Centre"
      title="How can we help?"
      description="Direct answers on how HOUSEIWANT works, how your privacy is protected, and where external professionals step in."
    >
      <div className="relative mb-6 max-w-md">
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4-4" />
        </svg>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter topics..."
          className="w-full rounded-xl border border-black/[0.09] bg-white py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#62B2FE] focus:outline-none"
        />
      </div>

      <div>
        {filtered.map((item) => (
          <EditorialSection key={item.q} heading={item.q}>
            <p>{item.a}</p>
          </EditorialSection>
        ))}
        {filtered.length === 0 && (
          <p className="py-6 text-sm text-muted-foreground">
            No topics matched &ldquo;{query}&rdquo;. Reach out via{' '}
            <Link href="/contact" className="link-fill font-medium">
              Contact support
            </Link>
            .
          </p>
        )}
      </div>
    </EditorialPage>
  )
}
