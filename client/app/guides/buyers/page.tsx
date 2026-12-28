import { BrandName } from '@/components/ui/logo'
import { EditorialPage, EditorialSection } from '@/components/landing/editorial-page'

export default function BuyersGuidePage() {
  return (
    <EditorialPage
      eyebrow="Resources"
      title="Buyer’s Guide"
      description="How to search, tour, submit structured offers, and stay organized from first viewing to closing day."
    >
      <EditorialSection heading="1. Search & budget">
        <p>
          Set your neighborhoods, bedrooms, and price ceiling on <BrandName />. Save searches for
          calm alerts when matching homes list or drop in price.
        </p>
      </EditorialSection>

      <EditorialSection heading="2. Virtual & in-person tours">
        <p>
          Review public-record tax and history summaries on each listing, preview virtual tours,
          and request viewing slots directly with verified hosts or listing agents.
        </p>
      </EditorialSection>

      <EditorialSection heading="3. Structured offers">
        <p>
          Submit clear offer terms, contingencies, and pre-approval documents in one place. Every
          counter-offer is versioned (`v1 → v2`) with a timestamped audit trail.
        </p>
      </EditorialSection>

      <EditorialSection heading="4. External closing steps">
        <p>
          Licensed independent professionals handle physical inspections, formal appraisals, title
          underwriting, mortgage financing, and legal deed transfer. <BrandName /> stays your
          milestone and document hub throughout.
        </p>
      </EditorialSection>
    </EditorialPage>
  )
}
