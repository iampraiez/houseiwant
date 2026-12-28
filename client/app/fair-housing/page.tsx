import Link from 'next/link'
import { BrandName } from '@/components/ui/logo'
import { EditorialPage, EditorialSection } from '@/components/landing/editorial-page'

export default function FairHousingPage() {
  return (
    <EditorialPage
      eyebrow="Compliance"
      title="Fair Housing Commitment"
      description="Equal housing opportunity is foundational to everything built on HOUSEIWANT."
      updated="December 2026"
    >
      <EditorialSection heading="Equal opportunity">
        <p>
          <BrandName /> is committed to fair, non-discriminatory access to housing. Listings,
          messages, viewings, offers, and rental applications must not discriminate based on race,
          color, religion, sex, disability, familial status, national origin, or any characteristic
          protected by applicable law.
        </p>
      </EditorialSection>

      <EditorialSection heading="Reporting & moderation">
        <p>
          Every listing and thread includes a direct report action routed to our moderation queue
          with a full audit trail. You can also report concerns directly via our{' '}
          <Link href="/contact" className="link-fill font-medium">
            contact page
          </Link>
          .
        </p>
      </EditorialSection>
    </EditorialPage>
  )
}
