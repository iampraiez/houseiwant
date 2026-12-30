'use client'

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import {
  Agreement01Icon,
  BubbleChatSecureIcon,
  ChartIncreaseIcon,
  CheckmarkBadge01Icon,
  DocumentValidationIcon,
  Notification03Icon,
  Search01Icon,
  VirtualRealityVr01Icon,
} from '@hugeicons/core-free-icons'
import { cn } from '@/lib/utils'

interface Feature {
  id: string
  label: string
  badge: string
  icon: IconSvgElement
  image: string
  alt: string
  description: string
}

const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1000&q=80`

const FEATURES: Feature[] = [
  {
    id: 'smart-search',
    label: 'Smart Search',
    badge: 'Smart filters',
    icon: Search01Icon,
    image: unsplash('1600596542815-ffad4c1539a9'),
    alt: 'Modern two-story home with a lit front lawn at dusk',
    description: 'Search by commute, light, and lifestyle, not just bedrooms and price.',
  },
  {
    id: 'verified-listings',
    label: 'Verified Listings',
    badge: 'Verified feed',
    icon: CheckmarkBadge01Icon,
    image: unsplash('1600585154340-be6161a56a0c'),
    alt: 'Contemporary home exterior with large glass windows',
    description: 'Listings synced from trusted feeds with identity-verified hosts and up-to-date pricing.',
  },
  {
    id: 'virtual-tours',
    label: 'Virtual Tours',
    badge: '3D walkthrough',
    icon: VirtualRealityVr01Icon,
    image: unsplash('1600607687939-ce8a6c25118c'),
    alt: 'Bright open-plan living room with neutral furniture',
    description: 'Walk through every room from your couch before you book a viewing.',
  },
  {
    id: 'instant-alerts',
    label: 'Instant Alerts',
    badge: 'Real-time alert',
    icon: Notification03Icon,
    image: unsplash('1512917774080-9991f1c4c750'),
    alt: 'Luxury house with a swimming pool',
    description: 'Get notified the minute a home that fits your criteria hits the market.',
  },
  {
    id: 'secure-messaging',
    label: 'Secure Messaging',
    badge: 'Private chat',
    icon: BubbleChatSecureIcon,
    image: unsplash('1600566753190-17f0baa2a6c3'),
    alt: 'Minimal kitchen with a marble island',
    description: 'Talk to owners, agents, and landlords without sharing your number.',
  },
  {
    id: 'offer-tracking',
    label: 'Offer Tracking',
    badge: 'Live timeline',
    icon: Agreement01Icon,
    image: unsplash('1613490493576-7fde63acd811'),
    alt: 'White villa with palm trees and a pool',
    description: 'See every offer, counter, and deadline on one clear timeline.',
  },
  {
    id: 'rental-applications',
    label: 'Rental Applications',
    badge: 'Reusable profile',
    icon: DocumentValidationIcon,
    image: unsplash('1502672260266-1c1ef2d93688'),
    alt: 'Sunlit apartment living room with large windows',
    description: 'Apply once with a reusable profile and send it to any landlord in a tap.',
  },
  {
    id: 'market-insights',
    label: 'Market Insights',
    badge: 'Local data',
    icon: ChartIncreaseIcon,
    image: unsplash('1477959858617-67f85cf4f1df'),
    alt: 'City skyline at dusk',
    description: 'Neighborhood price history, listing trends, and local market data in one view.',
  },
]

const AUTO_PLAY_INTERVAL = 3200
const ITEM_HEIGHT = 65

const wrap = (min: number, max: number, v: number) => {
  const rangeSize = max - min
  return ((((v - min) % rangeSize) + rangeSize) % rangeSize) + min
}

type CardStatus = 'active' | 'prev' | 'next' | 'hidden'

export function FeatureCarousel() {
  const [step, setStep] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const isInView = useInView(rootRef, { amount: 0.3 })
  const reduceMotion = useReducedMotion()

  const currentIndex = ((step % FEATURES.length) + FEATURES.length) % FEATURES.length

  const nextStep = useCallback(() => {
    setStep((prev) => prev + 1)
  }, [])

  const prevStep = useCallback(() => {
    setStep((prev) => prev - 1)
  }, [])

  const handleChipClick = (index: number) => {
    const diff = (index - currentIndex + FEATURES.length) % FEATURES.length
    if (diff > 0) setStep((s) => s + diff)
  }

  const handleListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault()
      nextStep()
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault()
      prevStep()
    }
  }

  useEffect(() => {
    if (isPaused || !isInView || reduceMotion) return
    const interval = setInterval(nextStep, AUTO_PLAY_INTERVAL)
    return () => clearInterval(interval)
  }, [nextStep, isPaused, isInView, reduceMotion])

  const getCardStatus = (index: number): CardStatus => {
    const diff = index - currentIndex
    const len = FEATURES.length

    let normalizedDiff = diff
    if (diff > len / 2) normalizedDiff -= len
    if (diff < -len / 2) normalizedDiff += len

    if (normalizedDiff === 0) return 'active'
    if (normalizedDiff === -1) return 'prev'
    if (normalizedDiff === 1) return 'next'
    return 'hidden'
  }

  return (
    <div
      ref={rootRef}
      className="mx-auto w-full max-w-7xl md:p-8"
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      <div className="relative flex min-h-[600px] flex-col overflow-hidden rounded-[2rem] shadow-[0_40px_80px_-50px_rgba(16,40,70,0.35)] ring-1 ring-black/5 lg:aspect-video lg:flex-row lg:rounded-[4rem]">
        {/* Left: rotating feature list */}
        <div className="relative z-30 flex min-h-[350px] w-full flex-col items-start justify-center overflow-hidden bg-[#62B2FE] px-6 sm:px-8 md:min-h-[450px] md:px-16 lg:h-full lg:w-[40%] lg:pl-16">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-40 h-12 bg-gradient-to-b from-[#62B2FE] via-[#62B2FE]/80 to-transparent md:h-20 lg:h-16" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 h-12 bg-gradient-to-t from-[#62B2FE] via-[#62B2FE]/80 to-transparent md:h-20 lg:h-16" />

          <div
            className="relative z-20 flex h-full w-full items-center justify-center lg:justify-start"
            onKeyDown={handleListKeyDown}
          >
            {FEATURES.map((feature, index) => {
              const isActive = index === currentIndex
              const distance = index - currentIndex
              const wrappedDistance = wrap(-(FEATURES.length / 2), FEATURES.length / 2, distance)

              return (
                <motion.div
                  key={feature.id}
                  style={{ height: ITEM_HEIGHT, width: 'fit-content' }}
                  animate={{
                    y: wrappedDistance * ITEM_HEIGHT,
                    opacity: 1 - Math.abs(wrappedDistance) * 0.25,
                  }}
                  transition={{ type: 'spring', stiffness: 90, damping: 22, mass: 1 }}
                  className="absolute flex items-center justify-start"
                >
                  <button
                    type="button"
                    onClick={() => handleChipClick(index)}
                    onMouseEnter={() => setIsPaused(true)}
                    onMouseLeave={() => setIsPaused(false)}
                    aria-pressed={isActive}
                    tabIndex={Math.abs(wrappedDistance) <= 2 ? 0 : -1}
                    className={cn(
                      'group relative flex items-center gap-3 rounded-full border px-5 py-3 text-left transition-all duration-700 sm:gap-4 sm:px-6 md:px-10 md:py-5 lg:px-8 lg:py-4',
                      isActive
                        ? 'z-10 border-white bg-white text-[#2f7fd0] shadow-[0_10px_40px_-10px_rgba(10,40,80,0.45)]'
                        : 'border-white/25 bg-transparent text-white/70 hover:border-white/50 hover:text-white',
                    )}
                  >
                    <div
                      className={cn(
                        'flex items-center justify-center transition-colors duration-500',
                        isActive ? 'text-[#2f7fd0]' : 'text-white/50',
                      )}
                    >
                      <HugeiconsIcon icon={feature.icon} size={18} strokeWidth={2} />
                    </div>
                    <span className="whitespace-nowrap text-[13px] font-medium uppercase tracking-tight sm:text-sm md:text-[15px]">
                      {feature.label}
                    </span>
                  </button>
                </motion.div>
              )
            })}
          </div>
        </div>

        {/* Right: stacked image cards */}
        <div className="relative flex min-h-[460px] flex-1 items-center justify-center overflow-hidden bg-white px-6 py-14 sm:min-h-[540px] md:min-h-[600px] md:px-12 md:py-24 lg:h-full lg:px-10 lg:py-16">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-60 [background:radial-gradient(60%_50%_at_50%_40%,rgba(98,178,254,0.14),transparent_70%)]"
          />
          <div
            className="relative flex aspect-[4/5] w-full max-w-[300px] items-center justify-center sm:max-w-[360px] md:max-w-[420px]"
            aria-live="polite"
          >
            {FEATURES.map((feature, index) => {
              const status = getCardStatus(index)
              const isActive = status === 'active'
              const isPrev = status === 'prev'
              const isNext = status === 'next'

              return (
                <motion.div
                  key={feature.id}
                  initial={false}
                  animate={{
                    x: isActive ? 0 : isPrev ? -100 : isNext ? 100 : 0,
                    scale: isActive ? 1 : isPrev || isNext ? 0.85 : 0.7,
                    opacity: isActive ? 1 : isPrev || isNext ? 0.4 : 0,
                    rotate: isPrev ? -3 : isNext ? 3 : 0,
                    zIndex: isActive ? 20 : isPrev || isNext ? 10 : 0,
                    pointerEvents: isActive ? 'auto' : 'none',
                  }}
                  transition={{ type: 'spring', stiffness: 260, damping: 25, mass: 0.8 }}
                  aria-hidden={!isActive}
                  className="absolute inset-0 origin-center overflow-hidden rounded-[2rem] border-4 border-white bg-white shadow-xl shadow-black/10 md:rounded-[2.8rem] md:border-8"
                >
                  <Image
                    src={feature.image}
                    alt={feature.alt}
                    fill
                    sizes="(min-width: 768px) 420px, 80vw"
                    loading={index < 3 || isActive ? 'eager' : 'lazy'}
                    className={cn(
                      'object-cover transition-all duration-700',
                      isActive ? 'blur-0 grayscale-0' : 'blur-[2px] brightness-75 grayscale',
                    )}
                  />

                  <AnimatePresence>
                    {isActive && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col justify-end bg-gradient-to-t from-black/90 via-black/40 to-transparent p-6 pt-32 md:p-10"
                      >
                        <div className="mb-3 w-fit rounded-full bg-white px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-foreground shadow-lg">
                          {index + 1} &bull; {feature.label}
                        </div>
                        <p className="text-lg leading-tight tracking-tight text-white drop-shadow-md md:text-2xl">
                          {feature.description}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div
                    className={cn(
                      'absolute top-6 left-6 flex items-center gap-2.5 transition-opacity duration-300 md:top-8 md:left-8',
                      isActive ? 'opacity-100' : 'opacity-0',
                    )}
                  >
                    <div className="h-2 w-2 rounded-full bg-[#7dd3fc] shadow-[0_0_10px_rgba(125,211,252,0.9)]" />
                    <span className="text-[10px] font-medium uppercase tracking-[0.3em] text-white/80">
                      {feature.badge}
                    </span>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export default FeatureCarousel
