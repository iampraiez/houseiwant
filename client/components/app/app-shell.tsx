'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { BrandName } from '@/components/ui/logo'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { haptic } from '@/lib/haptics'
import type { PersonaRole } from '@/lib/data/types'
import { CommandPalette } from '@/components/app/command-palette'
import { NotificationsDrawer } from '@/components/app/notifications-drawer'
import { cn } from '@/lib/utils'

type NavIconKind =
  | 'dashboard'
  | 'search'
  | 'saved'
  | 'tours'
  | 'activity'
  | 'messages'
  | 'documents'
  | 'listings'
  | 'admin'
  | 'account'
  | 'help'

interface NavItem {
  label: string
  href: string
  icon: NavIconKind
  badge?: number
}

const PERSONAS: { id: PersonaRole; label: string }[] = [
  { id: 'buyer', label: 'Buyer' },
  { id: 'renter', label: 'Renter' },
  { id: 'seller', label: 'Seller' },
  { id: 'admin', label: 'Admin' },
]

function NavIcon({ kind, className }: { kind: NavIconKind; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-[18px] w-[18px] shrink-0', className)}
      aria-hidden
    >
      {kind === 'dashboard' && (
        <>
          <rect x="3" y="3" width="7" height="9" rx="2" />
          <rect x="14" y="3" width="7" height="5" rx="2" />
          <rect x="14" y="12" width="7" height="9" rx="2" />
          <rect x="3" y="16" width="7" height="5" rx="2" />
        </>
      )}
      {kind === 'search' && (
        <>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </>
      )}
      {kind === 'saved' && (
        <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.1a4.3 4.3 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20Z" />
      )}
      {kind === 'tours' && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </>
      )}
      {kind === 'activity' && (
        <>
          <path d="M3 12h4l3-7 4 14 3-7h4" />
        </>
      )}
      {kind === 'messages' && (
        <path d="M21 11.5a8 8 0 0 1-11.6 7.1L4 20l1.2-4.6A8 8 0 1 1 21 11.5Z" />
      )}
      {kind === 'documents' && (
        <>
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
          <path d="M14 3v5h5M9 13h6M9 17h4" />
        </>
      )}
      {kind === 'listings' && (
        <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" />
      )}
      {kind === 'admin' && (
        <>
          <path d="M12 3 4 7v6c0 5 3.4 7.8 8 9 4.6-1.2 8-4 8-9V7l-8-4Z" />
          <path d="m9 12 2 2 4-4" />
        </>
      )}
      {kind === 'account' && (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </>
      )}
      {kind === 'help' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.5a2.5 2.5 0 0 1 5 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01" />
        </>
      )}
    </svg>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { user, setPersona, notifications, conversations, tours, moderationQueue } = useHouseIWant()

  const [collapsed, setCollapsed] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [personaOpen, setPersonaOpen] = useState(false)

  const unreadNotifications = notifications.filter((n) => !n.read).length
  const unreadMessages = conversations.reduce((sum, c) => sum + c.unreadCount, 0)
  const upcomingToursCount = tours.filter((t) => t.status === 'requested' || t.status === 'confirmed').length
  const pendingModeration = moderationQueue.filter((m) => m.status === 'pending').length

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((v) => !v)
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        haptic.tap()
        setCollapsed((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const primaryNav: NavItem[] = [
    { label: 'Dashboard', href: '/dashboard', icon: 'dashboard' },
    { label: 'Explore', href: '/search', icon: 'search' },
    { label: 'Saved', href: '/saved', icon: 'saved' },
    { label: 'Tours', href: '/tours', icon: 'tours', badge: upcomingToursCount || undefined },
    { label: 'Activity', href: '/activity', icon: 'activity' },
    { label: 'Messages', href: '/messages', icon: 'messages', badge: unreadMessages || undefined },
    { label: 'Documents', href: '/documents', icon: 'documents' },
  ]

  const manageNav: NavItem[] = [
    ...(user.persona === 'seller'
      ? [{ label: 'My Listings', href: '/my-listings', icon: 'listings' as const }]
      : []),
    ...(user.persona === 'admin'
      ? [{ label: 'Admin', href: '/admin', icon: 'admin' as const, badge: pendingModeration || undefined }]
      : []),
  ]

  const secondaryNav: NavItem[] = [
    { label: 'Account', href: '/account', icon: 'account' },
    { label: 'Help Centre', href: '/help', icon: 'help' },
  ]

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`)

  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="flex min-h-dvh text-foreground">
      {/* Desktop Collapsible Sidebar (sidebar-03 inspired) */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 72 : 244 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        className="sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-black/[0.06] bg-white/85 backdrop-blur-xl lg:flex"
      >
        {/* Sidebar Header */}
        <div
          className={cn(
            'flex h-14 items-center border-b border-black/[0.05] px-3.5',
            collapsed ? 'justify-center' : 'justify-between',
          )}
        >
          <Link
            href="/dashboard"
            aria-label="HOUSEIWANT dashboard"
            className="flex items-center gap-2 overflow-hidden"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 shrink-0 text-[#62B2FE]"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" />
            </svg>
            {!collapsed && <BrandName className="text-[14px]" />}
          </Link>

          {!collapsed && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                haptic.tap()
                setCollapsed(true)
              }}
              aria-label="Collapse sidebar"
              title="Collapse sidebar (⌘B)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-black/[0.04] hover:text-foreground"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="3" y="4" width="18" height="16" rx="2.5" />
                <path d="M9 4v16" />
              </svg>
            </motion.button>
          )}
        </div>

        {/* Navigation Groups */}
        <div className="thin-scroll flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          <nav aria-label="Workspace" className="space-y-0.5">
            {!collapsed && (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/75">
                Workspace
              </p>
            )}
            {primaryNav.map((item) => {
              const active = isActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  onClick={() => haptic.tap()}
                  className={cn(
                    'group relative flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors',
                    collapsed && 'justify-center px-0',
                    active
                      ? 'bg-[#EAF4FF] text-[#1f74d1]'
                      : 'text-foreground/65 hover:bg-black/[0.035] hover:text-foreground',
                  )}
                >
                  <NavIcon kind={item.icon} />
                  {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                  {!collapsed && item.badge !== undefined && (
                    <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#62B2FE] px-1 text-[10px] font-semibold text-[#04121f]">
                      {item.badge}
                    </span>
                  )}
                  {collapsed && item.badge !== undefined && (
                    <span className="absolute right-2.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#62B2FE]" />
                  )}
                </Link>
              )
            })}
          </nav>

          {manageNav.length > 0 && (
            <nav aria-label="Manage" className="space-y-0.5">
              {!collapsed && (
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/75">
                  Manage
                </p>
              )}
              {manageNav.map((item) => {
                const active = isActive(item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    onClick={() => haptic.tap()}
                    className={cn(
                      'relative flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors',
                      collapsed && 'justify-center px-0',
                      active
                        ? 'bg-[#EAF4FF] text-[#1f74d1]'
                        : 'text-foreground/65 hover:bg-black/[0.035] hover:text-foreground',
                    )}
                  >
                    <NavIcon kind={item.icon} />
                    {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                    {!collapsed && item.badge !== undefined && (
                      <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#62B2FE] px-1 text-[10px] font-semibold text-[#04121f]">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                )
              })}
            </nav>
          )}

          <nav aria-label="Account" className="space-y-0.5">
            {!collapsed && (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/75">
                Support
              </p>
            )}
            {secondaryNav.map((item) => {
              const active = isActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  onClick={() => haptic.tap()}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors',
                    collapsed && 'justify-center px-0',
                    active
                      ? 'bg-[#EAF4FF] text-[#1f74d1]'
                      : 'text-foreground/65 hover:bg-black/[0.035] hover:text-foreground',
                  )}
                >
                  <NavIcon kind={item.icon} />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              )
            })}
          </nav>
        </div>

        {/* Sidebar Footer: User + Persona Switcher */}
        <div className="relative border-t border-black/[0.05] p-2.5">
          {collapsed && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                haptic.tap()
                setCollapsed(false)
              }}
              aria-label="Expand sidebar"
              title="Expand sidebar (⌘B)"
              className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-black/[0.04] hover:text-foreground"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="3" y="4" width="18" height="16" rx="2.5" />
                <path d="M9 4v16" />
              </svg>
            </motion.button>
          )}

          <button
            type="button"
            onClick={() => {
              haptic.tap()
              setPersonaOpen((v) => !v)
            }}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-black/[0.035]',
              collapsed && 'justify-center p-1.5',
            )}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EAF4FF] text-xs font-semibold text-[#1f74d1]">
              {initials}
            </span>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">{user.name}</p>
                <p className="truncate text-[11px] capitalize text-muted-foreground">
                  {user.persona} view
                </p>
              </div>
            )}
          </button>

          <AnimatePresence>
            {personaOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className={cn(
                  'absolute bottom-16 z-30 w-48 rounded-2xl border border-black/[0.08] bg-white p-1.5 shadow-xl',
                  collapsed ? 'left-16' : 'left-2.5 right-2.5 w-auto',
                )}
              >
                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Switch view
                </p>
                {PERSONAS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      haptic.tap()
                      setPersona(p.id)
                      setPersonaOpen(false)
                    }}
                    className={cn(
                      'flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs font-medium transition-colors',
                      user.persona === p.id
                        ? 'bg-[#EAF4FF] text-[#1f74d1]'
                        : 'text-foreground/75 hover:bg-muted',
                    )}
                  >
                    {p.label}
                    {user.persona === p.id && <span className="h-1.5 w-1.5 rounded-full bg-[#62B2FE]" />}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Quiet Slim Top Bar — Quick Search centered */}
        <header className="sticky top-0 z-30 grid h-14 grid-cols-[auto_1fr_auto] items-center gap-3 border-b border-black/[0.05] bg-[#fafaf8]/85 px-4 backdrop-blur-xl sm:px-8">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => {
                haptic.tap()
                setMobileOpen(true)
              }}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-foreground/80 hover:bg-black/[0.04] lg:hidden"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" aria-hidden>
                <path d="M4 9h16M4 15h16" />
              </svg>
            </button>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                haptic.tap()
                setCmdOpen(true)
              }}
              className="inline-flex h-9 w-full max-w-md items-center gap-2.5 rounded-full border border-black/[0.07] bg-white/90 px-4 text-xs text-muted-foreground shadow-[0_2px_10px_-6px_rgba(16,40,70,0.12)] transition-colors hover:border-[#62B2FE]/55 hover:text-foreground"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4-4" />
              </svg>
              <span className="flex-1 text-left">Search homes, pages, or messages...</span>
              <kbd className="hidden rounded-md bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground ring-1 ring-black/[0.06] sm:inline">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center justify-end gap-1.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                haptic.tap()
                setNotifOpen(true)
              }}
              aria-label={`Notifications${unreadNotifications ? ` (${unreadNotifications} unread)` : ''}`}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl text-foreground/70 transition-colors hover:bg-black/[0.04] hover:text-foreground"
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9Z" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {unreadNotifications > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#62B2FE] ring-2 ring-[#fafaf8]" />
              )}
            </motion.button>

            <Link
              href="/account"
              aria-label="Account settings"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EAF4FF] text-xs font-semibold text-[#1f74d1] lg:hidden"
            >
              {initials}
            </Link>
          </div>
        </header>

        {/* Main Workspace Canvas — comfortable desktop width without excess side whitespace */}
        <main id="app-main" className="mx-auto w-full max-w-[1360px] flex-1 px-4 pb-20 pt-7 sm:px-8 sm:pt-9 lg:px-10">
          {children}
        </main>
      </div>

      {/* Mobile Slide-Over Sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Workspace menu">
            <motion.button
              type="button"
              aria-label="Close menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="fixed bottom-0 left-0 top-0 z-10 flex w-[min(82vw,18rem)] flex-col border-r border-black/[0.08] bg-[#fafaf8] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] shadow-2xl"
            >
              <div className="flex items-center justify-between pb-4">
                <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="flex items-center gap-2">
                  <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#62B2FE]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" />
                  </svg>
                  <BrandName className="text-[14px]" />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-foreground/70 hover:bg-muted"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>

              <nav className="flex-1 space-y-1 overflow-y-auto">
                {[...primaryNav, ...manageNav, ...secondaryNav].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      haptic.tap()
                      setMobileOpen(false)
                    }}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                      isActive(item.href)
                        ? 'bg-[#EAF4FF] text-[#1f74d1]'
                        : 'text-foreground/75 hover:bg-muted',
                    )}
                  >
                    <NavIcon kind={item.icon} />
                    <span className="flex-1">{item.label}</span>
                    {item.badge !== undefined && (
                      <span className="rounded-full bg-[#62B2FE] px-2 py-0.5 text-[11px] font-semibold text-[#04121f]">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                ))}
              </nav>

              <div className="mt-4 border-t border-border pt-4">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  View as
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {PERSONAS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setPersona(p.id)
                      }}
                      className={cn(
                        'rounded-xl px-3 py-1.5 text-xs font-medium transition-colors',
                        user.persona === p.id
                          ? 'bg-[#62B2FE] text-[#04121f]'
                          : 'bg-muted text-foreground/75',
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Global Overlays */}
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <NotificationsDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />
    </div>
  )
}
