'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { BrandName, Logo } from '@/components/ui/logo'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { Spinner } from '@/components/ui/spinner'
import { ApiError, apiFetch } from '@/lib/api/client'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { haptic } from '@/lib/haptics'
import type { UserProfile } from '@/lib/data/types'
import { cn } from '@/lib/utils'

const PLANS = {
  USD: {
    monthly: { price: '$12', period: '/month', total: '$12 billed monthly' },
    yearly: { price: '$9', period: '/month', total: '$108 billed yearly (-25%)' },
  },
  NGN: {
    monthly: { price: '₦12,000', period: '/month', total: '₦12,000 billed monthly' },
    yearly: { price: '₦9,000', period: '/month', total: '₦108,000 billed yearly (-25%)' },
  },
} as const

const SPRING = { type: 'spring' as const, stiffness: 460, damping: 28 }

function CheckoutContent() {
  const router = useRouter()
  const params = useSearchParams()
  const { user, applyAuthSession } = useHouseIWant()

  const initialBilling = params.get('billing') === 'monthly' ? 'monthly' : 'yearly'
  const initialCurrency = params.get('currency') === 'NGN' ? 'NGN' : 'USD'

  const [billing, setBilling] = useState<'monthly' | 'yearly'>(initialBilling)
  const [currency, setCurrency] = useState<'USD' | 'NGN'>(initialCurrency)
  const [method, setMethod] = useState<'card' | 'transfer'>('card')
  const [cardNumber, setCardNumber] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvc, setCvc] = useState('')
  const [paying, setPaying] = useState(false)
  const [skipping, setSkipping] = useState(false)
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<null | {
    ref: string
    renewsAt: string
    amount: string
    cycle: 'monthly' | 'yearly'
  }>(null)

  const activePricing = PLANS[currency][billing]

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (method === 'card' && (cardNumber.replace(/\s/g, '').length < 12 || !expiry.trim() || cvc.length < 3)) {
      haptic.error()
      setError('Enter valid card details, or switch to bank transfer / Free plan below.')
      return
    }
    haptic.step()
    setPaying(true)
    const renewalDate = new Date()
    if (billing === 'yearly') {
      renewalDate.setFullYear(renewalDate.getFullYear() + 1)
    } else {
      renewalDate.setMonth(renewalDate.getMonth() + 1)
    }
    const renewsAt = renewalDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
    try {
      const res = await apiFetch<{ ok: boolean; user?: UserProfile; subscription?: UserProfile['subscription'] }>(
        '/api/billing/subscribe',
        {
          method: 'POST',
          body: JSON.stringify({ plan: 'plus', billing, currency, renewsAt }),
        },
      )
      await applyAuthSession(
        res.user ?? {
          ...user,
          currency,
          subscription: res.subscription ?? {
            plan: 'plus',
            billing,
            status: 'active',
            renewsAt,
            cancelAtPeriodEnd: false,
          },
        },
      )
      setPaying(false)
      haptic.success()
      setReceipt({
        ref: `HIW-${Math.floor(100000 + Math.random() * 900000)}`,
        renewsAt,
        amount: activePricing.total,
        cycle: billing,
      })
    } catch (err) {
      setPaying(false)
      haptic.error()
      setError(
        err instanceof ApiError
          ? err.message
          : 'Payment could not be completed right now. Please try again.',
      )
    }
  }

  const handleChooseFree = async () => {
    haptic.tap()
    setSkipping(true)
    setError('')
    try {
      const res = await apiFetch<{ ok: boolean; user?: UserProfile; subscription?: UserProfile['subscription'] }>(
        '/api/billing/subscribe',
        {
          method: 'POST',
          body: JSON.stringify({ plan: 'free', currency }),
        },
      )
      await applyAuthSession(
        res.user ?? {
          ...user,
          currency,
          subscription: res.subscription ?? { plan: 'free', status: 'active' },
        },
      )
      setSkipping(false)
      router.push(user.hasCompletedOnboarding ? '/dashboard' : '/onboarding')
    } catch (err) {
      setSkipping(false)
      haptic.error()
      setError(err instanceof ApiError ? err.message : 'Unable to update plan right now.')
    }
  }

  return (
    <div className="min-h-dvh px-5 py-8 sm:px-8">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <Link href="/" aria-label="HOUSEIWANT home">
          <Logo />
        </Link>
        <button
          type="button"
          disabled={skipping}
          onClick={handleChooseFree}
          className="link-fill text-xs font-medium"
        >
          Continue with Free plan →
        </button>
      </header>

      <main className="mx-auto mt-10 max-w-4xl pb-12">
        <div className="border-b border-black/[0.07] pb-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#1f74d1]">
            Complete your plan
          </p>
          <h1 className="mt-1.5 text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
            Activate <BrandName /> Plus
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Unlock full coordination tools now, or start on the Free plan and upgrade anytime.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left 7 cols: Payment method & form (frameless on page background) */}
          <form onSubmit={handleSubscribe} className="space-y-6 lg:col-span-7">
            {/* Currency & Billing toggles */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-black/[0.08]">
                {(['USD', 'NGN'] as const).map((cur) => (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => {
                      haptic.tap()
                      setCurrency(cur)
                    }}
                    className={cn(
                      'rounded-full px-3.5 py-1 text-xs font-medium transition-colors',
                      currency === cur
                        ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/40'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {cur === 'USD' ? '$ USD' : '₦ NGN'}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-black/[0.08]">
                {(['monthly', 'yearly'] as const).map((cyc) => (
                  <button
                    key={cyc}
                    type="button"
                    onClick={() => {
                      haptic.tap()
                      setBilling(cyc)
                    }}
                    className={cn(
                      'rounded-full px-3.5 py-1 text-xs font-medium capitalize transition-colors',
                      billing === cyc
                        ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/40'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {cyc}
                    {cyc === 'yearly' && <span className="ml-1 text-[10px]">-25%</span>}
                  </button>
                ))}
              </div>
            </div>

            {/* Payment method switcher */}
            <div>
              <p className="text-xs font-medium text-foreground/80">Payment method</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(
                  [
                    { id: 'card', label: 'Debit / Credit card' },
                    { id: 'transfer', label: 'Instant bank transfer' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      haptic.tap()
                      setMethod(m.id)
                      setError('')
                    }}
                    className={cn(
                      'rounded-full px-4 py-1.5 text-xs font-medium transition-colors',
                      method === m.id
                        ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                        : 'bg-white text-foreground/75 ring-1 ring-black/[0.08] hover:text-foreground',
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {method === 'card' ? (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-foreground/80">Card number</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="4242 4242 4242 4242"
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-foreground/80">Expiry</label>
                    <input
                      type="text"
                      value={expiry}
                      onChange={(e) => setExpiry(e.target.value)}
                      placeholder="MM / YY"
                      className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-foreground/80">CVC</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={cvc}
                      onChange={(e) => setCvc(e.target.value)}
                      placeholder="123"
                      className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-white px-4 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-sm"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="border-y border-black/[0.07] py-4 text-xs leading-relaxed text-muted-foreground">
                <p className="font-medium text-foreground">Instant transfer checkout</p>
                <p className="mt-1">
                  Click below to confirm your {activePricing.total} transfer reference via our connected payment partner (Paystack / Stripe).
                </p>
              </div>
            )}

            {error && <p className="text-xs text-[#d9435f]">{error}</p>}

            <div className="space-y-4 pt-2">
              <LiquidMetalButton type="submit" variant="accent" fullWidth disabled={paying}>
                {paying ? (
                  <Spinner className="h-4 w-4 text-white" />
                ) : (
                  `Pay ${activePricing.price}${activePricing.period} & continue`
                )}
              </LiquidMetalButton>

              <p className="text-center text-xs text-muted-foreground">
                Not ready to pay? Continue on the{' '}
                <button
                  type="button"
                  disabled={skipping}
                  onClick={handleChooseFree}
                  className="link-fill font-medium"
                >
                  Free plan
                </button>{' '}
                for now.
              </p>
            </div>
          </form>

          {/* Right 5 cols: Frameless plan summary */}
          <aside className="border-t border-black/[0.07] pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Order summary
            </p>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-4xl font-semibold tracking-tight text-foreground tabular-nums">
                {activePricing.price}
              </span>
              <span className="text-sm text-muted-foreground">{activePricing.period}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{activePricing.total}</p>

            <ul className="mt-6 space-y-2.5 border-t border-black/[0.06] pt-5 text-xs text-foreground/80">
              <li>· Unlimited saved searches & real-time Instant alerts</li>
              <li>· Unlimited collections & 4-home side-by-side comparison</li>
              <li>· Unlimited Document Centre vault & one-click e-signature requests</li>
              <li>· Unlimited active listings, priority search placement & full analytics</li>
            </ul>

            <p className="mt-6 border-t border-black/[0.06] pt-4 text-[11px] leading-relaxed text-muted-foreground">
              No hidden fees. Cancel auto-renewal anytime from Account Settings — Plus stays active until your period ends.
            </p>
          </aside>
        </div>
      </main>

      {/* Clean Editorial Payment Confirmation Modal — no generic boxed top icon */}
      <AnimatePresence>
        {receipt && (
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-confirmed-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="relative z-10 w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-7 shadow-[0_28px_70px_-34px_rgba(16,40,70,0.35)]"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1f74d1]">
                Payment confirmed
              </p>
              <h2
                id="payment-confirmed-title"
                className="mt-2 font-serif text-3xl font-normal italic tracking-tight text-foreground"
              >
                Welcome to Plus.
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Your subscription is active and a receipt has been sent to{' '}
                <span className="font-medium text-foreground">{user.email}</span>.
              </p>

              <dl className="mt-6 divide-y divide-black/[0.06] border-y border-black/[0.06] text-xs">
                <div className="flex justify-between py-2.5">
                  <dt className="text-muted-foreground">Plan</dt>
                  <dd className="font-medium capitalize text-foreground">
                    HOUSEIWANT Plus ({receipt.cycle})
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-muted-foreground">Amount</dt>
                  <dd className="font-medium text-foreground tabular-nums">{receipt.amount}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-muted-foreground">Reference</dt>
                  <dd className="font-mono text-foreground">{receipt.ref}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-muted-foreground">Next renewal</dt>
                  <dd className="font-medium text-foreground tabular-nums">{receipt.renewsAt}</dd>
                </div>
              </dl>

              <div className="mt-6">
                <LiquidMetalButton
                  variant="accent"
                  fullWidth
                  onClick={() => {
                    haptic.step()
                    router.push(user.hasCompletedOnboarding ? '/dashboard' : '/onboarding')
                  }}
                >
                  {user.hasCompletedOnboarding ? 'Go to Dashboard →' : 'Continue to setup →'}
                </LiquidMetalButton>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
          <PageSkeleton variant="split" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  )
}
