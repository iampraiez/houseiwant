import DoodleCrewFooter, { type FooterColumn, type FooterLink } from '@/components/ui/doodle-crew-footer'
import { geist, instrumentSerif } from '@/lib/fonts'

const COLUMNS: FooterColumn[] = [
  {
    title: 'Product',
    links: [
      { label: 'Buy a home', href: '/#buy' },
      { label: 'Rent a home', href: '/#rent' },
      { label: 'Sell your property', href: '/#sell' },
      { label: 'Pricing', href: '/#pricing' },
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
      { label: 'Buyer’s guide', href: '/guides/buyers' },
      { label: 'Renter’s guide', href: '/guides/renters' },
      { label: 'Market reports', href: '/guides/market' },
      { label: 'Help center', href: '/help' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
      { label: 'Cookies', href: '/cookies' },
      { label: 'Fair housing', href: '/fair-housing' },
    ],
  },
]

const LEGAL: FooterLink[] = [
  { label: 'Accessibility', href: '/accessibility' },
  { label: 'Sitemap', href: '/sitemap-page' },
]

const SOCIALS: FooterLink[] = [
  { label: 'Instagram', href: 'https://instagram.com/iampraiez_' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/thepraiseolaoye' },
  { label: 'YouTube', href: 'https://youtube.com/@iampraiez' },
  { label: 'X', href: 'https://x.com/iampraiez' },
]

export function Footer() {
  return (
    <DoodleCrewFooter
      wordmark="HOUSEIWANT"
      brand="HOUSEIWANT"
      preset="houseiwant"
      palette={{ background: '#ffffff', ink: '#0c0d0f', accent: '#62B2FE' }}
      fontFamily={geist.style.fontFamily}
      serifFamily={instrumentSerif.style.fontFamily}
      columns={COLUMNS}
      legal={LEGAL}
      socials={SOCIALS}
      actions={[]}
      copyright={`© ${new Date().getFullYear()} HOUSEIWANT. Equal housing opportunity.`}
      height="640px"
      className="border-t border-border"
    />
  )
}
