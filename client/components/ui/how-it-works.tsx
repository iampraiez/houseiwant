'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'

interface Step {
  id: string
  title: string
  description: string
  /** Node position on the 400 x 520 stage. */
  node: { x: number; y: number }
  card: ReactNode
}

const VIEW_W = 400
const VIEW_H = 520
const CARD_WIDTH_PCT = 58
const AUTO_PLAY_INTERVAL = 4200
const MOBILE_STEP_LABELS = ['Account', 'Search', 'Connect', 'Offer', 'Keys']

/* Dashed route between consecutive nodes. */
const SEGMENTS = [
  'M70 120 C 190 120, 320 140, 320 205',
  'M320 205 C 320 270, 90 225, 90 290',
  'M90 290 C 90 355, 310 310, 310 375',
  'M310 375 C 310 440, 120 395, 120 460',
]

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-4 w-4', className)}
      aria-hidden
    >
      <path d={d} />
    </svg>
  )
}

const ICONS = {
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4-4',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z',
  doc: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Zm0 0v5h5M9 14l2 2 4-4',
  key: 'M15 7a4 4 0 1 1-3.9 4.9L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0 1 15 7Z',
}

function CardShell({
  icon,
  eyebrow,
  title,
  children,
}: {
  icon: string
  eyebrow: string
  title: string
  children?: ReactNode
}) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-[0_20px_50px_-18px_rgba(16,40,70,0.28)] ring-1 ring-black/5 sm:p-4">
      <div className="flex items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-ink sm:h-8 sm:w-8">
          <Icon d={icon} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[9px] font-medium uppercase tracking-[0.18em] text-muted-foreground sm:text-[10px]">
            {eyebrow}
          </p>
          <p className="truncate text-xs font-medium text-foreground sm:text-sm">{title}</p>
        </div>
      </div>
      {children && <div className="mt-2.5 sm:mt-3">{children}</div>}
    </div>
  )
}

const STEPS: Step[] = [
  {
    id: 'account',
    title: 'Create Account',
    description:
      'Sign up in under a minute and tell us whether you are buying, renting, or selling. Your preferences shape everything you see.',
    node: { x: 70, y: 120 },
    card: (
      <CardShell icon={ICONS.user} eyebrow="Welcome, Maya" title="Profile complete">
        <div className="h-1.5 overflow-hidden rounded-full bg-foreground/[0.06]">
          <div className="h-full w-full rounded-full bg-gradient-to-r from-[#62B2FE] to-[#7dd3fc]" />
        </div>
      </CardShell>
    ),
  },
  {
    id: 'search',
    title: 'Search or List',
    description:
      'Explore verified homes with smart filters, or publish your property with guided photos and suggested pricing.',
    node: { x: 320, y: 205 },
    card: (
      <CardShell icon={ICONS.search} eyebrow="Smart search" title="128 homes match">
        <div className="flex flex-wrap gap-1">
          {['3 bd', '< $650k', 'Near transit'].map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-foreground/[0.04] px-2 py-0.5 text-[10px] text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </div>
      </CardShell>
    ),
  },
  {
    id: 'connect',
    title: 'Connect Securely',
    description:
      'Message owners, agents, and landlords privately. Book viewings without ever sharing your phone number.',
    node: { x: 90, y: 290 },
    card: (
      <CardShell icon={ICONS.chat} eyebrow="Daniel · Listing agent" title="New message">
        <p className="rounded-xl rounded-tl-sm bg-brand-tint px-2.5 py-1.5 text-[11px] leading-snug text-foreground/80">
          Saturday at 11am works for a viewing.
        </p>
      </CardShell>
    ),
  },
  {
    id: 'offer',
    title: 'Make an Offer / Apply',
    description:
      'Submit offers or rental applications with your documents attached, in a few taps and with full transparency.',
    node: { x: 310, y: 375 },
    card: (
      <CardShell icon={ICONS.doc} eyebrow="Offer sent" title="$612,000">
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-[#7dd3fc]" />
          Pre-approval attached
        </p>
      </CardShell>
    ),
  },
  {
    id: 'track',
    title: 'Track Everything',
    description:
      'Follow every offer, application, and deadline on one timeline, right up until you get the keys.',
    node: { x: 120, y: 460 },
    card: (
      <CardShell icon={ICONS.key} eyebrow="14 Alder Lane" title="Offer accepted">
        <div className="flex items-center gap-1">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="h-1 flex-1 rounded-full bg-[#62B2FE]" />
          ))}
        </div>
      </CardShell>
    ),
  },
]

const pct = (value: number, total: number) => (value / total) * 100

/** Keep the floating card inside the stage horizontally. */
const cardLeft = (x: number) => {
  const half = CARD_WIDTH_PCT / 2 + 2
  return Math.min(Math.max(pct(x, VIEW_W), half), 100 - half)
}

export function HowItWorks() {
  const [active, setActive] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const isInView = useInView(rootRef, { amount: 0.35 })
  const reduceMotion = useReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)

  const onStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = stageRef.current
    if (!el || e.pointerType !== 'mouse') return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - r.left}px`)
    el.style.setProperty('--my', `${e.clientY - r.top}px`)
  }

  const next = useCallback(() => setActive((i) => (i + 1) % STEPS.length), [])

  useEffect(() => {
    if (isPaused || !isInView) return
    const id = setInterval(next, AUTO_PLAY_INTERVAL)
    return () => clearInterval(id)
  }, [isPaused, isInView, next, active])

  const current = STEPS[active]

  return (
    <div
      ref={rootRef}
      className="mx-auto grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-16"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      {/* Steps: a slim vertical timeline */}
      <ol aria-label="How it works steps" className="order-last hidden lg:order-first lg:block">
        {STEPS.map((step, index) => {
          const isActive = index === active
          const isDone = index < active
          const isLast = index === STEPS.length - 1
          return (
            <li key={step.id} className="relative">
              {!isLast && (
                <span
                  aria-hidden
                  className="absolute left-[26px] top-[56px] -bottom-[6px] w-px overflow-hidden bg-foreground/10"
                >
                  <motion.span
                    className="block w-full origin-top bg-[#62B2FE]"
                    style={{ height: '100%' }}
                    initial={false}
                    animate={{ scaleY: isDone ? 1 : 0 }}
                    transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1] }}
                  />
                </span>
              )}
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-current={isActive ? 'step' : undefined}
                className={cn(
                  'group flex w-full items-start gap-4 rounded-2xl px-2 py-3 text-left transition-colors sm:gap-5 sm:py-4',
                  isActive ? 'bg-white shadow-sm ring-1 ring-black/[0.04]' : 'hover:bg-white/70',
                )}
              >
                <span className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center">
                  {isActive && (
                    <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
                      <circle cx="18" cy="18" r="17" fill="none" stroke="rgba(98,178,254,0.2)" strokeWidth="1.5" />
                      <motion.circle
                        key={`ring-${active}-${isPaused}-${isInView}`}
                        cx="18"
                        cy="18"
                        r="17"
                        fill="none"
                        stroke="#62B2FE"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: isPaused || !isInView ? 0 : 1 }}
                        transition={{ duration: AUTO_PLAY_INTERVAL / 1000, ease: 'linear' }}
                      />
                    </svg>
                  )}
                  <span
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-medium tabular-nums transition-all duration-500',
                      isActive && 'bg-[#62B2FE] text-[#04121f] shadow-[0_6px_16px_-4px_rgba(98,178,254,0.7)]',
                      isDone && 'bg-brand-tint text-brand-ink',
                      !isActive && !isDone && 'bg-foreground/[0.04] text-foreground/40 group-hover:text-foreground/70',
                    )}
                  >
                    {isDone ? (
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    ) : (
                      index + 1
                    )}
                  </span>
                </span>

                <span className="min-w-0 flex-1 pt-1">
                  <span
                    className={cn(
                      'block text-lg font-medium tracking-[-0.02em] transition-colors duration-500 sm:text-xl',
                      isActive ? 'text-foreground' : 'text-foreground/55 group-hover:text-foreground/80',
                    )}
                  >
                    {step.title}
                  </span>
                  <AnimatePresence initial={false}>
                    {isActive && (
                      <motion.span
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                        className="block overflow-hidden"
                      >
                        <span className="block max-w-md pt-2 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                          {step.description}
                        </span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      {/* Stage */}
      <div className="order-first mx-auto w-full max-w-[460px] lg:order-last lg:max-w-none">
        <div className="overflow-hidden rounded-[2rem] border border-black/[0.06] bg-white shadow-[0_30px_70px_-48px_rgba(16,40,70,0.35)] lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none">
          <div className="px-5 pb-1 pt-5 lg:hidden">
            <div className="flex items-center justify-between gap-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-ink">
                Step {active + 1} <span className="text-foreground/30">/ {STEPS.length}</span>
              </p>
              <span className="rounded-full bg-brand-tint px-2.5 py-1 text-[10px] font-medium text-brand-ink">
                Your journey
              </span>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="pb-3 pt-2"
              >
                <h3 className="text-xl font-semibold tracking-[-0.03em] text-foreground">
                  {current.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {current.description}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        <div
          ref={stageRef}
          onPointerMove={onStagePointerMove}
          className="group/stage relative overflow-hidden bg-white p-2 sm:p-4 lg:rounded-[2.5rem] lg:p-4 lg:shadow-[0_40px_80px_-50px_rgba(16,40,70,0.35)] lg:ring-1 lg:ring-black/5"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-60 [background-image:linear-gradient(rgba(12,13,15,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(12,13,15,0.05)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(70%_60%_at_50%_50%,black,transparent)]"
          />
          {/* Soft spotlight that brightens the grid under the cursor */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover/stage:opacity-100 [background-image:linear-gradient(rgba(98,178,254,0.35)_1px,transparent_1px),linear-gradient(90deg,rgba(98,178,254,0.35)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(160px_circle_at_var(--mx,50%)_var(--my,50%),black,transparent)]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-[#62B2FE]/15 blur-3xl"
          />

          <div className="relative" style={{ aspectRatio: `${VIEW_W} / ${VIEW_H}` }}>
            <svg
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              className="absolute inset-0 h-full w-full"
              fill="none"
              aria-hidden
            >
              <defs>
                {SEGMENTS.map((d, i) => (
                  <mask key={i} id={`hiw-mask-${i}`} maskUnits="userSpaceOnUse">
                    <motion.path
                      d={d}
                      stroke="white"
                      strokeWidth={6}
                      strokeLinecap="round"
                      initial={false}
                      animate={{ pathLength: active > i ? 1 : 0 }}
                      transition={{ duration: 0.8, ease: [0.65, 0, 0.35, 1] }}
                    />
                  </mask>
                ))}
              </defs>

              {SEGMENTS.map((d, i) => (
                <g key={i}>
                  <path
                    d={d}
                    stroke="rgba(12,13,15,0.16)"
                    strokeWidth={1.5}
                    strokeDasharray="6 6"
                    strokeLinecap="round"
                    style={{ animation: reduceMotion ? undefined : 'dash-flow 2.4s linear infinite' }}
                  />
                  <path
                    d={d}
                    stroke="#62B2FE"
                    strokeWidth={2}
                    strokeDasharray="6 6"
                    strokeLinecap="round"
                    mask={`url(#hiw-mask-${i})`}
                    style={{ animation: reduceMotion ? undefined : 'dash-flow 2.4s linear infinite' }}
                  />
                </g>
              ))}

              {STEPS.map((step, i) => {
                const reached = i <= active
                return (
                  <g
                    key={step.id}
                    className="group/node cursor-pointer"
                    onClick={() => setActive(i)}
                  >
                    <circle cx={step.node.x} cy={step.node.y} r={22} fill="transparent" />
                    {i === active && !reduceMotion && (
                      <motion.circle
                        cx={step.node.x}
                        cy={step.node.y}
                        r={9}
                        fill="none"
                        stroke="#62B2FE"
                        strokeWidth={1}
                        initial={{ r: 9, opacity: 0.8 }}
                        animate={{ r: 22, opacity: 0 }}
                        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                      />
                    )}
                    <g className="transition-transform duration-300 [transform-box:fill-box] [transform-origin:center] group-hover/node:scale-125">
                    <circle
                      cx={step.node.x}
                      cy={step.node.y}
                      r={9}
                      fill="#ffffff"
                      stroke={reached ? '#62B2FE' : 'rgba(12,13,15,0.18)'}
                      strokeWidth={1.5}
                      style={{ transition: 'stroke 0.5s' }}
                    />
                    <circle
                      cx={step.node.x}
                      cy={step.node.y}
                      r={3.5}
                      fill={reached ? '#62B2FE' : 'rgba(12,13,15,0.2)'}
                      style={{ transition: 'fill 0.5s' }}
                    />
                    </g>
                  </g>
                )
              })}
            </svg>

            {/* Floating card that travels to the active node */}
            <motion.div
              className="absolute z-10"
              style={{ width: `${CARD_WIDTH_PCT}%`, x: '-50%', y: 'calc(-100% - 18px)' }}
              initial={false}
              animate={{
                left: `${cardLeft(current.node.x)}%`,
                top: `${pct(current.node.y, VIEW_H)}%`,
              }}
              transition={{ type: 'spring', stiffness: 70, damping: 16, mass: 0.9 }}
            >
              <motion.div
                animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={current.id}
                    initial={{ opacity: 0, scale: 0.96, filter: 'blur(4px)' }}
                    animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, scale: 0.96, filter: 'blur(4px)' }}
                    transition={{ duration: 0.3 }}
                  >
                    {current.card}
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </motion.div>

            <p className="sr-only" aria-live="polite">
              Step {active + 1} of {STEPS.length}: {current.title}
            </p>
          </div>
            <div className="grid grid-cols-5 gap-1 border-t border-border/70 px-3 py-3 lg:hidden">
              {STEPS.map((step, index) => {
                const isActive = index === active
                const isDone = index < active
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActive(index)}
                    aria-label={`Step ${index + 1}: ${step.title}`}
                    aria-current={isActive ? 'step' : undefined}
                    className="group flex min-w-0 flex-col items-center gap-1.5 rounded-xl px-1 py-1.5 transition-colors hover:bg-muted/70 focus-visible:outline-offset-2"
                  >
                    <span
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-colors',
                        isActive && 'bg-primary text-primary-foreground',
                        isDone && 'bg-brand-tint text-brand-ink',
                        !isActive && !isDone && 'bg-foreground/[0.05] text-foreground/50',
                      )}
                    >
                      {isDone ? (
                        <svg
                          viewBox="0 0 24 24"
                          className="h-3.5 w-3.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden
                        >
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span
                      className={cn(
                        'w-full truncate text-center text-[10px] leading-tight',
                        isActive ? 'font-semibold text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {MOBILE_STEP_LABELS[index]}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default HowItWorks
