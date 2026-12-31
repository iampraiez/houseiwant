'use client'

import { Suspense, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'motion/react'
import heroHome from '@/public/images/hero-home-day.png'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { Spinner } from '@/components/ui/spinner'
import { haptic } from '@/lib/haptics'
import { ApiError, IS_API_MOCKING, apiFetch } from '@/lib/api/client'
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

function ResetPasswordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const token = searchParams.get('token') ?? (IS_API_MOCKING ? 'hiw-reset-2026' : '')
  const email = searchParams.get('email')

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 6) {
      haptic.error()
      setError('Choose at least 6 characters for your new password.')
      return
    }
    if (password !== confirm) {
      haptic.error()
      setError('Passwords do not match.')
      return
    }

    if (!token) {
      haptic.error()
      setError('This reset link is invalid or expired. Request a fresh link.')
      return
    }
    haptic.step()
    setSubmitting(true)
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      })
      setSubmitting(false)
      setDone(true)
      haptic.success()
      window.setTimeout(() => router.push('/login'), 900)
    } catch (err) {
      setSubmitting(false)
      haptic.error()
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to update your password right now. Please try again.',
      )
    }
  }

  return (
    <div className="relative mx-auto flex min-h-dvh max-w-7xl items-center px-4 py-8 sm:p-6">
      <div className="grid w-full grid-cols-1 gap-5 md:min-h-[680px] md:grid-cols-2 lg:gap-6">
        {/* Left panel: Frameless New Password Form directly on page background */}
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
              Choose a new password
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {email
                ? `Set a new password for ${email}.`
                : 'Enter and confirm your new password below.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              <label className="block">
                <span className="text-xs font-medium text-foreground/80">New password</span>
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

              <label className="block">
                <span className="text-xs font-medium text-foreground/80">Confirm password</span>
                <div className="relative mt-1.5">
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="Re-enter your new password"
                    className={cn(
                      'w-full rounded-2xl border border-black/[0.09] bg-white/90 px-4 py-3 pr-12 text-foreground placeholder:text-sm placeholder:tracking-normal placeholder:text-muted-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none',
                      showConfirm || !confirm
                        ? 'text-sm tracking-normal'
                        : 'text-[16px] leading-snug tracking-[0.16em]',
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <EyeIcon visible={showConfirm} />
                  </button>
                </div>
              </label>

              {error && (
                <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">{error}</p>
              )}

              <div className="pt-2">
                <LiquidMetalButton type="submit" variant="accent" fullWidth disabled={submitting || done}>
                  {done ? 'Password updated ✓' : submitting ? <Spinner label="Updating password" /> : 'Update password'}
                </LiquidMetalButton>
              </div>
            </form>

            <p className="mt-6 text-center text-xs text-muted-foreground">
              <Link href="/login" className="link-fill font-medium">
                Return to sign in
              </Link>
            </p>
          </motion.main>
        </div>

        {/* Right panel: Showcase */}
        <aside className="relative hidden min-h-[540px] overflow-hidden rounded-[2rem] border border-black/[0.06] shadow-[0_30px_70px_-42px_rgba(16,40,70,0.3)] md:flex md:flex-col md:justify-between">
          <Image
            src={heroHome}
            alt="Bright modern home exterior"
            fill
            priority
            placeholder="blur"
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#07111c]/55 via-[#07111c]/20 to-[#07111c]/82" />

          <div className="relative z-10 p-8 lg:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#7dd3fc]">
              Almost there
            </p>
            <h2 className="mt-2 font-serif text-3xl font-normal italic leading-tight text-white lg:text-4xl">
              Fresh keys, same calm space.
            </h2>
          </div>

          <div className="relative z-10 p-8 text-white lg:p-10">
            <p className="text-sm leading-relaxed text-white/80">
              Use a strong, unique password. You can also enable multi-factor authentication anytime
              inside Account Settings.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  )
}
