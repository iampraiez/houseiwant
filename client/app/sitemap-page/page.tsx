import Link from 'next/link'
import { EditorialPage } from '@/components/landing/editorial-page'

const GROUPS = [
  {
    title: 'Main & Account',
    links: [
      { label: 'Home', href: '/' },
      { label: 'Sign in', href: '/login' },
      { label: 'Create account', href: '/signup' },
      { label: 'Onboarding', href: '/onboarding' },
      { label: 'Forgot password', href: '/forgot-password' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Careers', href: '/careers' },
      { label: 'Press', href: '/press' },
      { label: 'Contact', href: '/contact' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'Buyer’s Guide', href: '/guides/buyers' },
      { label: 'Renter’s Guide', href: '/guides/renters' },
      { label: 'Market Reports', href: '/guides/market' },
      { label: 'Help Centre', href: '/help' },
    ],
  },
  {
    title: 'Legal & Compliance',
    links: [
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' },
      { label: 'Cookie Policy', href: '/cookies' },
      { label: 'Fair Housing', href: '/fair-housing' },
      { label: 'Accessibility', href: '/accessibility' },
    ],
  },
]

export default function SitemapPage() {
  return (
    <EditorialPage
      eyebrow="Navigation"
      title="Sitemap"
      description="Every public, resource, and legal page on HOUSEIWANT."
      wide
    >
      <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {g.title}
            </h2>
            <ul className="mt-3.5 space-y-2.5">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="link-fill text-sm font-medium">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </EditorialPage>
  )
}
