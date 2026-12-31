'use client'

import { Suspense, useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import heroHome from '@/public/images/hero-home-day.png'
import { BrandName } from '@/components/ui/logo'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { Spinner } from '@/components/ui/spinner'
import { ApiError, apiFetch } from '@/lib/api/client'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import type { PersonaRole, UserProfile } from '@/lib/data/types'
import { cn } from '@/lib/utils'

const INTENTS: { id: PersonaRole; label: string; caption: string }[] = [
  { id: 'buyer', label: 'Buy', caption: 'Search verified homes, schedule tours, and track every offer.' },
  { id: 'renter', label: 'Rent', caption: 'Tour virtually and send one reusable rental application.' },
  { id: 'seller', label: 'Sell / List', caption: 'Publish your property, set viewing windows, and manage inquiries.' },
]

const COUNTRY_CODES: { code: string; dial: string; label: string; currency: 'NGN' | 'USD' }[] = [
  { code: 'NG', dial: '+234', label: '🇳🇬 +234 (NG)', currency: 'NGN' },
  { code: 'US', dial: '+1', label: '🇺🇸 +1 (US)', currency: 'USD' },
  { code: 'GB', dial: '+44', label: '🇬🇧 +44 (UK)', currency: 'USD' },
  { code: 'CA', dial: '+1', label: '🇨🇦 +1 (CA)', currency: 'USD' },
  { code: 'GH', dial: '+233', label: '🇬🇭 +233 (GH)', currency: 'USD' },
  { code: 'KE', dial: '+254', label: '🇰🇪 +254 (KE)', currency: 'USD' },
  { code: 'ZA', dial: '+27', label: '🇿🇦 +27 (ZA)', currency: 'USD' },
]

function triggerHaptic(ms = 8) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(ms)
  }
}

function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-5.5 0-9.5-4.5-10.5-8 .54-1.88 1.94-4.12 4.18-5.76M9.9 4.24A10.94 10.94 0 0 1 12 4c5.5 0 9.5 4.5 10.5 8a11.78 11.78 0 0 1-2.55 4.32M14.12 14.12a3 3 0 1 1-4.24-4.24M2 2l20 20" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M1.5 12C2.5 8.5 6.5 4 12 4s9.5 4.5 10.5 8c-1 3.5-5 8-10.5 8S2.5 15.5 1.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function SignupFormContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { hydrated, isAuthenticated, user, applyAuthSession } = useHouseIWant()

  const plan = searchParams.get('plan')
  const billing = searchParams.get('billing') || 'yearly'
  const explicitCurrency = searchParams.get('currency')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [countryCode, setCountryCode] = useState(explicitCurrency === 'USD' ? 'US' : 'NG')
  const [phoneLocal, setPhoneLocal] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [intent, setIntent] = useState<PersonaRole>('buyer')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Redirect already-authenticated & verified users away from signup
  useEffect(() => {
    if (!hydrated || !isAuthenticated || submitting) return
    if (!user.verifications.email) {
      router.replace(`/verify-email?email=${encodeURIComponent(user.email)}`)
      return
    }
    if (plan === 'plus' && !user.isAdmin) {
      router.replace(`/checkout?billing=${encodeURIComponent(billing)}&currency=${encodeURIComponent(explicitCurrency || user.currency || 'NGN')}`)
      return
    }
    router.replace(user.isAdmin ? '/admin' : user.hasCompletedOnboarding === false ? '/onboarding' : '/dashboard')
  }, [hydrated, isAuthenticated, submitting, user.verifications.email, user.email, user.isAdmin, user.hasCompletedOnboarding, user.currency, plan, billing, explicitCurrency, router])

  const activeCountry = COUNTRY_CODES.find((c) => c.code === countryCode) ?? COUNTRY_CODES[0]
  const currency: 'USD' | 'NGN' = activeCountry.currency
  const activeIntent = INTENTS.find((i) => i.id === intent) ?? INTENTS[0]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const digitsOnly = phoneLocal.replace(/\D/g, '')
    if (!name.trim() || !email.trim() || digitsOnly.length < 7 || password.length < 6) {
      setError('Enter your name, email, valid phone number, and a password of at least 6 characters.')
      return
    }

    setSubmitting(true)
    const cleanEmail = email.trim()
    const fullPhone = `${activeCountry.dial} ${phoneLocal.trim()}`
    try {
      const res = await apiFetch<{ ok: boolean; user: UserProfile }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: cleanEmail,
          phone: fullPhone,
          password,
          persona: intent,
          currency,
        }),
      })
      await applyAuthSession(res.user)
      setSubmitting(false)
      const nextParams = new URLSearchParams({ email: cleanEmail })
      if (plan === 'plus') {
        nextParams.set('plan', 'plus')
        nextParams.set('billing', billing)
        nextParams.set('currency', currency)
      }
      router.push(`/verify-email?${nextParams.toString()}`)
    } catch (err) {
      setSubmitting(false)
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to create your account right now. Please try again.',
      )
    }
  }

  return (
    <div className="relative mx-auto flex min-h-dvh max-w-7xl items-center px-4 py-8 sm:p-6">
      <div className="grid w-full grid-cols-1 gap-5 md:min-h-[680px] md:grid-cols-2 lg:gap-6">
        {/* Left panel: Frameless Signup Form directly on page background */}
        <div className="relative flex flex-col justify-center px-4 pb-14 pt-20 sm:px-10 sm:py-14">
          <Link
            href="/"
            aria-label="Back to HOUSEIWANT home"
            title="Back to home"
            className="absolute left-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.06] bg-white/90 text-[#62B2FE] shadow-sm transition-all hover:scale-105 hover:border-[#62B2FE]/50 hover:bg-brand-tint/60 sm:left-7 sm:top-7"
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" />
            </svg>
          </Link>

          <motion.main
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto w-full max-w-sm"
          >
            <h1 className="text-3xl font-medium tracking-[-0.03em] text-foreground">
              Join <BrandName />
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Free to start. Switch roles or adjust alerts anytime.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {/* Tactile themed segmented toggle */}
              <div>
                <span className="text-xs font-medium text-foreground/80">I’m here to</span>
                <div
                  role="tablist"
                  aria-label="Primary goal"
                  className="mt-2 grid grid-cols-3 rounded-full bg-foreground/[0.06] p-1 shadow-[inset_0_1px_2px_rgba(12,13,15,0.08)] ring-1 ring-black/[0.06]"
                >
                  {INTENTS.map((item) => {
                    const active = intent === item.id
                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        whileTap={{ scale: 0.95 }}
                        transition={{ type: 'spring', stiffness: 600, damping: 28 }}
                        onClick={() => {
                          if (intent !== item.id) triggerHaptic(8)
                          setIntent(item.id)
                        }}
                        className={cn(
                          'relative rounded-full py-2 text-xs font-medium transition-colors',
                          active ? 'text-[#04121f]' : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="signup-intent-pill"
                            className="absolute inset-0 rounded-full bg-[#62B2FE] shadow-[0_3px_10px_-2px_rgba(31,116,209,0.55),inset_0_1px_0_rgba(255,255,255,0.45)]"
                            transition={{ type: 'spring', stiffness: 520, damping: 30, mass: 0.7 }}
                          />
                        )}
                        <span className="relative">{item.label}</span>
                      </motion.button>
                    )
                  })}
                </div>
                <div className="mt-2 min-h-[20px]">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={activeIntent.id}
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -3 }}
                      transition={{ duration: 0.18 }}
                      className="text-xs text-muted-foreground"
                    >
                      {activeIntent.caption}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-foreground/80">Full name</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Maya Lin"
                  className="mt-1.5 w-full rounded-2xl border border-black/[0.09] bg-white/90 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-foreground/80">Email address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="maya@example.com"
                  className="mt-1.5 w-full rounded-2xl border border-black/[0.09] bg-white/90 px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-sm"
                />
              </label>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-foreground/80">Phone number</span>
                  <span className="text-[11px] font-medium text-[#1f74d1]">
                    Prices in {currency === 'NGN' ? '₦ NGN' : '$ USD'}
                  </span>
                </div>
                <div className="mt-1.5 flex gap-2">
                  <select
                    aria-label="Country code"
                    value={countryCode}
                    onChange={(e) => {
                      triggerHaptic(6)
                      setCountryCode(e.target.value)
                    }}
                    className="w-[126px] shrink-0 rounded-2xl border border-black/[0.09] bg-white/90 px-2.5 py-3 text-base text-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-xs"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    required
                    value={phoneLocal}
                    onChange={(e) => setPhoneLocal(e.target.value)}
                    placeholder={countryCode === 'NG' ? '803 123 4567' : '503 555 0148'}
                    className="min-w-0 flex-1 rounded-2xl border border-black/[0.09] bg-white/90 px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-foreground/80">Password</span>
                <div className="relative mt-1.5">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className={cn(
                      'w-full rounded-2xl border border-black/[0.09] bg-white/90 px-4 py-3 pr-12 text-foreground placeholder:text-sm placeholder:tracking-normal placeholder:text-muted-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none',
                      showPassword || !password
                        ? 'text-sm tracking-normal'
                        : 'text-[16px] leading-snug tracking-[0.16em]',
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <EyeIcon visible={showPassword} />
                  </button>
                </div>
              </label>

              {error && (
                <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">{error}</p>
              )}

              <div className="pt-1">
                <LiquidMetalButton type="submit" variant="accent" fullWidth disabled={submitting}>
                  {submitting ? <Spinner label="Creating account" /> : 'Create account'}
                </LiquidMetalButton>
              </div>
            </form>

            <p className="mt-5 text-center text-xs text-muted-foreground">
              Already have an account?{' '}
              <Link href="/login" className="link-fill font-medium">
                Sign in
              </Link>
            </p>
          </motion.main>
        </div>

        {/* Right panel: Editorial Get Started + Architectural Showcase */}
        <aside className="relative hidden min-h-[540px] overflow-hidden rounded-[2rem] border border-black/[0.06] shadow-[0_30px_70px_-42px_rgba(16,40,70,0.3)] md:flex md:flex-col md:justify-between">
          <Image
            src={heroHome}
            alt="Sunlit architectural home exterior with warm timber facade"
            fill
            priority
            placeholder="blur"
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#07111c]/55 via-[#07111c]/20 to-[#07111c]/82" />

          <div className="relative z-10 p-8 lg:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#7dd3fc]">
              Get started
            </p>
            <h2 className="mt-2 font-serif text-3xl font-normal italic leading-tight text-white lg:text-4xl">
              Your next chapter starts calm.
            </h2>
          </div>

          <div className="relative z-10 p-8 text-white lg:p-10">
            <p className="font-serif text-2xl italic leading-snug text-white/95 lg:text-3xl">
              &ldquo;Every viewing, message, and document stayed organized in one place from day one.&rdquo;
            </p>
            <div className="mt-5 grid grid-cols-3 gap-4 border-t border-white/15 pt-5 text-left">
              <div>
                <p className="text-lg font-medium text-white">120k+</p>
                <p className="text-[11px] text-white/70">Verified listings</p>
              </div>
              <div>
                <p className="text-lg font-medium text-white">Private</p>
                <p className="text-[11px] text-white/70">In-app messaging</p>
              </div>
              <div>
                <p className="text-lg font-medium text-white">$0</p>
                <p className="text-[11px] text-white/70">To get started</p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
          <PageSkeleton variant="split" />
        </div>
      }
    >
      <SignupFormContent />
    </Suspense>
  )
}
