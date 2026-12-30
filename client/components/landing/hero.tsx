'use client'

import { useEffect, useState, type PointerEvent as ReactPointerEvent } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react'
import heroHome from '@/public/images/hero-home-day.png'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { cn } from '@/lib/utils'

type Mode = 'buy' | 'rent' | 'sell'

const MODES: { id: Mode; label: string }[] = [
  { id: 'buy', label: 'Buy' },
  { id: 'rent', label: 'Rent' },
  { id: 'sell', label: 'Sell' },
]

const FIELDS: Record<Mode, { label: string; placeholder: string }[]> = {
  buy: [
    { label: 'Location', placeholder: 'City, neighborhood, or ZIP' },
    { label: 'Budget', placeholder: 'Up to $650,000' },
    { label: 'Home type', placeholder: 'House, condo, townhome' },
  ],
  rent: [
    { label: 'Location', placeholder: 'Where do you want to live?' },
    { label: 'Monthly rent', placeholder: 'Up to $2,800' },
    { label: 'Move-in', placeholder: 'Any date' },
  ],
  sell: [
    { label: 'Property address', placeholder: '14 Alder Lane, Portland' },
    { label: 'Property type', placeholder: 'Single-family home' },
    { label: 'Timeline', placeholder: 'Within 3 months' },
  ],
}

const ease = [0.22, 1, 0.36, 1] as const

const BURST = [0, 60, 120, 180, 240, 300]

/** Heart on the listing chip: tap to save the home, with a tiny burst. */
function SaveHomeButton() {
  const [saved, setSaved] = useState(false)
  const [burst, setBurst] = useState(0)

  const toggle = () => {
    const next = !saved
    setSaved(next)
    if (next) setBurst((b) => b + 1)
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      aria-label={saved ? 'Remove from saved homes' : 'Save this home'}
      className="relative -mr-1.5 ml-1 flex h-9 w-9 items-center justify-center rounded-full text-foreground/45 transition-colors hover:bg-black/[0.04] hover:text-foreground"
    >
      <motion.svg
        key={saved ? 'on' : 'off'}
        initial={{ scale: saved ? 0.5 : 1 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 14 }}
        viewBox="0 0 24 24"
        className="h-[18px] w-[18px]"
        fill={saved ? '#ff8fa3' : 'none'}
        stroke={saved ? '#ff8fa3' : 'currentColor'}
        strokeWidth={1.8}
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.1a4.3 4.3 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20Z" />
      </motion.svg>
      {saved && burst > 0 && (
        <span key={burst} aria-hidden className="pointer-events-none absolute inset-0">
          {BURST.map((deg, i) => {
            const rad = (deg * Math.PI) / 180
            return (
              <motion.span
                key={deg}
                className={cn(
                  'absolute left-1/2 top-1/2 -ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full',
                  i % 2 ? 'bg-[#62B2FE]' : 'bg-[#ff8fa3]',
                )}
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{ x: Math.cos(rad) * 18, y: Math.sin(rad) * 18, opacity: 0, scale: 0.4 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            )
          })}
        </span>
      )}
    </button>
  )
}

export function Hero() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('buy')
  const [locationQuery, setLocationQuery] = useState('')
  const reduceMotion = useReducedMotion()

  // Gentle parallax + glare on the hero photo (mouse only).
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const sx = useSpring(px, { stiffness: 70, damping: 20 })
  const sy = useSpring(py, { stiffness: 70, damping: 20 })
  const imgX = useTransform(sx, (v) => v * -12)
  const imgY = useTransform(sy, (v) => v * -8)
  const glareX = useTransform(sx, (v) => `${50 + v * 50}%`)
  const glareY = useTransform(sy, (v) => `${50 + v * 50}%`)
  const glare = useMotionTemplate`radial-gradient(520px circle at ${glareX} ${glareY}, rgba(255,255,255,0.22), transparent 60%)`

  const onPhotoMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reduceMotion || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    px.set(((e.clientX - r.left) / r.width - 0.5) * 2)
    py.set(((e.clientY - r.top) / r.height - 0.5) * 2)
  }
  const onPhotoLeave = () => {
    px.set(0)
    py.set(0)
  }

  // Navbar "Buy / Rent / Sell" links point at #buy, #rent, #sell.
  useEffect(() => {
    const sync = () => {
      const hash = window.location.hash.replace('#', '')
      if (hash === 'buy' || hash === 'rent' || hash === 'sell') setMode(hash)
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  return (
    <section id="top" className="relative overflow-hidden pt-28 sm:pt-36 md:pt-40">
      {/* Background: soft grid + sky glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgba(12,13,15,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(12,13,15,0.045)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_70%_55%_at_50%_0%,black_30%,transparent_80%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[900px] max-w-[160vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(98,178,254,0.18),transparent)]"
      />
      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.05, ease }}
            className="text-balance text-[2.6rem] font-medium leading-[1.02] tracking-[-0.035em] text-foreground sm:text-6xl md:text-7xl lg:text-[5.5rem]"
          >
            Find the home you{' '}
            <span className="font-serif font-normal italic tracking-[-0.02em] text-brand-ink">actually</span> want
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.12, ease }}
            className="mx-auto mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg"
          >
            Verified listings, walkthrough videos, private messaging, and offer tracking from your
            first search to move-in. No noise, no pressure.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.18, ease }}
            className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"
          >
            <LiquidMetalButton href="/search" variant="accent" fullWidth className="sm:w-auto">
              Start Searching
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </LiquidMetalButton>
            <LiquidMetalButton
              href="/my-listings/new"
              fullWidth
              className="sm:w-auto"
            >
              List your property
            </LiquidMetalButton>
          </motion.div>
        </div>

        {/* Search mock + visual */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.1, delay: 0.28, ease }}
          className="relative mx-auto mt-14 max-w-6xl sm:mt-20"
        >
          <div
            onPointerMove={onPhotoMove}
            onPointerLeave={onPhotoLeave}
            className="group/photo relative overflow-hidden rounded-[1.75rem] shadow-[0_40px_80px_-40px_rgba(16,40,70,0.35)] ring-1 ring-black/5 sm:rounded-[2.5rem]"
          >
            <div className="relative aspect-[4/5] w-full overflow-hidden sm:aspect-[16/10] lg:aspect-[16/8]">
              <motion.div className="absolute -inset-4" style={{ x: imgX, y: imgY }}>
              <Image
                src={heroHome}
                alt="Bright modern home with timber facade and a green lawn on a sunny morning"
                fill
                loading="eager"
                fetchPriority="high"
                placeholder="blur"
                sizes="(min-width: 1152px) 1152px, 100vw"
                className="object-cover"
              />
              </motion.div>
              <motion.div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-0 mix-blend-soft-light transition-opacity duration-500 group-hover/photo:opacity-100"
                style={{ background: glare }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
            </div>

            {/* Floating listing chip */}
            <div className="absolute top-4 left-4 flex items-center gap-3 rounded-2xl bg-white/85 p-2.5 pr-4 shadow-lg shadow-black/5 backdrop-blur-md sm:top-6 sm:left-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-tint text-brand-ink">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </span>
              <div className="text-left">
                <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Verified</p>
                <p className="text-sm font-medium text-foreground">4 bd · 3 ba · $1.24M</p>
              </div>
              <SaveHomeButton />
            </div>

            {/* Search bar */}
            <div className="absolute inset-x-3 bottom-3 sm:inset-x-6 sm:bottom-6 md:inset-x-10 md:bottom-10">
              <div className="relative rounded-[1.4rem] bg-white/95 p-2 shadow-[0_20px_50px_-20px_rgba(16,40,70,0.4)] backdrop-blur-xl sm:rounded-[1.75rem] sm:p-2.5">
                <span id="buy" className="absolute -top-28" aria-hidden />
                <span id="rent" className="absolute -top-28" aria-hidden />
                <span id="sell" className="absolute -top-28" aria-hidden />

                <div role="tablist" aria-label="What are you looking to do?" className="flex gap-1 p-1">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      aria-selected={mode === m.id}
                      onClick={() => setMode(m.id)}
                      className={cn(
                        'relative rounded-full px-4 py-1.5 text-sm transition-colors',
                        mode === m.id ? 'text-[#04121f]' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {mode === m.id && (
                        <motion.span
                          layoutId="hero-tab"
                          className="absolute inset-0 rounded-full bg-[#62B2FE]"
                          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                        />
                      )}
                      <span className="relative">{m.label}</span>
                    </button>
                  ))}
                </div>

                <form
                  role="search"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (mode === 'sell') {
                      router.push('/my-listings/new')
                    } else {
                      const q = locationQuery.trim()
                      router.push(
                        `/search?mode=${mode}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
                      )
                    }
                  }}
                  className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-center"
                >
                  {FIELDS[mode].map((field, i) => (
                    <label
                      key={`${mode}-${field.label}`}
                      className={cn(
                        'block rounded-2xl px-4 py-2.5 transition-colors hover:bg-black/[0.03] sm:py-3',
                        i > 0 && 'hidden sm:block',
                        i > 0 && 'sm:border-l sm:border-border sm:rounded-none',
                      )}
                    >
                      <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                        {field.label}
                      </span>
                      <input
                        type="text"
                        value={i === 0 ? locationQuery : undefined}
                        onChange={i === 0 ? (e) => setLocationQuery(e.target.value) : undefined}
                        placeholder={field.placeholder}
                        className="mt-0.5 w-full truncate bg-transparent text-base text-foreground placeholder:text-foreground/60 focus:outline-none sm:text-sm"
                      />
                    </label>
                  ))}
                  <LiquidMetalButton type="submit" variant="accent" fullWidth className="mt-1 sm:mt-0 sm:ml-1 sm:w-auto">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                      <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4-4" />
                    </svg>
                    {mode === 'sell' ? 'Start listing' : 'Search'}
                  </LiquidMetalButton>
                </form>
              </div>
            </div>
          </div>

          {/* Trust row */}
          <dl className="mx-auto mt-10 grid max-w-3xl grid-cols-3 gap-4 text-center sm:mt-14">
            {[
              { k: '120k+', v: 'Verified listings' },
              { k: '4.9/5', v: 'Average rating' },
              { k: '18 days', v: 'Avg. search to offer' },
            ].map((s) => (
              <div key={s.v}>
                <dt className="sr-only">{s.v}</dt>
                <dd className="text-xl font-medium tracking-tight text-foreground sm:text-3xl">{s.k}</dd>
                <dd className="mt-1 text-xs text-muted-foreground sm:text-sm">{s.v}</dd>
              </div>
            ))}
          </dl>
        </motion.div>
      </div>
    </section>
  )
}
