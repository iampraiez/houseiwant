'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { BrandName } from '@/components/ui/logo'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { RangeSlider } from '@/components/ui/range-slider'
import { Spinner } from '@/components/ui/spinner'
import { apiFetch } from '@/lib/api/client'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

type Freq = 'instant' | 'daily' | 'weekly'
type Currency = 'USD' | 'NGN'

interface BudgetPreset {
  label: string
  hint: string
  max?: number
  custom?: boolean
}

const AREAS_BY_CURRENCY: Record<Currency, string[]> = {
  USD: ['Portland, OR', 'Pearl District', 'Laurelhurst', 'Sunnyside', 'West Hills'],
  NGN: ['Lekki, Lagos', 'Victoria Island', 'Ikoyi, Lagos', 'Wuse II, Abuja', 'Maitama, Abuja'],
}

const PRESETS: Record<Currency, { buy: BudgetPreset[]; rent: BudgetPreset[] }> = {
  USD: {
    buy: [
      { label: 'Up to $600k', hint: 'Starter homes & condos', max: 600000 },
      { label: 'Up to $800k', hint: 'Most family homes', max: 800000 },
      { label: 'Up to $1.2M', hint: 'Larger & newer builds', max: 1200000 },
      { label: 'Custom budget', hint: 'Set your exact ceiling with a slider', custom: true },
    ],
    rent: [
      { label: 'Up to $2,000 / mo', hint: 'Studios & 1-beds', max: 2000 },
      { label: 'Up to $2,800 / mo', hint: 'Most 2-beds', max: 2800 },
      { label: 'Up to $4,000 / mo', hint: 'Larger homes', max: 4000 },
      { label: 'Custom budget', hint: 'Set your exact monthly rent', custom: true },
    ],
  },
  NGN: {
    buy: [
      { label: 'Up to ₦50M', hint: 'Apartments & starter homes', max: 50_000_000 },
      { label: 'Up to ₦120M', hint: 'Terraces & duplexes', max: 120_000_000 },
      { label: 'Up to ₦250M', hint: 'Detached & prime estates', max: 250_000_000 },
      { label: 'Custom budget', hint: 'Set your exact ceiling with a slider', custom: true },
    ],
    rent: [
      { label: 'Up to ₦2M / yr', hint: 'Studios & 1-bed flats', max: 2_000_000 },
      { label: 'Up to ₦5M / yr', hint: '2–3 bed apartments', max: 5_000_000 },
      { label: 'Up to ₦10M / yr', hint: 'Serviced & prime locations', max: 10_000_000 },
      { label: 'Custom budget', hint: 'Set your exact annual rent', custom: true },
    ],
  },
}

const SLIDER_CONFIG: Record<
  Currency,
  {
    buy: { min: number; max: number; step: number; defaultVal: number }
    rent: { min: number; max: number; step: number; defaultVal: number }
  }
> = {
  USD: {
    buy: { min: 150_000, max: 2_500_000, step: 25_000, defaultVal: 750_000 },
    rent: { min: 800, max: 8_000, step: 100, defaultVal: 2_500 },
  },
  NGN: {
    buy: { min: 15_000_000, max: 500_000_000, step: 5_000_000, defaultVal: 95_000_000 },
    rent: { min: 500_000, max: 25_000_000, step: 250_000, defaultVal: 4_500_000 },
  },
}

function formatMoney(value: number, currency: Currency, isRent: boolean): string {
  if (currency === 'NGN') {
    const suffix = isRent ? ' / yr' : ''
    if (value >= 1_000_000) {
      const m = value / 1_000_000
      return `₦${Number.isInteger(m) ? m : m.toFixed(1)}M${suffix}`
    }
    return `₦${Math.round(value / 1_000)}k${suffix}`
  }
  const suffix = isRent ? ' / mo' : ''
  if (value >= 1_000_000) {
    const m = value / 1_000_000
    return `$${m.toFixed(2).replace(/\.00$/, '')}M${suffix}`
  }
  if (!isRent && value >= 1_000) {
    return `$${Math.round(value / 1_000)}k`
  }
  return `$${value.toLocaleString()}${suffix}`
}

const MUST_HAVES = ['Natural light', 'Pet friendly', 'In-unit laundry', 'Near transit', 'Outdoor space', 'Home office']
const PROPERTY_TYPES = [
  { label: 'House', hint: 'Single-family home' },
  { label: 'Condo', hint: 'Unit in a building' },
  { label: 'Townhome', hint: 'Attached, multi-level' },
  { label: 'Apartment', hint: 'Rental unit' },
]
const TIMELINES = [
  { label: 'As soon as possible', hint: 'Within 30 days' },
  { label: 'In a few months', hint: '1 – 3 months' },
  { label: 'Later this year', hint: '3 – 6 months' },
  { label: 'Just exploring', hint: 'No fixed date' },
]
const FREQS: { id: Freq; label: string; hint: string }[] = [
  { id: 'instant', label: 'Instantly', hint: 'The moment a match goes live or drops in price' },
  { id: 'daily', label: 'Daily digest', hint: 'One calm summary each morning' },
  { id: 'weekly', label: 'Weekly', hint: 'A weekend roundup, nothing mid-week' },
]

function detectDefaultCurrency(saved?: Currency): Currency {
  if (saved) return saved
  if (typeof Intl !== 'undefined') {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (tz === 'Africa/Lagos') return 'NGN'
  }
  return 'USD'
}

/* ---------- Small building blocks ---------- */

function Choice({
  selected,
  onClick,
  title,
  hint,
}: {
  selected: boolean
  onClick: () => void
  title: string
  hint?: string
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      onClick={() => {
        haptic.tap()
        onClick()
      }}
      aria-pressed={selected}
      className={cn(
        'flex w-full items-center justify-between gap-4 rounded-2xl border bg-white px-5 py-4 text-left transition-all duration-200',
        selected
          ? 'border-[#62B2FE] shadow-[0_0_0_3px_rgba(98,178,254,0.18)]'
          : 'border-black/[0.08] hover:border-black/20',
      )}
    >
      <span>
        <span className="block text-[15px] font-medium text-foreground">{title}</span>
        {hint && <span className="mt-0.5 block text-[13px] text-muted-foreground">{hint}</span>}
      </span>
      <span
        className={cn(
          'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors',
          selected ? 'border-[#62B2FE] bg-[#62B2FE] text-white' : 'border-black/15',
        )}
      >
        {selected && (
          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M20 6 9 17l-5-5" />
          </svg>
        )}
      </span>
    </motion.button>
  )
}

function Pill({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      onClick={() => {
        haptic.tap()
        onClick()
      }}
      aria-pressed={selected}
      className={cn(
        'rounded-full border px-4 py-2 text-sm font-medium transition-colors',
        selected
          ? 'border-[#62B2FE] bg-[#EAF4FF] text-[#1f74d1]'
          : 'border-black/[0.08] bg-white text-foreground/70 hover:border-black/20',
      )}
    >
      {children}
    </motion.button>
  )
}

/* ---------- Page ---------- */

export default function OnboardingPage() {
  const router = useRouter()
  const { hydrated, isAuthenticated, user, updateUser, addSavedSearch } = useHouseIWant()

  // Enforce one-time onboarding & auth/verification gates
  useEffect(() => {
    if (!hydrated) return
    if (!isAuthenticated) {
      router.replace('/login')
      return
    }
    if (!user.verifications.email) {
      router.replace(`/verify-email?email=${encodeURIComponent(user.email)}`)
      return
    }
    if (user.isAdmin) {
      router.replace('/admin')
      return
    }
    if (user.hasCompletedOnboarding) {
      router.replace('/dashboard')
    }
  }, [hydrated, isAuthenticated, user.verifications.email, user.email, user.isAdmin, user.hasCompletedOnboarding, router])

  const isSeller = user.persona === 'seller'
  const isRenter = user.persona === 'renter'

  const [currency, setCurrency] = useState<Currency>(() => detectDefaultCurrency(user.currency))
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [location, setLocation] = useState(user.location || '')
  const [locating, setLocating] = useState(false)
  const [locationHint, setLocationHint] = useState('')
  const [budgetIdx, setBudgetIdx] = useState<number | null>(null)
  const [customBudget, setCustomBudget] = useState<number>(
    () => SLIDER_CONFIG[detectDefaultCurrency(user.currency)][isRenter ? 'rent' : 'buy'].defaultVal,
  )
  const [beds, setBeds] = useState<number | null>(null)
  const [mustHaves, setMustHaves] = useState<string[]>([])
  const [propertyType, setPropertyType] = useState<string | null>(null)
  const [timeline, setTimeline] = useState<string | null>(null)
  const [freq, setFreq] = useState<Freq | null>(null)

  const budgets = PRESETS[currency][isRenter ? 'rent' : 'buy']
  const sliderCfg = SLIDER_CONFIG[currency][isRenter ? 'rent' : 'buy']
  const isCustomBudget = budgetIdx !== null && Boolean(budgets[budgetIdx]?.custom)

  const switchCurrency = (next: Currency) => {
    if (next === currency) return
    haptic.tap()
    setCurrency(next)
    setBudgetIdx(null)
    setCustomBudget(SLIDER_CONFIG[next][isRenter ? 'rent' : 'buy'].defaultVal)
  }

  const detectCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationHint('Location access is unavailable in this browser.')
      return
    }
    haptic.tap()
    setLocating(true)
    setLocationHint('')
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await apiFetch<{ label: string | null; countryCode: string | null }>(
            `/api/geo/reverse?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`,
          )
          if (res.label) {
            setLocation(res.label)
            haptic.success()
          } else {
            setLocationHint('Could not resolve a city name — feel free to type it above.')
          }
          if (res.countryCode === 'NG') {
            setCurrency('NGN')
            setCustomBudget(SLIDER_CONFIG.NGN[isRenter ? 'rent' : 'buy'].defaultVal)
          }
        } catch {
          setLocationHint('Could not look up your city right now — type it above instead.')
        } finally {
          setLocating(false)
        }
      },
      () => {
        haptic.error()
        setLocationHint('Location permission declined — type your city or pick one below.')
        setLocating(false)
      },
      { timeout: 8000 },
    )
  }

  const steps = useMemo(
    () =>
      isSeller
        ? (['location', 'type', 'timeline', 'done'] as const)
        : (['location', 'budget', 'home', 'alerts', 'done'] as const),
    [isSeller],
  )
  const total = steps.length - 1
  const current = steps[step]

  const canContinue = (() => {
    switch (current) {
      case 'location':
        return location.trim().length > 1
      case 'budget':
        return budgetIdx !== null
      case 'home':
        return beds !== null
      case 'alerts':
        return freq !== null
      case 'type':
        return propertyType !== null
      case 'timeline':
        return timeline !== null
      default:
        return true
    }
  })()

  const resolvedMaxBudget =
    budgetIdx === null
      ? undefined
      : budgets[budgetIdx].custom
        ? customBudget
        : budgets[budgetIdx].max

  const budgetSummary =
    budgetIdx === null
      ? '—'
      : budgets[budgetIdx].custom
        ? `Up to ${formatMoney(customBudget, currency, isRenter)}`
        : budgets[budgetIdx].label

  const go = (next: number) => {
    setDir(next > step ? 1 : -1)
    setStep(next)
  }

  const next = () => {
    if (!canContinue) {
      haptic.error()
      return
    }
    if (current === 'done') return finish()
    haptic.step()
    if (steps[step + 1] === 'done') haptic.success()
    go(step + 1)
  }

  const back = () => {
    if (step === 0) return
    haptic.tap()
    go(step - 1)
  }

  const finish = () => {
    haptic.success()
    const loc = location.trim() || AREAS_BY_CURRENCY[currency][0]
    updateUser({ location: loc, currency, hasCompletedOnboarding: true })
    if (!isSeller) {
      const targetMode = isRenter ? 'rent' : 'buy'
      addSavedSearch({
        name: `${loc}${beds ? ` · ${beds}+ bd` : ''}`,
        mode: targetMode,
        currency,
        query: loc,
        maxPrice: resolvedMaxBudget,
        minBeds: beds ?? undefined,
        alertFrequency: freq ?? 'daily',
      })
    }
    router.push(isSeller ? '/my-listings' : '/dashboard')
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault()
        next()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const firstName = user.name.split(' ')[0]

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Top bar: back · progress · skip */}
      <header className="sticky top-0 z-20 bg-[#fafaf8]/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between gap-4 px-5">
          <button
            type="button"
            onClick={back}
            disabled={step === 0}
            aria-label="Previous question"
            className="flex h-9 w-9 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-black/[0.04] disabled:pointer-events-none disabled:opacity-0"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>

          <div className="flex flex-1 items-center gap-1.5" aria-label={`Step ${Math.min(step + 1, total)} of ${total}`}>
            {Array.from({ length: total }).map((_, i) => (
              <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-black/[0.07]">
                <motion.div
                  className="h-full rounded-full bg-[#62B2FE]"
                  initial={false}
                  animate={{ width: i < step || current === 'done' ? '100%' : i === step ? '45%' : '0%' }}
                  transition={{ type: 'spring', stiffness: 240, damping: 30 }}
                />
              </div>
            ))}
          </div>

          {current !== 'done' ? (
            <button
              type="button"
              onClick={() => {
                updateUser({ hasCompletedOnboarding: true })
                router.push(isSeller ? '/my-listings' : '/dashboard')
              }}
              className="link-fill text-sm font-medium"
            >
              Skip
            </button>
          ) : (
            <span className="w-9" />
          )}
        </div>
      </header>

      {/* Question */}
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pb-36 pt-8 sm:pt-14">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div
            key={current}
            custom={dir}
            initial={{ opacity: 0, x: dir * 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -28 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {current !== 'done' && (
              <p className="text-sm font-medium text-[#1f74d1]">
                {step === 0 ? `Welcome, ${firstName}` : `Question ${step + 1} of ${total}`}
              </p>
            )}

            {current === 'location' && (
              <>
                <h1 className="mt-2 text-[2rem] font-medium leading-tight tracking-[-0.03em] text-foreground sm:text-[2.5rem]">
                  {isSeller ? 'Where is your property?' : 'Where are you looking?'}
                </h1>
                <p className="mt-3 text-[15px] text-muted-foreground">
                  {isSeller
                    ? 'We’ll use this to pre-fill your first listing.'
                    : 'This becomes the default area on your search map.'}
                </p>

                <div className="relative mt-8">
                  <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M12 21s6-5.6 6-10.5a6 6 0 1 0-12 0C6 15.4 12 21 12 21Z" />
                    <circle cx="12" cy="10.5" r="2" />
                  </svg>
                  <input
                    autoFocus
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="City, neighbourhood, or ZIP"
                    className="w-full rounded-2xl border border-black/[0.08] bg-white py-4 pl-12 pr-4 text-base text-foreground placeholder:text-muted-foreground focus:border-[#62B2FE] focus:shadow-[0_0_0_3px_rgba(98,178,254,0.18)] focus:outline-none"
                  />
                </div>

                {/* Use current location suggestion */}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    disabled={locating}
                    onClick={detectCurrentLocation}
                    className="inline-flex items-center gap-2 rounded-full border border-[#62B2FE]/40 bg-[#EAF4FF]/70 px-3.5 py-2 text-xs font-medium text-[#1f74d1] transition-colors hover:bg-[#EAF4FF] disabled:opacity-60"
                  >
                    {locating ? (
                      <Spinner className="h-3.5 w-3.5" label="Detecting location" />
                    ) : (
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <circle cx="12" cy="12" r="3" />
                        <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
                      </svg>
                    )}
                    Use current location
                  </motion.button>
                  {locationHint && <span className="text-xs text-muted-foreground">{locationHint}</span>}
                </div>

                <p className="mt-7 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">Popular</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {AREAS_BY_CURRENCY[currency].map((a) => (
                    <Pill key={a} selected={location === a} onClick={() => setLocation(a)}>
                      {a}
                    </Pill>
                  ))}
                </div>
              </>
            )}

            {current === 'budget' && (
              <>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <h1 className="text-[2rem] font-medium leading-tight tracking-[-0.03em] text-foreground sm:text-[2.5rem]">
                    {isRenter ? 'What’s your rent budget?' : 'What’s your price range?'}
                  </h1>

                  {/* USD / NGN currency toggle */}
                  <div
                    role="group"
                    aria-label="Currency"
                    className="inline-flex rounded-full bg-foreground/[0.06] p-1 ring-1 ring-black/[0.05]"
                  >
                    {(['USD', 'NGN'] as const).map((cur) => {
                      const active = currency === cur
                      return (
                        <button
                          key={cur}
                          type="button"
                          onClick={() => switchCurrency(cur)}
                          aria-pressed={active}
                          className={cn(
                            'relative rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                            active ? 'text-[#04121f]' : 'text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {active && (
                            <motion.span
                              layoutId="onboarding-currency-pill"
                              className="absolute inset-0 rounded-full bg-[#62B2FE] shadow-sm"
                              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                            />
                          )}
                          <span className="relative">{cur === 'USD' ? '$ USD' : '₦ NGN'}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <p className="mt-3 text-[15px] text-muted-foreground">
                  {currency === 'NGN' && isRenter
                    ? 'Shown as annual rent in Naira. Pick a preset or set a custom ceiling.'
                    : 'We’ll only show homes that fit. Pick a preset or set a custom ceiling.'}
                </p>

                <div className="mt-7 space-y-2.5">
                  {budgets.map((b, i) => (
                    <Choice key={b.label} selected={budgetIdx === i} onClick={() => setBudgetIdx(i)} title={b.label} hint={b.hint} />
                  ))}
                </div>

                <AnimatePresence initial={false}>
                  {isCustomBudget && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, marginTop: 0 }}
                      animate={{ opacity: 1, height: 'auto', marginTop: 16 }}
                      exit={{ opacity: 0, height: 0, marginTop: 0 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <RangeSlider
                        min={sliderCfg.min}
                        max={sliderCfg.max}
                        step={sliderCfg.step}
                        value={customBudget}
                        onChange={setCustomBudget}
                        label={isRenter ? 'Maximum rent' : 'Maximum price'}
                        formatValue={(v) => formatMoney(v, currency, isRenter)}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}

            {current === 'home' && (
              <>
                <h1 className="mt-2 text-[2rem] font-medium leading-tight tracking-[-0.03em] text-foreground sm:text-[2.5rem]">
                  What does your home need?
                </h1>
                <p className="mt-3 text-[15px] text-muted-foreground">Bedrooms filter results. Must-haves help us rank them.</p>

                <p className="mt-8 text-sm font-medium text-foreground">Bedrooms</p>
                <div className="mt-3 grid grid-cols-5 gap-2">
                  {[0, 1, 2, 3, 4].map((n) => (
                    <motion.button
                      key={n}
                      type="button"
                      whileTap={{ scale: 0.93 }}
                      onClick={() => {
                        haptic.tap()
                        setBeds(n)
                      }}
                      aria-pressed={beds === n}
                      className={cn(
                        'rounded-2xl border py-3.5 text-[15px] font-medium transition-all',
                        beds === n
                          ? 'border-[#62B2FE] bg-[#62B2FE] text-white shadow-[0_6px_16px_-6px_rgba(98,178,254,0.8)]'
                          : 'border-black/[0.08] bg-white text-foreground/75 hover:border-black/20',
                      )}
                    >
                      {n === 0 ? 'Any' : `${n}+`}
                    </motion.button>
                  ))}
                </div>

                <p className="mt-8 text-sm font-medium text-foreground">
                  Must-haves <span className="font-normal text-muted-foreground">(optional)</span>
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {MUST_HAVES.map((m) => (
                    <Pill
                      key={m}
                      selected={mustHaves.includes(m)}
                      onClick={() => setMustHaves((p) => (p.includes(m) ? p.filter((x) => x !== m) : [...p, m]))}
                    >
                      {m}
                    </Pill>
                  ))}
                </div>
              </>
            )}

            {current === 'alerts' && (
              <>
                <h1 className="mt-2 text-[2rem] font-medium leading-tight tracking-[-0.03em] text-foreground sm:text-[2.5rem]">
                  How often should we tell you about new matches?
                </h1>
                <p className="mt-3 text-[15px] text-muted-foreground">No spam calls, ever. Adjust in settings anytime.</p>
                <div className="mt-8 space-y-2.5">
                  {FREQS.map((f) => (
                    <Choice key={f.id} selected={freq === f.id} onClick={() => setFreq(f.id)} title={f.label} hint={f.hint} />
                  ))}
                </div>
              </>
            )}

            {current === 'type' && (
              <>
                <h1 className="mt-2 text-[2rem] font-medium leading-tight tracking-[-0.03em] text-foreground sm:text-[2.5rem]">
                  What are you listing?
                </h1>
                <p className="mt-3 text-[15px] text-muted-foreground">We’ll tailor your listing checklist to this type.</p>
                <div className="mt-8 space-y-2.5">
                  {PROPERTY_TYPES.map((p) => (
                    <Choice key={p.label} selected={propertyType === p.label} onClick={() => setPropertyType(p.label)} title={p.label} hint={p.hint} />
                  ))}
                </div>
              </>
            )}

            {current === 'timeline' && (
              <>
                <h1 className="mt-2 text-[2rem] font-medium leading-tight tracking-[-0.03em] text-foreground sm:text-[2.5rem]">
                  When would you like to go live?
                </h1>
                <p className="mt-3 text-[15px] text-muted-foreground">Helps us pace reminders while you prepare photos and details.</p>
                <div className="mt-8 space-y-2.5">
                  {TIMELINES.map((t) => (
                    <Choice key={t.label} selected={timeline === t.label} onClick={() => setTimeline(t.label)} title={t.label} hint={t.hint} />
                  ))}
                </div>
              </>
            )}

            {current === 'done' && (
              <div className="flex flex-col items-center pt-8 text-center">
                {/* Architectural HOUSEIWANT home mark drawing itself cleanly */}
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#62B2FE]/30 bg-white shadow-[0_16px_40px_-14px_rgba(31,116,209,0.35)]"
                >
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -inset-3 -z-10 rounded-3xl bg-[radial-gradient(closest-side,rgba(98,178,254,0.28),transparent)]"
                  />
                  <svg viewBox="0 0 24 24" className="h-8 w-8 text-[#62B2FE]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <motion.path
                      d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </svg>
                </motion.div>

                <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-[#1f74d1]">
                  Workspace ready
                </p>
                <h1 className="mt-2 text-[2rem] font-medium leading-tight tracking-[-0.03em] text-foreground sm:text-[2.5rem]">
                  You’re all set, {firstName}
                </h1>
                <p className="mt-3 max-w-sm text-[15px] text-muted-foreground">
                  {isSeller ? (
                    <>Your <BrandName /> workspace is ready for your first listing.</>
                  ) : (
                    <>We saved your first search and will keep an eye out for you.</>
                  )}
                </p>

                <dl className="mt-8 w-full divide-y divide-black/[0.06] rounded-2xl border border-black/[0.07] bg-white text-left">
                  {[
                    { k: isSeller ? 'Property' : 'Area', v: location.trim() || AREAS_BY_CURRENCY[currency][0], s: 0 },
                    ...(isSeller
                      ? [
                          { k: 'Type', v: propertyType ?? '—', s: 1 },
                          { k: 'Timeline', v: timeline ?? '—', s: 2 },
                        ]
                      : [
                          { k: 'Budget', v: budgetSummary, s: 1 },
                          { k: 'Bedrooms', v: beds === null ? '—' : beds === 0 ? 'Any' : `${beds}+`, s: 2 },
                          { k: 'Alerts', v: FREQS.find((f) => f.id === freq)?.label ?? '—', s: 3 },
                        ]),
                  ].map((row) => (
                    <div key={row.k} className="flex items-center justify-between px-5 py-3.5">
                      <dt className="text-sm text-muted-foreground">{row.k}</dt>
                      <dd className="flex items-center gap-2.5 text-sm font-medium text-foreground">
                        <span>{row.v}</span>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          onClick={() => {
                            haptic.tap()
                            go(row.s)
                          }}
                          aria-label={`Edit ${row.k}`}
                          title={`Edit ${row.k}`}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-foreground/45 transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
                        >
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5Z" />
                          </svg>
                        </motion.button>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Sticky bottom action bar */}
      <footer className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#fafaf8] via-[#fafaf8]/95 to-transparent pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-4 px-5">
          <p className="hidden text-xs text-muted-foreground sm:block">
            {current === 'done' ? '' : 'Press Enter ↵ to continue'}
          </p>
          <div className={cn('w-full sm:w-auto', !canContinue && 'pointer-events-auto opacity-50')}>
            <LiquidMetalButton variant="accent" fullWidth className="sm:w-auto" onClick={next}>
              {current === 'done' ? (isSeller ? 'Go to My Listings' : 'Go to my dashboard') : 'Continue'}
            </LiquidMetalButton>
          </div>
        </div>
      </footer>
    </div>
  )
}
