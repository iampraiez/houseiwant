'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { Logo } from '@/components/ui/logo'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { UserAvatar } from '@/components/ui/user-avatar'
import { useHouseIWant } from '@/lib/store/houseiwant-store'

interface EditorialPageProps {
  eyebrow: string
  title: ReactNode
  description: string
  updated?: string
  wide?: boolean
  children: ReactNode
}

/**
 * Clean, Stripe/Linear-inspired editorial layout for company, guide, and legal pages.
 * Uses crisp typography, hairline dividers, and a minimal single-row footer so content
 * stays compact and readable without unnecessary scrolling.
 */
export function EditorialPage({
  eyebrow,
  title,
  description,
  updated,
  wide = false,
  children,
}: EditorialPageProps) {
  const { hydrated, isAuthenticated, user } = useHouseIWant()
  const workspaceHref = user.isAdmin ? '/admin' : '/dashboard'
  const workspaceLabel = user.isAdmin ? 'Admin Console' : 'Dashboard'

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-black/[0.05] bg-[#fafaf8]/85 backdrop-blur-xl">
        <nav
          aria-label="Primary"
          className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5 sm:px-8"
        >
          <Link href="/" aria-label="HOUSEIWANT home">
            <Logo />
          </Link>
          <div className="flex items-center gap-4">
            {hydrated && isAuthenticated ? (
              <Link
                href={workspaceHref}
                className="inline-flex items-center gap-2 rounded-full bg-white py-1 pl-1.5 pr-3.5 text-xs font-medium text-foreground ring-1 ring-black/[0.08] transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
              >
                <UserAvatar
                  name={user.name}
                  avatarUrl={user.avatarUrl}
                  isPlus={!user.isAdmin && user.subscription?.plan === 'plus'}
                  size="sm"
                />
                <span>{workspaceLabel} →</span>
              </Link>
            ) : (
              <>
                <Link href="/login" className="link-fill text-sm font-medium">
                  Log in
                </Link>
                <LiquidMetalButton href="/signup" size="sm" className="hidden sm:inline-flex">
                  Get Started
                </LiquidMetalButton>
              </>
            )}
          </div>
        </nav>
      </header>

      <main
        className={`mx-auto w-full flex-1 px-5 py-10 sm:px-8 sm:py-14 ${
          wide ? 'max-w-5xl' : 'max-w-3xl'
        }`}
      >
        <div className="border-b border-black/[0.07] pb-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-ink">
              {eyebrow}
            </p>
            {updated && (
              <p className="text-xs text-muted-foreground/80">Updated {updated}</p>
            )}
          </div>
          <h1 className="mt-2.5 text-balance text-2xl font-medium leading-tight tracking-[-0.03em] text-foreground sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
            {description}
          </p>
        </div>

        <div className="mt-8">{children}</div>
      </main>

      <footer className="border-t border-black/[0.06]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-xs text-muted-foreground sm:px-8">
          <span>© {new Date().getFullYear()} HOUSEIWANT. Equal housing opportunity.</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/privacy" className="link-fill">Privacy</Link>
            <Link href="/terms" className="link-fill">Terms</Link>
            <Link href="/fair-housing" className="link-fill">Fair Housing</Link>
            <Link href="/contact" className="link-fill">Contact</Link>
            <Link href="/sitemap-page" className="link-fill">Sitemap</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

/** Clean typographic section with a subtle side/top hierarchy — no boxy card chrome. */
export function EditorialSection({
  id,
  heading,
  children,
}: {
  id?: string
  heading: string
  children: ReactNode
}) {
  return (
    <section
      id={id}
      className="grid scroll-mt-20 grid-cols-1 gap-2 border-b border-black/[0.06] py-5 last:border-b-0 sm:grid-cols-12 sm:gap-8 sm:py-6"
    >
      <h2 className="text-sm font-semibold tracking-[-0.01em] text-foreground sm:col-span-4">
        {heading}
      </h2>
      <div className="space-y-2.5 text-sm leading-relaxed text-muted-foreground sm:col-span-8">
        {children}
      </div>
    </section>
  )
}
