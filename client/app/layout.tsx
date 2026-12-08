import type { Metadata, Viewport } from 'next'
import { geist, instrumentSerif } from '@/lib/fonts'
import { CursorEffects } from '@/components/ui/cursor-effects'
import './globals.css'

export const metadata: Metadata = {
  title: 'HOUSEIWANT — Find the home you actually want',
  description:
    'Buy, sell, and rent homes with verified listings, virtual tours, secure messaging, and offer tracking in one calm place.',
}

export const viewport: Viewport = {
  themeColor: '#fafaf8',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geist.variable} ${instrumentSerif.variable}`}>
      <body>
        {children}
        <CursorEffects />
      </body>
    </html>
  )
}
