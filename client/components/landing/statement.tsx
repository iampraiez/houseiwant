'use client'

import { motion, useReducedMotion, type Variants } from 'motion/react'

const LINES: { words: string[]; accent?: boolean }[] = [
  { words: ['Don’t', 'just', 'search.'] },
  { words: ['Belong.'], accent: true },
]

const ease = [0.22, 1, 0.36, 1] as const

const container: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.09 } },
}

const word: Variants = {
  hidden: { opacity: 0, y: '60%' },
  visible: { opacity: 1, y: '0%', transition: { duration: 0.9, ease } },
}

const follow: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.8, delay: 0.4, ease } },
}

export function Statement() {
  const reduceMotion = useReducedMotion()

  return (
    <section
      aria-label="Our promise"
      className="relative overflow-hidden bg-[linear-gradient(180deg,var(--background)_0%,#eef6ff_50%,var(--background)_100%)] py-28 sm:py-40 md:py-48"
    >
      {/* The whole block triggers once, so clipped words don't block the reveal. */}
      <motion.div
        className="relative mx-auto max-w-7xl px-5 text-center sm:px-8"
        variants={container}
        initial={reduceMotion ? 'visible' : 'hidden'}
        whileInView="visible"
        viewport={{ once: true, amount: 0.35 }}
      >
        <p className="sr-only">Don’t just search. Belong.</p>
        <div
          aria-hidden
          className="text-[3.25rem] font-medium leading-[0.98] tracking-[-0.045em] text-foreground sm:text-8xl md:text-[8.5rem] lg:text-[10rem]"
        >
          {LINES.map((line, li) => (
            <span key={li} className="block">
              {line.words.map((w) => (
                <span key={w} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                  <motion.span
                    variants={word}
                    className={
                      line.accent
                        ? 'inline-block font-serif font-normal italic tracking-[-0.02em] text-brand-ink'
                        : 'inline-block'
                    }
                  >
                    {w}
                  </motion.span>
                  {'\u00A0'}
                </span>
              ))}
            </span>
          ))}
        </div>
        <motion.p
          variants={follow}
          className="mx-auto mt-10 max-w-md text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg"
        >
          A home is more than square footage. We help you find the place, and the neighborhood, that feels like yours.
        </motion.p>
      </motion.div>
    </section>
  )
}
