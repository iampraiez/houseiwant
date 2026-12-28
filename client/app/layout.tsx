import type { Metadata, Viewport } from 'next'
import { geist, instrumentSerif } from '@/lib/fonts'
import { AmbientBackground } from '@/components/ui/ambient-background'
import { CursorEffects } from '@/components/ui/cursor-effects'
import { MswProvider } from '@/components/providers/msw-provider'
import { HouseIWantProvider } from '@/lib/store/houseiwant-store'
import './globals.css'

export const metadata: Metadata = {
  title: 'HOUSEIWANT — Find the home you actually want',
  description:
    'Buy, sell, and rent homes with verified listings, virtual tours, secure messaging, and offer tracking in one calm place.',
}

export const viewport: Viewport = {
  themeColor: '#fafaf8',
  viewportFit: 'cover',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geist.variable} ${instrumentSerif.variable}`}>
      <body className="pt-[env(safe-area-inset-top)]">
        {/* Soft mobile status-bar blend scrim */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-x-0 top-0 z-30 h-10 bg-gradient-to-b from-[#fafaf8] via-[#fafaf8]/80 to-transparent sm:hidden"
        />
        <AmbientBackground />
        <MswProvider>
          <HouseIWantProvider>{children}</HouseIWantProvider>
        </MswProvider>
        <CursorEffects />
      </body>
    </html>
  )
}
