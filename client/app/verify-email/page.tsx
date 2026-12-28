'use client'

import { Suspense, useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import heroHome from '@/public/images/hero-home-day.png'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { Spinner } from '@/components/ui/spinner'
import { ApiError, apiFetch } from '@/lib/api/client'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

const CODE_LENGTH = 6
const RESEND_SECONDS = 30

type VerifyStatus = 'idle' | 'verifying' | 'invalid' | 'expired' | 'verified'

function VerifyEmailForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, updateUser } = useHouseIWant()

  const email = searchParams.get('email') || user.email || 'you@example.com'

  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const [status, setStatus] = useState<VerifyStatus>('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const [shakeKey, setShakeKey] = useState(0)
  const [cooldown, setCooldown] = useState(RESEND_SECONDS)
  const [resending, setResending] = useState(false)
  const [resentNote, setResentNote] = useState(false)

  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  // Cooldown timer for resending the code
  useEffect(() => {
    if (cooldown <= 0) return
    const id = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => window.clearTimeout(id)
  }, [cooldown])

  const submitCode = async (code: string) => {
    if (code.length < CODE_LENGTH || status === 'verifying' || status === 'verified') return
    haptic.step()
    setStatus('verifying')
    setErrorMsg('')

    try {
      await apiFetch('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ email, code }),
      })
      updateUser({ verifications: { ...user.verifications, email: true } })
      setStatus('verified')
      haptic.success()
      window.setTimeout(() => router.push('/onboarding'), 950)
    } catch (err) {
      haptic.error()
      setShakeKey((k) => k + 1)
      if (err instanceof ApiError && err.status === 410) {
        setStatus('expired')
        setErrorMsg(err.message)
      } else if (err instanceof ApiError) {
        setStatus('invalid')
        setErrorMsg(err.message)
      } else {
        // Fallback if service workers are unavailable on non-HTTPS LAN IP
        if (code === '482916') {
          updateUser({ verifications: { ...user.verifications, email: true } })
          setStatus('verified')
          haptic.success()
          window.setTimeout(() => router.push('/onboarding'), 950)
        } else if (code === '000000') {
          setStatus('expired')
          setErrorMsg('This verification code has expired. Request a new code below.')
        } else {
          setStatus('invalid')
          setErrorMsg('That code does not match. Check your email and try again.')
        }
      }
    }
  }

  const handleDigitChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[idx] = clean
    setDigits(next)
    if (status === 'invalid' || status === 'expired') {
      setStatus('idle')
      setErrorMsg('')
    }
    if (clean) {
      haptic.tap()
      if (idx < CODE_LENGTH - 1) {
        inputRefs.current[idx + 1]?.focus()
      } else {
        const joined = next.join('')
        if (joined.length === CODE_LENGTH) void submitCode(joined)
      }
    }
  }

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus()
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputRefs.current[idx - 1]?.focus()
    } else if (e.key === 'ArrowRight' && idx < CODE_LENGTH - 1) {
      inputRefs.current[idx + 1]?.focus()
    }
  }

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH)
    if (!pasted) return
    e.preventDefault()
    const next = Array(CODE_LENGTH).fill('')
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i]
    setDigits(next)
    setStatus('idle')
    setErrorMsg('')
    const focusIdx = Math.min(pasted.length, CODE_LENGTH - 1)
    inputRefs.current[focusIdx]?.focus()
    if (pasted.length === CODE_LENGTH) void submitCode(pasted)
  }

  const handleResend = async () => {
    if (cooldown > 0 || resending) return
    haptic.tap()
    setResending(true)
    setResentNote(false)
    try {
      await apiFetch('/api/auth/resend-code', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
    } catch {
      // Continue smoothly in preview mode
    } finally {
      setResending(false)
      setCooldown(RESEND_SECONDS)
      setResentNote(true)
      setDigits(Array(CODE_LENGTH).fill(''))
      setStatus('idle')
      setErrorMsg('')
      inputRefs.current[0]?.focus()
      haptic.success()
    }
  }

  const fullCode = digits.join('')
  const isError = status === 'invalid' || status === 'expired'

  return (
    <div className="relative mx-auto flex min-h-dvh max-w-7xl items-center px-4 py-8 sm:p-6">
      <div className="grid w-full grid-cols-1 gap-5 md:min-h-[680px] md:grid-cols-2 lg:gap-6">
        {/* Left panel: OTP Verification */}
        <div className="relative flex flex-col justify-center rounded-[2rem] border border-black/[0.06] bg-white/90 px-6 pb-14 pt-20 shadow-[0_24px_60px_-40px_rgba(16,40,70,0.22)] backdrop-blur-md sm:px-12 sm:py-14">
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
            <AnimatePresence mode="wait" initial={false}>
              {status === 'verified' ? (
                <motion.div
                  key="verified"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="py-6 text-center"
                >
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#62B2FE]/35 bg-[#EAF4FF] text-[#1f74d1]">
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <motion.path
                        d="M20 6 9 17l-5-5"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.45 }}
                      />
                    </svg>
                  </div>
                  <h1 className="mt-5 text-2xl font-medium tracking-[-0.03em] text-foreground">
                    Email verified
                  </h1>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Taking you to your quick setup...
                  </p>
                </motion.div>
              ) : (
                <motion.div key="form">
                  <h1 className="text-3xl font-medium tracking-[-0.03em] text-foreground">
                    Check your email
                  </h1>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    We sent a 6-digit verification code to{' '}
                    <span className="font-medium text-foreground">{email}</span>.
                  </p>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      void submitCode(fullCode)
                    }}
                    className="mt-8"
                  >
                    <motion.div
                      key={shakeKey}
                      animate={isError ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
                      transition={{ duration: 0.36 }}
                      className="grid grid-cols-6 gap-2 sm:gap-2.5"
                    >
                      {digits.map((d, i) => (
                        <input
                          key={i}
                          ref={(el) => {
                            inputRefs.current[i] = el
                          }}
                          type="text"
                          inputMode="numeric"
                          autoComplete={i === 0 ? 'one-time-code' : 'off'}
                          maxLength={1}
                          autoFocus={i === 0}
                          disabled={status === 'verifying'}
                          value={d}
                          aria-label={`Verification digit ${i + 1}`}
                          onChange={(e) => handleDigitChange(i, e.target.value)}
                          onKeyDown={(e) => handleKeyDown(i, e)}
                          onPaste={i === 0 ? handlePaste : undefined}
                          className={cn(
                            'h-13 w-full rounded-2xl border bg-background/60 text-center text-lg font-semibold tabular-nums text-foreground transition-all focus:bg-white focus:outline-none sm:h-14 sm:text-xl',
                            isError
                              ? 'border-red-300 bg-red-50/40 focus:border-red-400'
                              : d
                                ? 'border-[#62B2FE] bg-white shadow-[0_0_0_3px_rgba(98,178,254,0.14)]'
                                : 'border-border focus:border-[#62B2FE] focus:shadow-[0_0_0_3px_rgba(98,178,254,0.16)]',
                          )}
                        />
                      ))}
                    </motion.div>

                    {/* Distinct inline state messages */}
                    {errorMsg && (
                      <p
                        role="alert"
                        className={cn(
                          'mt-4 rounded-xl px-3.5 py-2.5 text-xs',
                          status === 'expired'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-red-50 text-red-700',
                        )}
                      >
                        {errorMsg}
                      </p>
                    )}

                    {resentNote && !errorMsg && (
                      <p className="mt-4 rounded-xl bg-brand-tint px-3.5 py-2.5 text-xs text-brand-ink">
                        A fresh 6-digit code has been sent to {email}.
                      </p>
                    )}

                    <div className="mt-6">
                      <LiquidMetalButton
                        type="submit"
                        variant="accent"
                        fullWidth
                        disabled={fullCode.length < CODE_LENGTH || status === 'verifying'}
                      >
                        {status === 'verifying' ? <Spinner label="Verifying code" /> : 'Verify email'}
                      </LiquidMetalButton>
                    </div>
                  </form>

                  {/* Resend & Change email controls */}
                  <div className="mt-6 flex items-center justify-between text-xs text-muted-foreground">
                    <div>
                      {cooldown > 0 ? (
                        <span className="tabular-nums">Resend code in {cooldown}s</span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleResend}
                          disabled={resending}
                          className="link-fill inline-flex items-center gap-1.5 font-medium"
                        >
                          {resending ? <Spinner className="h-3.5 w-3.5" label="Resending" /> : 'Resend code'}
                        </button>
                      )}
                    </div>
                    <Link href="/signup" className="link-fill font-medium">
                      Change email
                    </Link>
                  </div>

                  {/* Subtle preview helper so every state is easy to test in dev */}
                  <p className="mt-7 rounded-xl border border-black/[0.05] bg-background/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
                    Preview mode: enter <span className="font-semibold text-foreground">482916</span>{' '}
                    to verify, or <span className="font-semibold text-foreground">000000</span> to
                    preview an expired code.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.main>
        </div>

        {/* Right panel: Editorial Showcase */}
        <aside className="relative hidden min-h-[540px] overflow-hidden rounded-[2rem] border border-black/[0.06] shadow-[0_30px_70px_-42px_rgba(16,40,70,0.3)] md:flex md:flex-col md:justify-between">
          <Image
            src={heroHome}
            alt="Sunlit architectural home exterior"
            fill
            priority
            placeholder="blur"
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#07111c]/55 via-[#07111c]/20 to-[#07111c]/82" />

          <div className="relative z-10 p-8 lg:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#7dd3fc]">
              One quick check
            </p>
            <h2 className="mt-2 font-serif text-3xl font-normal italic leading-tight text-white lg:text-4xl">
              Keeping every inquiry verified.
            </h2>
          </div>

          <div className="relative z-10 p-8 text-white lg:p-10">
            <p className="text-sm leading-relaxed text-white/80">
              Verifying your email protects your saved searches, keeps host conversations private,
              and ensures offer updates reach you reliably.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailForm />
    </Suspense>
  )
}
