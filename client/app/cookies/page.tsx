import { BrandName } from '@/components/ui/logo'
import { EditorialPage, EditorialSection } from '@/components/landing/editorial-page'

export default function CookiesPage() {
  return (
    <EditorialPage
      eyebrow="Legal"
      title="Cookie Policy"
      description="How HOUSEIWANT uses essential cookies and local storage to keep your workspace fast and reliable."
      updated="December 2026"
    >
      <EditorialSection heading="1. Essential storage">
        <p>
          <BrandName /> uses essential cookies and browser storage to maintain your session,
          remember your display currency (USD or NGN), preserve search filters, and protect forms.
        </p>
      </EditorialSection>

      <EditorialSection heading="2. Preferences & analytics">
        <p>
          We store lightweight preference flags and privacy-respecting product metrics to improve
          search and workflows. We do not sell cookie profiles to third-party ad networks.
        </p>
      </EditorialSection>

      <EditorialSection heading="3. Managing cookies">
        <p>
          You can clear or block cookies in your browser settings anytime. Disabling essential
          storage may affect sign-in persistence and saved search state.
        </p>
      </EditorialSection>
    </EditorialPage>
  )
}
