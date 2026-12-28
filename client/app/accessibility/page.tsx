import Link from 'next/link'
import { BrandName } from '@/components/ui/logo'
import { EditorialPage, EditorialSection } from '@/components/landing/editorial-page'

export default function AccessibilityPage() {
  return (
    <EditorialPage
      eyebrow="Accessibility"
      title="Accessibility Statement"
      description="Our ongoing commitment to keeping HOUSEIWANT calm, clear, and usable for everyone."
      updated="December 2026"
    >
      <EditorialSection heading="Standards">
        <p>
          <BrandName /> is built toward WCAG 2.1 AA standards: crisp visual contrast on our
          light-first palette, semantic landmarks and skip links, keyboard-navigable controls, and
          full respect for <code>prefers-reduced-motion</code>.
        </p>
      </EditorialSection>

      <EditorialSection heading="Feedback">
        <p>
          If you encounter an accessibility barrier on any page or need an alternative format, let
          us know on our{' '}
          <Link href="/contact" className="link-fill font-medium">
            contact page
          </Link>{' '}
          so we can fix it promptly.
        </p>
      </EditorialSection>
    </EditorialPage>
  )
}
