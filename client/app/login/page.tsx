'use client'

import { Suspense, useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'motion/react'
import heroHome from '@/public/images/hero-home-day.png'
import { BrandName } from '@/components/ui/logo'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { Spinner } from '@/components/ui/spinner'
import { haptic } from '@/lib/haptics'
import { ApiError, IS_API_MOCKING, apiFetch } from '@/lib/api/client'
import { safeInternalPath } from '@/lib/security'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import type { UserProfile } from '@/lib/data/types'
import { cn } from '@/lib/utils'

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

interface LoginResponse {
  ok: boolean
  user?: UserProfile
  isAdmin?: boolean
  requires2fa?: boolean
  needsOnboarding?: boolean
}

function LoginContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { hydrated, isAuthenticated, user, applyAuthSession } = useHouseIWant()

  const [email, setEmail] = useState(IS_API_MOCKING ? 'maya.lin@example.com' : '')
  const [password, setPassword] = useState(IS_API_MOCKING ? 'houseiwant2026' : '')
  const [showPassword, setShowPassword] = useState(false)
  const [requires2fa, setRequires2fa] = useState(false)
  const [twoFaCode, setTwoFaCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Redirect already-authenticated & verified users straight to their workspace
  useEffect(() => {
    if (!hydrated || !isAuthenticated || submitting || requires2fa) return
    if (!user.verifications.email) {
      router.replace(`/verify-email?email=${encodeURIComponent(user.email)}`)
      return
    }
    router.replace(user.isAdmin ? '/admin' : user.hasCompletedOnboarding === false ? '/onboarding' : '/dashboard')
  }, [hydrated, isAuthenticated, user.verifications.email, user.email, user.isAdmin, user.hasCompletedOnboarding, submitting, requires2fa, router])

  const completeSignIn = async (res: LoginResponse) => {
    if (!res.user) {
      throw new Error('Authentication session could not be established.')
    }
    await applyAuthSession(res.user)
    haptic.success()
    setSubmitting(false)
    if (res.isAdmin || res.user.isAdmin) {
      router.push('/admin')
      return
    }
    if (res.needsOnboarding || res.user.hasCompletedOnboarding === false) {
      router.push('/onboarding')
      return
    }
    const nextDest = safeInternalPath(searchParams.get('next'), '/dashboard')
    router.push(nextDest)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (requires2fa) {
      if (!twoFaCode.trim()) {
        haptic.error()
        setError('Enter your 6-digit authenticator code or a recovery code.')
        return
      }
      haptic.step()
      setSubmitting(true)
      try {
        const res = await apiFetch<LoginResponse>('/api/auth/2fa/challenge', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), code: twoFaCode.trim() }),
        })
        await completeSignIn(res)
      } catch (err) {
        haptic.error()
        setError(err instanceof ApiError ? err.message : 'Unable to verify code. Please try again.')
        setSubmitting(false)
      }
      return
    }

    if (!email.trim() || !password.trim()) {
      haptic.error()
      setError('Please enter your email and password.')
      return
    }

    haptic.step()
    setSubmitting(true)
    try {
      const res = await apiFetch<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      })
      if (res.requires2fa) {
        haptic.step()
        setRequires2fa(true)
        setSubmitting(false)
        return
      }
      await completeSignIn(res)
    } catch (err) {
      haptic.error()
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to reach the authentication service. Check your connection and try again.',
      )
      setSubmitting(false)
    }
  }

  return (
    <div className="relative mx-auto flex min-h-dvh max-w-7xl items-center px-4 py-8 sm:p-6">
      <div className="grid w-full grid-cols-1 gap-5 md:min-h-[680px] md:grid-cols-2 lg:gap-6">
        {/* Left panel: Frameless Auth Form directly on page background */}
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
              {requires2fa ? (
                'Two-factor check'
              ) : (
                <>
                  Sign in to <BrandName />
                </>
              )}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {requires2fa
                ? `Enter the 6-digit code from your authenticator app (or a recovery code) for ${email.trim()}.`
                : 'Pick up your saved searches, private messages, and live offer timelines.'}
            </p>

            {IS_API_MOCKING && !requires2fa && (
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-muted-foreground">Demo login:</span>
                <button
                  type="button"
                  onClick={() => {
                    haptic.tap()
                    setEmail('maya.lin@example.com')
                    setPassword('houseiwant2026')
                    setError('')
                  }}
                  className="rounded-full bg-[#EAF4FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/35"
                >
                  Consumer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptic.tap()
                    setEmail('admin@houseiwant.com')
                    setPassword('houseiwant2026')
                    setError('')
                  }}
                  className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-foreground/75 ring-1 ring-black/[0.08] hover:text-[#1f74d1]"
                >
                  Admin Console
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {requires2fa ? (
                <label className="block">
                  <span className="text-xs font-medium text-foreground/80">
                    Authenticator or recovery code
                  </span>
                  <input
                    type="text"
                    autoFocus
                    required
                    value={twoFaCode}
                    onChange={(e) => setTwoFaCode(e.target.value)}
                    placeholder="e.g. 482916 or HIW-8421-K9"
                    className="mt-1.5 w-full rounded-2xl border border-black/[0.09] bg-white/90 px-4 py-3 text-base text-foreground placeholder:text-sm placeholder:text-muted-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-sm"
                  />
                  {IS_API_MOCKING && (
                    <span className="mt-1.5 block text-[11px] text-muted-foreground">
                      Preview mode: enter any valid 6-digit code (except 000000) or recovery code{' '}
                      <span className="font-medium text-foreground">HIW-8421-K9</span>.
                    </span>
                  )}
                </label>
              ) : (
                <>
                  <label className="block">
                    <span className="text-xs font-medium text-foreground/80">Email address</span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1.5 w-full rounded-2xl border border-black/[0.09] bg-white/90 px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none sm:text-sm"
                    />
                  </label>

                  <label className="block">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-foreground/80">Password</span>
                      <Link
                        href={`/forgot-password${email ? `?email=${encodeURIComponent(email)}` : ''}`}
                        className="link-fill text-xs font-medium"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <div className="relative mt-1.5">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={cn(
                          'w-full rounded-2xl border border-black/[0.09] bg-white/90 px-4 py-3 pr-12 text-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none',
                          showPassword
                            ? 'text-base tracking-normal sm:text-sm'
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
                </>
              )}

              {error && (
                <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {error}
                </p>
              )}

              <div className="pt-2">
                <LiquidMetalButton type="submit" variant="accent" fullWidth disabled={submitting}>
                  {submitting ? (
                    <Spinner label={requires2fa ? 'Verifying' : 'Signing in'} />
                  ) : requires2fa ? (
                    'Verify & continue'
                  ) : (
                    'Sign in'
                  )}
                </LiquidMetalButton>
              </div>
            </form>

            {requires2fa ? (
              <p className="mt-6 text-center text-xs text-muted-foreground">
                <button
                  type="button"
                  onClick={() => {
                    haptic.tap()
                    setRequires2fa(false)
                    setTwoFaCode('')
                    setError('')
                  }}
                  className="link-fill font-medium"
                >
                  ← Use a different account
                </button>
              </p>
            ) : (
              <p className="mt-6 text-center text-xs text-muted-foreground">
                New to <BrandName />?{' '}
                <Link href="/signup" className="link-fill font-medium">
                  Create your free account
                </Link>
              </p>
            )}
          </motion.main>
        </div>

        {/* Right panel: Editorial Welcome + Architectural Showcase */}
        <aside className="relative hidden min-h-[540px] overflow-hidden rounded-[2rem] border border-black/[0.06] shadow-[0_30px_70px_-42px_rgba(16,40,70,0.3)] md:flex md:flex-col md:justify-between">
          <Image
            src={heroHome}
            alt="Bright modern home with timber facade on a sunny morning"
            fill
            loading="eager"
            placeholder="blur"
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#07111c]/55 via-[#07111c]/20 to-[#07111c]/82" />

          <div className="relative z-10 p-8 lg:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#7dd3fc]">
              Welcome back
            </p>
            <h2 className="mt-2 font-serif text-3xl font-normal italic leading-tight text-white lg:text-4xl">
              Good to see you home.
            </h2>
          </div>

          <div className="relative z-10 p-8 text-white lg:p-10">
            <p className="font-serif text-2xl italic leading-snug text-white/95 lg:text-3xl">
              &ldquo;Offer tracking showed us exactly where we stood — no guesswork, no endless phone tag.&rdquo;
            </p>
            <div className="mt-5 flex items-center justify-between border-t border-white/15 pt-4 text-xs text-white/75">
              <span>Priya & Daniel Shah · First-time buyers</span>
              <span>Austin, TX</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LoginContent />
    </Suspense>
  )
}
