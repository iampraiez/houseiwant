import Link from 'next/link'
import { BrandName } from '@/components/ui/logo'
import { EditorialPage, EditorialSection } from '@/components/landing/editorial-page'

export default function AboutPage() {
  return (
    <EditorialPage
      eyebrow="Company"
      title={
        <>
          A calmer way to move with <BrandName />
        </>
      }
      description="HOUSEIWANT is a digital coordination and marketplace layer for residential real estate — built around clarity, verified feeds, and respect for your time."
    >
      <EditorialSection heading="What we build">
        <p>
          Buying, renting, or listing a home shouldn’t mean juggling scattered spreadsheets,
          unverified listings, and endless phone tag. <BrandName /> brings search, private
          messaging, tour scheduling, versioned offers, reusable rental applications, and document
          exchange into one calm workspace.
        </p>
      </EditorialSection>

      <EditorialSection heading="Honest boundaries">
        <p>
          We coordinate discovery, communication, and status tracking. Physical inspections, formal
          appraisals, title underwriting, mortgage lending, and legal transfer of title remain with
          independent licensed professionals.
        </p>
      </EditorialSection>

      <EditorialSection heading="Connect">
        <p>
          Interested in working with us or covering our work? Visit{' '}
          <Link href="/careers" className="link-fill font-medium">
            Careers
          </Link>
          ,{' '}
          <Link href="/press" className="link-fill font-medium">
            Press
          </Link>
          , or reach us directly on{' '}
          <Link href="/contact" className="link-fill font-medium">
            Contact
          </Link>
          .
        </p>
      </EditorialSection>
    </EditorialPage>
  )
}
