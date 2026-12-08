import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { Reveal } from '@/components/ui/reveal'
import { SectionHeading } from '@/components/landing/section-heading'
import { cn } from '@/lib/utils'

const INCLUDED = [
  'Unlimited saved searches & instant alerts',
  'Verified listings & virtual tours',
  'Secure messaging with owners and agents',
  'Offer & rental application tracking',
  'Neighborhood market insights',
]

interface Plan {
  name: string
  price: string
  original?: string
  badge?: string
  billing: string
  featured?: boolean
}

const PLANS: Plan[] = [
  { name: 'Monthly', price: '$7.99', billing: 'Billed monthly. Cancel anytime.' },
  {
    name: 'Yearly',
    price: '$6.99',
    original: '$8.99',
    badge: 'Save 22%',
    billing: 'Billed $83.88 once a year.',
    featured: true,
  },
]

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-brand-ink" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

export function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-heading" className="relative px-5 py-24 sm:px-8 sm:py-32">
      <SectionHeading
        id="pricing-heading"
        eyebrow="Pricing"
        title="Simple pricing. Every feature included."
        description="One plan, two ways to pay. Choose what fits the way you move."
      />

      <div className="mx-auto mt-14 grid max-w-4xl gap-4 sm:mt-16 md:grid-cols-2 md:gap-6">
        {PLANS.map((plan, i) => (
          <Reveal key={plan.name} delay={i * 0.08} className="h-full">
            <article
              className={cn(
                'relative flex h-full flex-col rounded-[1.75rem] p-7 sm:p-9',
                plan.featured
                  ? 'bg-white shadow-[0_30px_70px_-35px_rgba(31,116,209,0.45)] ring-1 ring-[#62B2FE]/40'
                  : 'bg-white/60 ring-1 ring-black/[0.06]',
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-medium text-foreground">{plan.name}</h3>
                {plan.badge && (
                  <span className="rounded-full bg-[#62B2FE] px-3 py-1 text-xs font-medium text-[#04121f]">
                    {plan.badge}
                  </span>
                )}
              </div>

              <div className="mt-6 flex items-end gap-2">
                <span className="text-5xl font-medium tracking-[-0.04em] text-foreground sm:text-6xl">{plan.price}</span>
                <span className="pb-2 text-sm text-muted-foreground">/month</span>
                {plan.original && (
                  <span className="pb-2 text-sm text-foreground/35 line-through">
                    <span className="sr-only">Originally </span>
                    {plan.original}
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{plan.billing}</p>

              <ul className="mt-8 space-y-3 border-t border-border pt-8 text-sm text-foreground/75">
                {INCLUDED.map((item) => (
                  <li key={item} className="flex gap-3">
                    <Check />
                    {item}
                  </li>
                ))}
              </ul>

              <LiquidMetalButton
                href="#get-started"
                variant={plan.featured ? 'accent' : 'dark'}
                fullWidth
                className="mt-10"
              >
                {plan.featured ? 'Start Your Journey' : 'Get Started'}
              </LiquidMetalButton>
            </article>
          </Reveal>
        ))}
      </div>

      <p className="mt-10 text-center text-sm text-muted-foreground">
        Access to all features with no hidden fees.
      </p>
    </section>
  )
}
