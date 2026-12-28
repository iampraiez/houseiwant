import Link from 'next/link'
import { BrandName } from '@/components/ui/logo'
import { EditorialPage, EditorialSection } from '@/components/landing/editorial-page'

export default function CareersPage() {
  return (
    <EditorialPage
      eyebrow="Company"
      title="Careers"
      description="We’re a small, craft-focused team building calm, trustworthy software for one of life’s biggest decisions."
    >
      <EditorialSection heading="How we work">
        <p>
          At <BrandName />, we value clear writing, restrained design, and thoughtful engineering
          over noise. We ship small, reliable increments and care deeply about privacy and user
          trust.
        </p>
      </EditorialSection>

      <EditorialSection heading="Open areas">
        <p>
          We’re always glad to hear from frontend engineers, full-stack engineers, and product
          designers who love consumer marketplaces and clean interface craft.
        </p>
      </EditorialSection>

      <EditorialSection heading="Say hello">
        <p>
          Send a short note and links to things you’ve built via our{' '}
          <Link href="/contact" className="link-fill font-medium">
            contact page
          </Link>
          .
        </p>
      </EditorialSection>
    </EditorialPage>
  )
}
