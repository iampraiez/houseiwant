import Link from 'next/link'
import { BrandName } from '@/components/ui/logo'
import { EditorialPage, EditorialSection } from '@/components/landing/editorial-page'

export default function PressPage() {
  return (
    <EditorialPage
      eyebrow="Company"
      title="Press & Media"
      description="Brand guidelines, product overview, and media contacts for journalists and creators."
    >
      <EditorialSection heading="Boilerplate">
        <p>
          <BrandName /> is a residential real-estate discovery and coordination platform helping
          buyers, renters, and property owners search verified listings, message privately,
          schedule tours, and track offers and rental applications in one calm place.
        </p>
      </EditorialSection>

      <EditorialSection heading="Brand identity">
        <p>
          Primary wordmark: <BrandName /> in Geist Semibold (`#62B2FE`) paired with our minimal
          house mark on a light-first `#FAFAF8` canvas.
        </p>
      </EditorialSection>

      <EditorialSection heading="Media inquiries">
        <p>
          For interviews, screenshots, or official brand assets, reach out through our{' '}
          <Link href="/contact" className="link-fill font-medium">
            contact page
          </Link>{' '}
          and select &ldquo;Press & partnerships&rdquo;.
        </p>
      </EditorialSection>
    </EditorialPage>
  )
}
