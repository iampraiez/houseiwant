'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import heroHome from '@/public/images/hero-home-day.png'
import { BrandName } from '@/components/ui/logo'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

interface StepDef {
  id: 'account' | 'search' | 'connect' | 'offer' | 'track'
  number: string
  title: string
  detail: string
}

const STEPS: StepDef[] = [
  {
    id: 'account',
    number: '01',
    title: 'Create Account',
    detail:
      'Sign up in under a minute and set whether you’re buying, renting, or listing. Your preferences shape every alert.',
  },
  {
    id: 'search',
    number: '02',
    title: 'Search or List',
    detail:
      'Explore homes synced from trusted feeds with smart filters, or publish your property with guided media tools.',
  },
  {
    id: 'connect',
    number: '03',
    title: 'Connect Securely',
    detail:
      'Message owners, agents, and landlords in one private thread and book viewings without exposing your phone number.',
  },
  {
    id: 'offer',
    number: '04',
    title: 'Make Offer / Apply',
    detail:
      'Submit structured offers or reusable rental applications with versioned terms and organized documents.',
  },
  {
    id: 'track',
    number: '05',
    title: 'Track Everything',
    detail:
      'Follow every response, document exchange, and upcoming milestone on one calm timeline right up to move-in.',
  },
]

const AUTO_INTERVAL = 4400

/** Bespoke, calm real-estate UI preview for each step — no gimmicky wires or heavy outer box. */
function StepPreview({ stepId }: { stepId: StepDef['id'] }) {
  if (stepId === 'account') {
    return (
      <div className="w-full max-w-lg rounded-3xl border border-black/[0.06] bg-white p-6 shadow-[0_24px_60px_-34px_rgba(16,40,70,0.22)] sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EAF4FF] text-sm font-semibold text-[#1f74d1]">
              ML
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">Maya Lin</p>
              <p className="text-xs text-muted-foreground">Email verified · Portland, OR</p>
            </div>
          </div>
          <span className="rounded-full bg-[#EAF4FF] px-3 py-1 text-[11px] font-semibold text-[#1f74d1]">
            Buying
          </span>
        </div>

        <div className="mt-6 space-y-2.5 border-t border-black/[0.06] pt-5">
          {[
            { k: 'Target area', v: 'Laurelhurst & Pearl District' },
            { k: 'Budget ceiling', v: 'Up to $800,000' },
            { k: 'Alert rhythm', v: 'Daily morning digest' },
          ].map((row) => (
            <div key={row.k} className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{row.k}</span>
              <span className="font-medium text-foreground">{row.v}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (stepId === 'search') {
    return (
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-black/[0.06] bg-white shadow-[0_24px_60px_-34px_rgba(16,40,70,0.22)]">
        <div className="relative aspect-[16/10] w-full">
          <Image
            src={heroHome}
            alt="Light-filled modern home"
            fill
            loading="eager"
            sizes="448px"
            className="object-cover"
          />
          <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#1f74d1] shadow-sm backdrop-blur-md">
            Verified listing
          </span>
        </div>
        <div className="p-5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-lg font-semibold tracking-[-0.02em] text-foreground tabular-nums">
              $745,000
            </p>
            <span className="text-xs text-muted-foreground">4 bd · 3 ba · 2,480 sqft</span>
          </div>
          <p className="mt-1 text-sm font-medium text-foreground">14 Alder Lane, Laurelhurst</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {['South-facing light', 'Private yard', 'Virtual tour'].map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-[#EAF4FF]/70 px-2.5 py-0.5 text-[11px] font-medium text-[#1f74d1]"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (stepId === 'connect') {
    return (
      <div className="w-full max-w-lg rounded-3xl border border-black/[0.06] bg-white p-6 shadow-[0_24px_60px_-34px_rgba(16,40,70,0.22)] sm:p-7">
        <div className="flex items-center justify-between border-b border-black/[0.06] pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EAF4FF] text-xs font-semibold text-[#1f74d1]">
              DB
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">Daniel Brooks</p>
              <p className="text-[11px] text-muted-foreground">Listing Agent · 14 Alder Lane</p>
            </div>
          </div>
          <span className="rounded-full bg-foreground/[0.05] px-2.5 py-1 text-[10px] font-medium text-muted-foreground">
            Private thread
          </span>
        </div>

        <div className="mt-5 space-y-3">
          <div className="ml-auto max-w-[82%] rounded-2xl rounded-tr-sm bg-[#62B2FE] px-4 py-2.5 text-xs leading-relaxed text-[#04121f]">
            Hi Daniel, is Saturday morning open for an in-person viewing?
          </div>
          <div className="max-w-[84%] rounded-2xl rounded-tl-sm bg-foreground/[0.045] px-4 py-2.5 text-xs leading-relaxed text-foreground/85">
            Saturday at 11:00 AM works great — I’ve confirmed your slot and shared the property
            disclosure PDF.
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between rounded-2xl bg-[#EAF4FF]/60 px-3.5 py-2.5 text-[11px] text-[#1f74d1]">
          <span className="font-medium">Viewing confirmed · Sat, 11:00 AM</span>
          <span>✓</span>
        </div>
      </div>
    )
  }

  if (stepId === 'offer') {
    return (
      <div className="w-full max-w-lg rounded-3xl border border-black/[0.06] bg-white p-6 shadow-[0_24px_60px_-34px_rgba(16,40,70,0.22)] sm:p-7">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-ink">
              Structured offer
            </p>
            <p className="mt-1 text-base font-semibold text-foreground">14 Alder Lane</p>
          </div>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800">
            Counter v2
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-black/[0.06] bg-background/60 p-3.5">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Offer v1
            </p>
            <p className="mt-1 text-base font-semibold text-foreground/60 line-through tabular-nums">
              $725,000
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">10-day inspection</p>
          </div>
          <div className="rounded-2xl border border-[#62B2FE]/55 bg-[#EAF4FF]/45 p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#1f74d1]">
              Counter v2
            </p>
            <p className="mt-1 text-base font-semibold text-foreground tabular-nums">$738,000</p>
            <p className="mt-1 text-[11px] text-[#1f74d1]">7-day inspection</p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-black/[0.06] pt-3.5 text-xs text-muted-foreground">
          <span>Pre-approval & disclosure attached</span>
          <span className="font-medium text-[#1f74d1]">Audit logged</span>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-lg rounded-3xl border border-black/[0.06] bg-white p-6 shadow-[0_24px_60px_-34px_rgba(16,40,70,0.22)] sm:p-7">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-ink">
            Live timeline
          </p>
          <p className="mt-1 text-base font-semibold text-foreground">14 Alder Lane</p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
          On track
        </span>
      </div>

      <ol className="mt-5 space-y-3.5 border-l border-[#62B2FE]/35 pl-4">
        {[
          { label: 'Offer v1 submitted with pre-approval', time: 'Dec 26', done: true },
          { label: 'Seller disclosure uploaded & reviewed', time: 'Dec 27', done: true },
          { label: 'In-person viewing confirmed', time: 'Jan 4', done: true },
          { label: 'Respond to Counter-Offer v2', time: 'Next step', done: false },
        ].map((m) => (
          <li key={m.label} className="relative flex items-start justify-between gap-3">
            <span
              className={cn(
                'absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2',
                m.done
                  ? 'border-[#62B2FE] bg-[#62B2FE]'
                  : 'border-[#62B2FE] bg-white',
              )}
            />
            <span className={cn('text-xs', m.done ? 'text-foreground/85' : 'font-semibold text-foreground')}>
              {m.label}
            </span>
            <span className="shrink-0 text-[11px] text-muted-foreground">{m.time}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function HowItWorksSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const isInView = useInView(sectionRef, { amount: 0.25 })
  const reduceMotion = useReducedMotion() ?? false

  const [active, setActive] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  useEffect(() => {
    if (!isInView || isPaused || reduceMotion) return
    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % STEPS.length)
    }, AUTO_INTERVAL)
    return () => window.clearInterval(id)
  }, [isInView, isPaused, reduceMotion, active])

  const current = STEPS[active]

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      aria-labelledby="how-it-works-title"
      className="px-5 py-20 sm:px-8 sm:py-28"
    >
      <div
        className="mx-auto max-w-7xl"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-12">
          {/* Left column: Clean 5-step vertical rail with live auto-advance progress bar */}
          <div className="lg:col-span-5">
            <p className="text-xs font-medium uppercase tracking-[0.24em] text-brand-ink">
              How it works
            </p>
            <h2
              id="how-it-works-title"
              className="mt-4 text-balance text-3xl font-medium leading-[1.08] tracking-[-0.03em] text-foreground sm:text-4xl md:text-[2.75rem]"
            >
              Every step, connected in one calm flow
            </h2>
            <p className="mt-4 max-w-md text-pretty text-base leading-relaxed text-muted-foreground">
              <BrandName /> keeps your search, private messages, offers, and milestones together
              from first viewing to move-in.
            </p>

            <ol className="mt-8 space-y-1 border-l border-black/[0.08]" aria-label="How it works steps">
              {STEPS.map((s, i) => {
                const isActive = i === active
                return (
                  <li key={s.id} className="relative">
                    {/* Subtle vertical progress bar that fills cleanly before switching to next step */}
                    {isActive && (
                      <div
                        aria-hidden
                        className="absolute -left-[1.5px] bottom-1.5 top-1.5 w-[2.5px] overflow-hidden rounded-full bg-[#62B2FE]/20"
                      >
                        <motion.span
                          key={`hiw-prog-${active}-${isPaused}-${isInView}`}
                          className="block h-full w-full origin-top rounded-full bg-[#62B2FE]"
                          initial={{ scaleY: reduceMotion ? 1 : 0 }}
                          animate={{ scaleY: isPaused || !isInView ? 0.35 : 1 }}
                          transition={{
                            duration: reduceMotion || isPaused || !isInView ? 0.25 : AUTO_INTERVAL / 1000,
                            ease: 'linear',
                          }}
                        />
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setActive(i)
                      }}
                      aria-current={isActive ? 'step' : undefined}
                      className="w-full py-2.5 pl-5 pr-2 text-left transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            'text-[11px] font-semibold tabular-nums transition-colors',
                            isActive ? 'text-brand-ink' : 'text-muted-foreground/55',
                          )}
                        >
                          {s.number}
                        </span>
                        <span
                          className={cn(
                            'text-[15px] font-medium transition-colors',
                            isActive
                              ? 'text-foreground'
                              : 'text-foreground/50 hover:text-foreground/80',
                          )}
                        >
                          {s.title}
                        </span>
                      </div>

                      <AnimatePresence initial={false}>
                        {isActive && (
                          <motion.p
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                            className="overflow-hidden pl-6 pt-1.5 text-sm leading-relaxed text-muted-foreground"
                          >
                            {s.detail}
                          </motion.p>
                        )}
                      </AnimatePresence>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>

          {/* Right column: Frameless, calm live product preview stage (fixed height prevents layout shift) */}
          <div className="relative flex min-h-[380px] items-center justify-center lg:col-span-7 lg:h-[440px] lg:pt-6">
            <div
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 h-[340px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(98,178,254,0.14),transparent)]"
            />

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.id}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 flex w-full justify-center"
              >
                <StepPreview stepId={current.id} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}
