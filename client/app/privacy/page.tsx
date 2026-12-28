import { BrandName } from '@/components/ui/logo'
import { EditorialPage, EditorialSection } from '@/components/landing/editorial-page'

export default function PrivacyPage() {
  return (
    <EditorialPage
      eyebrow="Legal"
      title="Privacy Policy"
      description="How HOUSEIWANT collects, uses, protects, and lets you control your personal information."
      updated="December 2026"
    >
      <EditorialSection heading="1. Information we collect">
        <p>
          We collect details you provide directly on <BrandName /> — name, email, saved searches,
          private notes, messages, listings, and transaction documents you choose to upload.
          Optional location detection is used solely to resolve your city or neighborhood and is
          never sold to data brokers.
        </p>
      </EditorialSection>

      <EditorialSection heading="2. Messaging & documents">
        <p>
          In-app messages do not expose your personal phone number or private email. Uploaded offer
          and rental documents are restricted to verified parties of that specific transaction.
        </p>
      </EditorialSection>

      <EditorialSection heading="3. External integrations">
        <p>
          Where you use connected identity verification, e-signature, mapping, or listing-feed
          providers, only the minimum information required for that step is shared, with clear
          status indicators in your workspace.
        </p>
      </EditorialSection>

      <EditorialSection heading="4. Your rights">
        <p>
          Update alert preferences, export your workspace data, or request full account deletion
          anytime from Account Settings or by contacting support.
        </p>
      </EditorialSection>
    </EditorialPage>
  )
}
