'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Reveal } from '@/components/ui/reveal'

const TESTIMONIALS = [
  {
    quote:
      'We’d been outbid four times before HOUSEIWANT. Offer tracking showed us exactly where we stood, and we closed on our first home three weeks later.',
    name: 'Priya & Daniel Shah',
    role: 'First-time buyers · Austin, TX',
  },
  {
    quote:
      'I listed my condo on a Sunday night and had six verified viewings booked by Wednesday. No spam calls, no tire-kickers, just serious buyers.',
    name: 'Marcus Bell',
    role: 'Seller · Chicago, IL',
  },
  {
    quote:
      'Relocating for work, I toured eight apartments virtually and applied to my favorite from the airport. The reusable application saved me hours.',
    name: 'Elena Ruiz',
    role: 'Renter · Seattle, WA',
  },
  {
    quote:
      'With a handful of rental units, having applications, messages, and documents in one calm place has completely changed how I run things.',
    name: 'James Okafor',
    role: 'Property owner · Atlanta, GA',
  },
]

function Arrow({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={dir === 'left' ? 'M19 12H5m6-6-6 6 6 6' : 'M5 12h14m-6-6 6 6-6 6'} />
    </svg>
  )
}

export function Testimonials() {
  const [index, setIndex] = useState(0)
  const go = (delta: number) =>
    setIndex((i) => (i + delta + TESTIMONIALS.length) % TESTIMONIALS.length)
  const t = TESTIMONIALS[index]

  return (
    <section
      aria-roledescription="carousel"
      aria-label="What people say about HOUSEIWANT"
      className="relative bg-white px-5 py-24 sm:px-8 sm:py-36"
    >
      <Reveal className="mx-auto max-w-4xl text-center">
        <p className="text-xs font-medium uppercase tracking-[0.24em] text-brand-ink">Stories from home</p>

        <span aria-hidden className="mt-8 block font-serif text-7xl leading-none text-[#62B2FE]/60 sm:text-8xl">
          &ldquo;
        </span>

        <div className="relative grid min-h-[360px] place-items-center sm:min-h-[300px] md:min-h-[320px]" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.figure
              key={index}
              initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -12, filter: 'blur(6px)' }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${TESTIMONIALS.length}`}
            >
              <blockquote className="text-balance text-2xl font-normal leading-snug tracking-[-0.02em] text-foreground sm:text-3xl md:text-[2.5rem] md:leading-[1.2]">
                {t.quote}
              </blockquote>
              <figcaption className="mt-8">
                <p className="text-base font-medium text-foreground">{t.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t.role}</p>
              </figcaption>
            </motion.figure>
          </AnimatePresence>
        </div>

        <div className="mt-10 flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous testimonial"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-foreground/[0.04] text-foreground/70 transition-colors hover:bg-brand-tint hover:text-brand-ink"
          >
            <Arrow dir="left" />
          </button>
          <div className="flex items-center gap-2" aria-hidden>
            {TESTIMONIALS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all duration-500 ${i === index ? 'w-6 bg-[#62B2FE]' : 'w-1.5 bg-foreground/15'}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next testimonial"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-foreground/[0.04] text-foreground/70 transition-colors hover:bg-brand-tint hover:text-brand-ink"
          >
            <Arrow dir="right" />
          </button>
        </div>
      </Reveal>
    </section>
  )
}
