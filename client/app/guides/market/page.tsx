import { BrandName } from '@/components/ui/logo'
import { EditorialPage, EditorialSection } from '@/components/landing/editorial-page'

export default function MarketReportsPage() {
  return (
    <EditorialPage
      eyebrow="Resources"
      title="Market Reports"
      description="Transparent neighborhood listing trends, price history, and time-on-market snapshots with clear data provenance."
    >
      <EditorialSection heading="How our data works">
        <p>
          <BrandName /> aggregates connected listing-feed price updates and publicly available
          municipal tax and assessment records to surface readable neighborhood trends — median
          asking prices, price-drop frequency, and active inventory.
        </p>
      </EditorialSection>

      <EditorialSection heading="Provenance & limitations">
        <p>
          Market snapshots are provided for informational comparison only. They do not constitute
          formal property appraisals, investment advice, or mortgage underwriting valuations.
        </p>
      </EditorialSection>
    </EditorialPage>
  )
}
