import { FeatureCarousel } from '@/components/ui/feature-carousel'
import { HowItWorksSection } from '@/components/landing/how-it-works-section'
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
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-[#62B2FE] focus:px-4 focus:py-2 focus:text-sm focus:text-[#04121f]">
        Skip to content
      </a>
      <Navbar />
      <main id="main">
        <Hero />

        <section id="features" aria-labelledby="features-heading" className="px-4 py-24 sm:px-8 sm:py-32">
          <SectionHeading id="features-heading" eyebrow="Features" title="Everything you need to move with confidence" description="From your first search to signing day, every step lives in one place, built around verified homes and honest information." />
          <div className="mt-12 sm:mt-16">
            <FeatureCarousel />
          </div>
        </section>

        <HowItWorksSection />

        <Statement />
        <Pricing />
        <Testimonials />
        <FinalCta />
      </main>
      <Footer />
    </>
  )
}
