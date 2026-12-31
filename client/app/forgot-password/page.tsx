'use client'

import { Suspense, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { motion } from 'motion/react'
import heroHome from '@/public/images/hero-home-day.png'
import { BrandName } from '@/components/ui/logo'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { Spinner } from '@/components/ui/spinner'
import { haptic } from '@/lib/haptics'
import { ApiError, IS_API_MOCKING, apiFetch } from '@/lib/api/client'

function ForgotPasswordForm() {
  const searchParams = useSearchParams()

  const [email, setEmail] = useState(searchParams.get('email') ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [sentPath, setSentPath] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const trimmed = email.trim()
    if (!trimmed) {
      haptic.error()
      setError('Enter the email address linked to your account.')
      return
    }

    haptic.step()
    setSubmitting(true)
    try {
      const res = await apiFetch<{ ok: boolean; resetPath?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: trimmed }),
      })
      setSentPath(res?.resetPath ?? 'sent')
      haptic.success()
    } catch (err) {
      haptic.error()
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to send reset link right now. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative mx-auto flex min-h-dvh max-w-7xl items-center px-4 py-8 sm:p-6">
      <div className="grid w-full grid-cols-1 gap-5 md:min-h-[680px] md:grid-cols-2 lg:gap-6">
        {/* Left panel: Frameless Forgot Password Form directly on page background */}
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
              Reset your password
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Enter your <BrandName /> email and we’ll send a secure link to choose a new password.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              <label className="block">
                <span className="text-xs font-medium text-foreground/80">Email address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-2xl border border-black/[0.09] bg-white/90 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#62B2FE] focus:bg-white focus:outline-none"
                />
              </label>

              {error && (
                <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">{error}</p>
              )}

              <div className="pt-2">
                <LiquidMetalButton type="submit" variant="accent" fullWidth disabled={submitting}>
                  {submitting ? <Spinner label="Sending link" /> : sentPath ? 'Resend link' : 'Send reset link'}
                </LiquidMetalButton>
              </div>
            </form>

            {sentPath && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 rounded-2xl border border-[#62B2FE]/35 bg-brand-tint/55 p-4 text-center"
              >
                <p className="text-xs font-medium text-foreground">
                  If an account exists for {email.trim()}, a reset link has been sent.
                </p>
                {IS_API_MOCKING && sentPath.startsWith('/') ? (
                  <>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Check your inbox, or continue directly in preview mode:
                    </p>
                    <Link href={sentPath} className="link-fill mt-2 inline-block text-xs font-medium">
                      Go to Reset Password →
                    </Link>
                  </>
                ) : (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Check your inbox (and spam folder) for the recovery link.
                  </p>
                )}
              </motion.div>
            )}

            <p className="mt-6 text-center text-xs text-muted-foreground">
              Remembered your password?{' '}
              <Link href="/login" className="link-fill font-medium">
                Back to sign in
              </Link>
            </p>
          </motion.main>
        </div>

        {/* Right panel: Showcase */}
        <aside className="relative hidden min-h-[540px] overflow-hidden rounded-[2rem] border border-black/[0.06] shadow-[0_30px_70px_-42px_rgba(16,40,70,0.3)] md:flex md:flex-col md:justify-between">
          <Image
            src={heroHome}
            alt="Bright modern home with timber facade"
            fill
            priority
            placeholder="blur"
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#07111c]/55 via-[#07111c]/20 to-[#07111c]/82" />

          <div className="relative z-10 p-8 lg:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#7dd3fc]">
              Account recovery
            </p>
            <h2 className="mt-2 font-serif text-3xl font-normal italic leading-tight text-white lg:text-4xl">
              We’ll get you back in smoothly.
            </h2>
          </div>

          <div className="relative z-10 p-8 text-white lg:p-10">
            <p className="text-sm leading-relaxed text-white/80">
              Reset links expire automatically for your security and never affect your saved homes
              or active timelines.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotPasswordForm />
    </Suspense>
  )
}
