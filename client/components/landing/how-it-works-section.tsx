'use client'

import { useEffect, useRef, useState } from 'react'
import {
  animate,
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from 'motion/react'
import { BrandName } from '@/components/ui/logo'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

interface StepItem {
  id: string
  number: string
  title: string
  short: string
  detail: string
  icon: 'account' | 'search' | 'connect' | 'offer' | 'track'
}

const STEPS: StepItem[] = [
  {
    id: 'account',
    number: '01',
    title: 'Create Account',
    short: 'Set buying, renting, or selling goals',
    detail:
      'Sign up in under a minute and tell us how you are moving. Your preferences shape every listing and alert.',
    icon: 'account',
  },
  {
    id: 'search',
    number: '02',
    title: 'Search or List',
    short: 'Browse verified feeds or list a home',
    detail:
      'Explore homes synced from trusted feeds with smart filters, or publish your property with guided media tools.',
    icon: 'search',
  },
  {
    id: 'connect',
    number: '03',
    title: 'Connect Securely',
    short: 'Private messaging & viewing requests',
    detail:
      'Message owners, agents, and landlords in one private thread and schedule tours without sharing your phone number.',
    icon: 'connect',
  },
  {
    id: 'offer',
    number: '04',
    title: 'Make Offer / Apply',
    short: 'Submit offers or rental applications',
    detail:
      'Send structured offers or reusable rental applications with your documents organized in a few taps.',
    icon: 'offer',
  },
  {
    id: 'track',
    number: '05',
    title: 'Track Everything',
    short: 'Every milestone on one live timeline',
    detail:
      'Follow responses, document exchanges, and key dates from one calm dashboard right up to move-in.',
    icon: 'track',
  },
]

const AUTO_INTERVAL = 3800
const HUB_X_PCT = 0.86
const HUB_Y_PCT = 0.5
const CARD_HEIGHT = 76

const RESTING_SLOTS = [
  { xPct: 0.04, yPct: 0.07 },
  { xPct: 0.08, yPct: 0.27 },
  { xPct: 0.08, yPct: 0.61 },
  { xPct: 0.04, yPct: 0.8 },
] as const

function getTargetPosition(
  index: number,
  activeIndex: number,
  width: number,
  height: number,
): { x: number; y: number } {
  if (index === activeIndex) {
    return { x: width * 0.36, y: (height - CARD_HEIGHT) / 2 }
  }
  const slotIndex = index < activeIndex ? index : index - 1
  const slot = RESTING_SLOTS[slotIndex] ?? RESTING_SLOTS[0]
  return { x: width * slot.xPct, y: height * slot.yPct }
}

function StepIcon({ kind, className }: { kind: StepItem['icon']; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-4 w-4', className)}
      aria-hidden
    >
      {kind === 'account' && (
        <>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" />
        </>
      )}
      {kind === 'search' && (
        <>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </>
      )}
      {kind === 'connect' && (
        <path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.2-4.3A7.5 7.5 0 1 1 20 11.5Z" />
      )}
      {kind === 'offer' && (
        <>
          <path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5l-5-5Z" />
          <path d="M14 3.5v5h5M9 14l2 2 4-4" />
        </>
      )}
      {kind === 'track' && (
        <>
          <circle cx="9" cy="9" r="3" />
          <path d="m11.5 11.5 7.5 7.5M16 16l2.5-2.5" />
        </>
      )}
    </svg>
  )
}

interface StepWireProps {
  index: number
  cardWidth: number
  hubX: number
  hubY: number
  mx: MotionValue<number>
  my: MotionValue<number>
  isActive: boolean
  isDragging: boolean
  reduceMotion: boolean
}

function StepWire({
  index,
  cardWidth,
  hubX,
  hubY,
  mx,
  my,
  isActive,
  isDragging,
  reduceMotion,
}: StepWireProps) {
  const d = useTransform([mx, my], ([cx, cy]: number[]) => {
    const sx = cx + cardWidth
    const sy = cy + CARD_HEIGHT / 2
    const ex = hubX - 38
    const ey = hubY
    const span = Math.max(52, Math.abs(ex - sx) * 0.5)
    const c1x = sx + (ex >= sx ? span : -span * 0.4)
    const c2x = ex - span
    return `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${c1x.toFixed(1)} ${sy.toFixed(1)}, ${c2x.toFixed(1)} ${ey.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`
  })

  const highlighted = isActive || isDragging

  return (
    <g>
      <motion.path d={d} fill="none" stroke="rgba(12, 13, 15, 0.085)" strokeWidth={1.35} strokeLinecap="round" />
      <motion.path
        d={d}
        fill="none"
        stroke={`url(#hiw-wire-grad-${index})`}
        strokeWidth={isDragging ? 2.25 : 1.8}
        strokeLinecap="round"
        initial={false}
        animate={{ opacity: highlighted ? (isDragging ? 1 : 0.82) : 0.12 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
      />
      {highlighted && !reduceMotion && (
        <motion.path
          d={d}
          fill="none"
          stroke="#62B2FE"
          strokeWidth={isDragging ? 2.5 : 2}
          strokeLinecap="round"
          strokeDasharray="6 18"
          initial={{ strokeDashoffset: 0, opacity: 0.85 }}
          animate={{ strokeDashoffset: -48, opacity: 0.85 }}
          transition={{ duration: isDragging ? 0.9 : 1.7, repeat: Infinity, ease: 'linear' }}
        />
      )}
    </g>
  )
}

interface DraggableCardProps {
  step: StepItem
  cardWidth: number
  mx: MotionValue<number>
  my: MotionValue<number>
  constraintsRef: React.RefObject<HTMLDivElement | null>
  isActive: boolean
  isDragging: boolean
  onSelect: () => void
  onDragStart: () => void
  onDragEnd: () => void
}

function DraggableCard({
  step,
  cardWidth,
  mx,
  my,
  constraintsRef,
  isActive,
  isDragging,
  onSelect,
  onDragStart,
  onDragEnd,
}: DraggableCardProps) {
  return (
    <motion.div
      drag
      dragConstraints={constraintsRef}
      dragElastic={0.12}
      dragMomentum={false}
      onDragStart={() => {
        haptic.step()
        onDragStart()
      }}
      onDragEnd={() => {
        haptic.tap()
        onDragEnd()
      }}
      onTap={() => {
        haptic.tap()
        onSelect()
      }}
      animate={{
        scale: isDragging ? 1.04 : isActive ? 1.03 : 0.96,
        opacity: isActive || isDragging ? 1 : 0.82,
      }}
      whileHover={{ scale: isActive ? 1.04 : 0.99, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      style={{ left: 0, top: 0, width: cardWidth, x: mx, y: my }}
      role="button"
      tabIndex={0}
      aria-pressed={isActive}
      aria-label={`Step ${step.number}: ${step.title}. Drag to move or press Enter to focus.`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect()
        }
      }}
      className={cn(
        'group absolute select-none rounded-2xl bg-white/95 px-3.5 py-3 backdrop-blur-md transition-shadow duration-300 cursor-grab active:cursor-grabbing',
        isDragging
          ? 'z-40 shadow-[0_24px_48px_-16px_rgba(31,116,209,0.34)] ring-1.5 ring-[#62B2FE]'
          : isActive
            ? 'z-30 shadow-[0_22px_44px_-18px_rgba(31,116,209,0.3)] ring-1 ring-[#62B2FE]/65'
            : 'z-10 shadow-[0_10px_28px_-16px_rgba(16,40,70,0.14)] ring-1 ring-black/[0.06] hover:ring-[#62B2FE]/35',
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors duration-300',
            isActive || isDragging
              ? 'bg-[#62B2FE] text-[#04121f]'
              : 'bg-brand-tint text-brand-ink group-hover:bg-[#62B2FE]/20',
          )}
        >
          <StepIcon kind={step.icon} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-ink">
              {step.number}
            </span>
            <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0 text-foreground/25 transition-colors group-hover:text-foreground/50" fill="currentColor" aria-hidden>
              <circle cx="3.5" cy="3" r="1" />
              <circle cx="8.5" cy="3" r="1" />
              <circle cx="3.5" cy="6" r="1" />
              <circle cx="8.5" cy="6" r="1" />
              <circle cx="3.5" cy="9" r="1" />
              <circle cx="8.5" cy="9" r="1" />
            </svg>
          </div>
          <p className="truncate text-[13px] font-medium tracking-[-0.01em] text-foreground">
            {step.title}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{step.short}</p>
        </div>
      </div>

      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute -right-[5px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-[1.5px] bg-white transition-colors duration-300',
          isActive || isDragging ? 'border-[#62B2FE] bg-[#EAF4FF]' : 'border-black/15',
        )}
      />
    </motion.div>
  )
}

export function HowItWorksSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const initializedRef = useRef(false)
  const isInView = useInView(sectionRef, { amount: 0.25 })
  const reduceMotion = useReducedMotion() ?? false

  const [active, setActive] = useState(0)
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null)
  const [isPaused, setIsPaused] = useState(false)
  const [canvasSize, setCanvasSize] = useState({ width: 760, height: 520 })

  const x0 = useMotionValue(0)
  const y0 = useMotionValue(0)
  const x1 = useMotionValue(0)
  const y1 = useMotionValue(0)
  const x2 = useMotionValue(0)
  const y2 = useMotionValue(0)
  const x3 = useMotionValue(0)
  const y3 = useMotionValue(0)
  const x4 = useMotionValue(0)
  const y4 = useMotionValue(0)

  const positions = [
    { x: x0, y: y0 },
    { x: x1, y: y1 },
    { x: x2, y: y2 },
    { x: x3, y: y3 },
    { x: x4, y: y4 },
  ]

  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const update = () => {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setCanvasSize({ width: r.width, height: r.height })
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const spring = { type: 'spring' as const, stiffness: 210, damping: 25, mass: 0.9 }
    STEPS.forEach((_, index) => {
      if (draggingIndex === index) return
      const target = getTargetPosition(index, active, canvasSize.width, canvasSize.height)
      const pair = positions[index]
      if (!initializedRef.current || reduceMotion) {
        pair.x.set(target.x)
        pair.y.set(target.y)
      } else {
        animate(pair.x, target.x, spring)
        animate(pair.y, target.y, spring)
      }
    })
    initializedRef.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, canvasSize.width, canvasSize.height, reduceMotion])

  useEffect(() => {
    if (!isInView || isPaused || draggingIndex !== null || reduceMotion) return
    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % STEPS.length)
    }, AUTO_INTERVAL)
    return () => window.clearInterval(id)
  }, [isInView, isPaused, draggingIndex, reduceMotion])

  const cardWidth = canvasSize.width < 640 ? 196 : 224
  const hubX = canvasSize.width * HUB_X_PCT
  const hubY = canvasSize.height * HUB_Y_PCT
  const current = STEPS[active]

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      aria-labelledby="how-it-works-title"
      className="px-5 py-20 sm:px-8 sm:py-28"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4">
            <p className="text-xs font-medium uppercase tracking-[0.24em] text-brand-ink">
              How it works
            </p>
            <h2
              id="how-it-works-title"
              className="mt-4 text-balance text-3xl font-medium leading-[1.08] tracking-[-0.03em] text-foreground sm:text-4xl md:text-[2.75rem]"
            >
              Every step, connected in one calm flow
            </h2>
            <p className="mt-5 max-w-md text-pretty text-base leading-relaxed text-muted-foreground">
              <BrandName /> brings your search, messages, offers, and milestones together so nothing
              gets lost between viewing and move-in.
            </p>

            <div className="mt-8 rounded-2xl border border-black/[0.06] bg-white/80 p-5 shadow-[0_14px_34px_-24px_rgba(16,40,70,0.22)]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-ink">
                  Step {current.number} / 0{STEPS.length}
                </span>
                <div className="flex items-center gap-1.5">
                  {STEPS.map((s, i) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setActive(i)
                      }}
                      aria-label={`Focus step ${i + 1}: ${s.title}`}
                      className={cn(
                        'h-1.5 rounded-full transition-all duration-300',
                        i === active ? 'w-5 bg-[#62B2FE]' : 'w-1.5 bg-foreground/15 hover:bg-foreground/30',
                      )}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-3 min-h-[84px]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={current.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <h3 className="text-base font-medium tracking-[-0.015em] text-foreground">
                      {current.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {current.detail}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            <p className="mt-4 hidden items-center gap-2 text-xs text-muted-foreground/80 sm:flex">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#62B2FE]" />
              Click or drag any card to explore — lines stay connected.
            </p>
          </div>

          <div className="lg:col-span-8">
            <div
              ref={canvasRef}
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
              className="relative hidden h-[520px] w-full overflow-hidden rounded-[2rem] border border-black/[0.06] bg-[#fbfcfe] shadow-[0_30px_70px_-48px_rgba(16,40,70,0.25)] sm:block"
            >
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-65 [background-image:radial-gradient(rgba(12,13,15,0.08)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_75%_75%_at_50%_50%,black_40%,transparent_100%)]"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(98,178,254,0.18),transparent)]"
                style={{ right: '-6%', width: '46%', height: '72%' }}
              />

              <svg
                aria-hidden
                className="pointer-events-none absolute inset-0 h-full w-full"
                viewBox={`0 0 ${canvasSize.width} ${canvasSize.height}`}
              >
                <defs>
                  {STEPS.map((s, idx) => (
                    <linearGradient key={s.id} id={`hiw-wire-grad-${idx}`} x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#7dd3fc" />
                      <stop offset="55%" stopColor="#62B2FE" />
                      <stop offset="100%" stopColor="#1f74d1" />
                    </linearGradient>
                  ))}
                </defs>

                {STEPS.map((step, index) => (
                  <StepWire
                    key={step.id}
                    index={index}
                    cardWidth={cardWidth}
                    hubX={hubX}
                    hubY={hubY}
                    mx={positions[index].x}
                    my={positions[index].y}
                    isActive={active === index}
                    isDragging={draggingIndex === index}
                    reduceMotion={reduceMotion}
                  />
                ))}
              </svg>

              <motion.div
                style={{ left: hubX, top: hubY }}
                animate={{ scale: draggingIndex !== null ? 1.07 : 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
              >
                {!reduceMotion && (
                  <motion.span
                    aria-hidden
                    className="absolute -inset-3 rounded-full border border-[#62B2FE]/35"
                    animate={{ scale: [0.96, 1.12, 0.96], opacity: [0.5, 0.15, 0.5] }}
                    transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                  />
                )}
                <div className="relative flex h-[76px] w-[76px] flex-col items-center justify-center rounded-full border border-[#62B2FE]/45 bg-white shadow-[0_18px_40px_-14px_rgba(31,116,209,0.35)]">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-tint text-brand-ink">
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" />
                    </svg>
                  </span>
                </div>
                <p className="mt-2.5 text-center">
                  <BrandName className="text-[10px]" />
                </p>
              </motion.div>

              {STEPS.map((step, index) => (
                <DraggableCard
                  key={step.id}
                  step={step}
                  cardWidth={cardWidth}
                  mx={positions[index].x}
                  my={positions[index].y}
                  constraintsRef={canvasRef}
                  isActive={active === index}
                  isDragging={draggingIndex === index}
                  onSelect={() => setActive(index)}
                  onDragStart={() => {
                    setActive(index)
                    setDraggingIndex(index)
                  }}
                  onDragEnd={() => setDraggingIndex(null)}
                />
              ))}
            </div>

            <ol className="relative space-y-2.5 sm:hidden" aria-label="How it works steps">
              <span
                aria-hidden
                className="pointer-events-none absolute bottom-6 left-[27px] top-6 w-px bg-gradient-to-b from-[#62B2FE]/50 via-[#62B2FE]/25 to-transparent"
              />
              {STEPS.map((step, index) => {
                const isActive = index === active
                return (
                  <li key={step.id}>
                    <button
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setActive(index)
                      }}
                      aria-pressed={isActive}
                      className={cn(
                        'relative flex w-full items-center gap-3.5 rounded-2xl p-3.5 text-left transition-all',
                        isActive
                          ? 'bg-white shadow-[0_14px_30px_-18px_rgba(31,116,209,0.28)] ring-1 ring-[#62B2FE]/50'
                          : 'bg-white/60 ring-1 ring-black/[0.05]',
                      )}
                    >
                      <span
                        className={cn(
                          'relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors',
                          isActive ? 'bg-[#62B2FE] text-[#04121f]' : 'bg-brand-tint text-brand-ink',
                        )}
                      >
                        <StepIcon kind={step.icon} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-ink">
                          Step {step.number}
                        </p>
                        <p className="text-sm font-medium text-foreground">{step.title}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{step.short}</p>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
