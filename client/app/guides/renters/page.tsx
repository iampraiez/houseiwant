import { BrandName } from '@/components/ui/logo'
import { EditorialPage, EditorialSection } from '@/components/landing/editorial-page'

export default function RentersGuidePage() {
  return (
    <EditorialPage
      eyebrow="Resources"
      title="Renter’s Guide"
      description="Tour faster, keep your personal contact private, and reuse one clean rental application."
    >
      <EditorialSection heading="1. Compare rentals calmly">
        <p>
          Filter by monthly or annual rent (USD or NGN), commute, pet policy, and move-in date.
          Save shortlisted homes into collections with private post-viewing notes.
        </p>
      </EditorialSection>

      <EditorialSection heading="2. Reusable renter profile">
        <p>
          Complete your profile and supporting documents once on <BrandName /> and attach them to
          participating rental listings in a single tap.
        </p>
      </EditorialSection>

      <EditorialSection heading="3. Screening & fair housing">
        <p>
          Where identity or background checks are requested, independent external screening
          providers process them; <BrandName /> displays status updates and coordinates lease
          documents in line with Fair Housing principles.
        </p>
      </EditorialSection>
    </EditorialPage>
  )
}
