'use client'

import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { Reveal } from '@/components/ui/reveal'
import { BrandName } from '@/components/ui/logo'
import { useHouseIWant } from '@/lib/store/houseiwant-store'

export function FinalCta() {
  const { hydrated, isAuthenticated, user } = useHouseIWant()
  const signedIn = hydrated && isAuthenticated
  const targetHref = signedIn ? (user.isAdmin ? '/admin' : '/dashboard') : '/signup'

  return (
    <section id="get-started" aria-labelledby="cta-heading" className="relative overflow-hidden px-5 py-28 sm:px-8 sm:py-40">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgba(12,13,15,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(12,13,15,0.045)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_55%_60%_at_50%_50%,black,transparent)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[380px] w-[680px] max-w-[140vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(98,178,254,0.16),transparent)]"
      />
      <Reveal className="relative mx-auto max-w-3xl text-center">
        <h2
          id="cta-heading"
          className="text-balance text-4xl font-medium leading-[1.04] tracking-[-0.04em] text-foreground sm:text-6xl md:text-7xl"
        >
          Your next home is{' '}
          <span className="font-serif font-normal italic tracking-[-0.02em] text-brand-ink">closer</span> than you think.
        </h2>
        <p className="mx-auto mt-6 max-w-md text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
          Join thousands of buyers, renters, and sellers who found their place with <BrandName />.
        </p>
        <div className="mt-12">
          <LiquidMetalButton href={targetHref} size="lg">
            {signedIn ? (user.isAdmin ? 'Open Admin Console' : 'Go to Dashboard') : 'Get Started'}
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#7dd3fc] transition-transform duration-300 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </LiquidMetalButton>
        </div>
      </Reveal>
    </section>
  )
}
