import Link from 'next/link'
import { Logo } from '@/components/ui/logo'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'

export default function NotFound() {
  return (
    <div className="relative flex min-h-dvh flex-col justify-between px-5 py-8 sm:px-8">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link href="/" aria-label="HOUSEIWANT home">
          <Logo />
        </Link>
        <Link href="/search" className="link-fill text-sm font-medium">
          Explore homes
        </Link>
      </header>

      <main className="mx-auto my-12 flex max-w-lg flex-col items-center text-center">
        {/* Editorial oversized serif 404 — zero generic icon boxes */}
        <p
          aria-hidden
          className="select-none font-serif text-[7.5rem] font-normal italic leading-[0.88] tracking-[-0.04em] text-transparent bg-gradient-to-b from-[#62B2FE] via-[#62B2FE]/55 to-[#62B2FE]/10 bg-clip-text sm:text-[10.5rem]"
        >
          404
        </p>

        <h1 className="mt-4 text-balance text-2xl font-medium tracking-[-0.03em] text-foreground sm:text-4xl">
          This address doesn’t exist.
        </h1>
        <p className="mt-3 max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
          The page or listing you’re looking for may have moved, expired, or never been listed.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-5">
          <LiquidMetalButton href="/dashboard" variant="accent" size="sm">
            Go to Dashboard
          </LiquidMetalButton>
          <Link href="/" className="link-fill text-sm font-medium">
            Back to home
          </Link>
        </div>
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} HOUSEIWANT. Equal housing opportunity.
      </footer>
    </div>
  )
}
