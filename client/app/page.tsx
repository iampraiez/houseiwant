import { FeatureCarousel } from '@/components/ui/feature-carousel'
import { HowItWorks } from '@/components/ui/how-it-works'
import { Navbar } from '@/components/landing/navbar'
import { Hero } from '@/components/landing/hero'
import { SectionHeading } from '@/components/landing/section-heading'
import { Statement } from '@/components/landing/statement'
import { Pricing } from '@/components/landing/pricing'
import { Testimonials } from '@/components/landing/testimonials'
import { FinalCta } from '@/components/landing/final-cta'
import { Footer } from '@/components/landing/footer'

export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-[#62B2FE] focus:px-4 focus:py-2 focus:text-sm focus:text-[#04121f]"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main">
        <Hero />

        <section id="features" aria-labelledby="features-heading" className="px-4 py-24 sm:px-8 sm:py-32">
          <SectionHeading
            id="features-heading"
            eyebrow="Features"
            title="Everything you need to move with confidence"
            description="From your first search to signing day, every step lives in one place, built around verified homes and honest information."
          />
          <div className="mt-12 sm:mt-16">
            <FeatureCarousel />
          </div>
        </section>

        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="px-5 py-24 sm:px-8 sm:py-32"
        >
          <SectionHeading
            id="how-heading"
            eyebrow="How it works"
            title="From first search to keys in hand"
            description="Five clear steps, whether you are buying, renting, or selling."
          />
          <div className="mt-14 sm:mt-20">
            <HowItWorks />
          </div>
        </section>

        <Statement />
        <Pricing />
        <Testimonials />
        <FinalCta />
      </main>
      <Footer />
    </>
  )
}
