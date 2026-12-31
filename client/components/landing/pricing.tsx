'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { Reveal } from '@/components/ui/reveal'
import { SectionHeading } from '@/components/landing/section-heading'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

type BillingCycle = 'monthly' | 'yearly'
type Currency = 'USD' | 'NGN'

const FREE_FEATURES = [
  'Unlimited browsing with real maps, walkthrough videos & NGN / USD pricing',
  'Private messaging, tour scheduling (.ics) & structured offers / direct deals',
  '1 active search alert (Daily / Weekly), 1 collection & 2-home comparison',
  '1 active property listing (plus unlimited drafts) & up to 3 stored documents',
]

const PLUS_FEATURES = [
  'Everything in Free, plus:',
  'Unlimited saved searches & real-time Instant alerts before homes go',
  'Unlimited collections & 4-home side-by-side comparison',
  'Unlimited Document Centre vault & one-click e-signature requests',
  'Unlimited active listings, priority search placement & full seller analytics',
]

const FREE_PRICE: Record<Currency, string> = {
  USD: '$0',
  NGN: '₦0',
}

const PLUS_PRICING: Record<
  Currency,
  Record<BillingCycle, { price: string; original?: string; billing: string; badge: string }>
> = {
  USD: {
    monthly: {
      price: '$12',
      billing: 'Billed monthly. Cancel anytime.',
      badge: 'Early access',
    },
    yearly: {
      price: '$9',
      original: '$12',
      billing: 'Billed $108 once a year. Cancel anytime.',
      badge: 'Save 25% early',
    },
  },
  NGN: {
    monthly: {
      price: '₦12,000',
      billing: 'Billed monthly. Cancel anytime.',
      badge: 'Early access',
    },
    yearly: {
      price: '₦9,000',
      original: '₦12,000',
      billing: 'Billed ₦108,000 once a year. Cancel anytime.',
      badge: 'Save 25% early',
    },
  },
}

function Check() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="mt-0.5 h-4 w-4 shrink-0 text-brand-ink"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

export function Pricing() {
  const { hydrated, isAuthenticated, user } = useHouseIWant()
  const [billing, setBilling] = useState<BillingCycle>('yearly')
  const [currency, setCurrency] = useState<Currency>('USD')
  const paid = PLUS_PRICING[currency][billing]
  const signedIn = hydrated && isAuthenticated
  const isPlus = signedIn && user.subscription?.plan === 'plus'

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="relative px-5 py-24 sm:px-8 sm:py-32"
    >
      <SectionHeading
        id="pricing-heading"
        eyebrow="Pricing"
        title="Start free. Upgrade when you’re ready to move."
        description="List and browse for free, or unlock full coordination tools with one simple plan."
      />

      {/* USD / NGN currency toggle */}
      <div className="mt-8 flex justify-center">
        <div
          role="group"
          aria-label="Display currency"
          className="inline-flex items-center rounded-full bg-foreground/[0.055] p-1 shadow-[inset_0_1px_2px_rgba(12,13,15,0.06)] ring-1 ring-black/[0.05]"
        >
          {(['USD', 'NGN'] as const).map((cur) => {
            const active = currency === cur
            return (
              <motion.button
                key={cur}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  if (currency !== cur) haptic.tap()
                  setCurrency(cur)
                }}
                aria-pressed={active}
                className={cn(
                  'relative rounded-full px-4 py-1.5 text-xs font-semibold transition-colors',
                  active ? 'text-[#04121f]' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="pricing-currency-pill"
                    className="absolute inset-0 rounded-full bg-white shadow-sm ring-1 ring-black/[0.06]"
                    transition={{ type: 'spring', stiffness: 480, damping: 32 }}
                  />
                )}
                <span className="relative">{cur === 'USD' ? '$ USD' : '₦ NGN'}</span>
              </motion.button>
            )
          })}
        </div>
      </div>

      <div className="mx-auto mt-10 grid max-w-4xl gap-5 sm:mt-12 md:grid-cols-2 md:gap-6">
        {/* Card 1: Free tier */}
        <Reveal delay={0} className="h-full">
          <article className="relative flex h-full flex-col rounded-[1.75rem] bg-white/75 p-7 ring-1 ring-black/[0.06] sm:p-9">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-medium text-foreground">Free</h3>
              <span className="rounded-full bg-foreground/[0.05] px-3 py-1 text-xs font-medium text-muted-foreground">
                For getting started
              </span>
            </div>

            <div className="mt-6 flex items-end gap-2">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={currency}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.18 }}
                  className="text-5xl font-medium tracking-[-0.04em] text-foreground sm:text-6xl"
                >
                  {FREE_PRICE[currency]}
                </motion.span>
              </AnimatePresence>
              <span className="pb-2 text-sm text-muted-foreground">/forever</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Browse homes, list your property, and message directly — no card required.
            </p>

            <ul className="mt-8 flex-1 space-y-3 border-t border-border pt-8 text-sm text-foreground/75">
              {FREE_FEATURES.map((item) => (
                <li key={item} className="flex gap-3">
                  <Check />
                  {item}
                </li>
              ))}
            </ul>

            <LiquidMetalButton
              href={
                signedIn
                  ? user.isAdmin
                    ? '/admin'
                    : '/dashboard'
                  : `/signup?plan=free&currency=${currency}`
              }
              variant="dark"
              fullWidth
              className="mt-10"
            >
              {signedIn ? 'Open Workspace' : 'Get Started Free'}
            </LiquidMetalButton>
          </article>
        </Reveal>

        {/* Card 2: Paid plan with Monthly / Yearly toggle */}
        <Reveal delay={0.08} className="h-full">
          <article className="relative flex h-full flex-col rounded-[1.75rem] bg-white p-7 shadow-[0_30px_70px_-35px_rgba(31,116,209,0.4)] ring-1 ring-[#62B2FE]/45 sm:p-9">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-medium text-foreground">Plus</h3>
              <span className="rounded-full bg-[#62B2FE] px-3 py-1 text-xs font-medium text-[#04121f]">
                {paid.badge}
              </span>
            </div>

            {/* Inline Monthly / Yearly billing toggle */}
            <div
              role="group"
              aria-label="Billing cycle"
              className="mt-5 inline-flex w-fit items-center rounded-full bg-foreground/[0.045] p-1 ring-1 ring-black/[0.04]"
            >
              {(['monthly', 'yearly'] as const).map((cycle) => {
                const active = billing === cycle
                return (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() => {
                      if (billing !== cycle) haptic.tap()
                      setBilling(cycle)
                    }}
                    aria-pressed={active}
                    className={cn(
                      'relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                      active ? 'text-[#04121f]' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="pricing-billing-pill"
                        className="absolute inset-0 rounded-full bg-white shadow-sm ring-1 ring-black/[0.06]"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      />
                    )}
                    <span className="relative inline-flex items-center gap-1.5 capitalize">
                      {cycle}
                      {cycle === 'yearly' && (
                        <span className="rounded-full bg-brand-tint px-1.5 py-0.5 text-[10px] font-semibold text-brand-ink">
                          -25%
                        </span>
                      )}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-end gap-2">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={`${currency}-${billing}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className={cn(
                    'font-medium tracking-[-0.04em] text-foreground',
                    currency === 'NGN' ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-6xl',
                  )}
                >
                  {paid.price}
                </motion.span>
              </AnimatePresence>
              <span className="pb-1.5 text-sm text-muted-foreground">/month</span>
              {paid.original && (
                <span className="pb-1.5 text-sm text-foreground/35 line-through">
                  <span className="sr-only">Originally </span>
                  {paid.original}
                </span>
              )}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{paid.billing}</p>

            <ul className="mt-8 flex-1 space-y-3 border-t border-border pt-8 text-sm text-foreground/75">
              {PLUS_FEATURES.map((item, idx) => (
                <li
                  key={item}
                  className={cn('flex gap-3', idx === 0 && 'font-medium text-foreground')}
                >
                  {idx > 0 && <Check />}
                  {item}
                </li>
              ))}
            </ul>

            <LiquidMetalButton
              href={
                signedIn
                  ? isPlus
                    ? '/account'
                    : `/checkout?billing=${billing}&currency=${currency}`
                  : `/signup?plan=plus&billing=${billing}&currency=${currency}`
              }
              variant="accent"
              fullWidth
              className="mt-10"
            >
              {isPlus ? 'Manage Plus Plan' : signedIn ? 'Upgrade to Plus' : 'Start Your Journey'}
            </LiquidMetalButton>
          </article>
        </Reveal>
      </div>

      <p className="mt-10 text-center text-sm text-muted-foreground">
        No hidden fees. Switch plans or cancel anytime.
      </p>
    </section>
  )
}
