import { BrandName } from '@/components/ui/logo'
import { EditorialPage, EditorialSection } from '@/components/landing/editorial-page'

export default function TermsPage() {
  return (
    <EditorialPage
      eyebrow="Legal"
      title="Terms of Service"
      description="Plain-language terms governing your use of the HOUSEIWANT platform."
      updated="December 2026"
    >
      <EditorialSection heading="1. Platform boundaries">
        <p>
          <BrandName /> is a digital marketplace and coordination layer for residential real estate
          discovery, listing management, messaging, viewing scheduling, offers/applications, and
          document exchange. It is not a brokerage, lender, title insurer, law firm, or licensed
          inspector; physical inspections, appraisals, title underwriting, financing, and legal
          title transfer happen outside the software with qualified professionals.
        </p>
      </EditorialSection>

      <EditorialSection heading="2. Third-party data">
        <p>
          Property details, tax summaries, and neighborhood figures may originate from external
          feeds, municipal public records, or user submissions. Always verify material facts
          independently before entering binding commitments.
        </p>
      </EditorialSection>

      <EditorialSection heading="3. Conduct & moderation">
        <p>
          Users must submit accurate listings, communicate respectfully, and follow applicable
          fair-housing and rental laws. We may review, flag, or remove content that violates these
          standards.
        </p>
      </EditorialSection>

      <EditorialSection heading="4. Billing & cancellation">
        <p>
          Core browsing and standard listings are free. Paid plans (Monthly or Yearly, USD or NGN)
          carry no hidden fees and can be cancelled anytime before the next billing cycle.
        </p>
      </EditorialSection>
    </EditorialPage>
  )
}
